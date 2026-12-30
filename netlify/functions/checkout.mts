import { randomInt } from "node:crypto";
import type { Config } from "@netlify/functions";
import { eq } from "drizzle-orm";
import QRCode from "qrcode";
import { db } from "../../db/index.js";
import { cases, orders } from "../../db/schema.js";
import { fail, json, readBody } from "../../lib/http.js";
import { getSettings } from "../../lib/shop.js";
import { createPaypal, paypalReady, reserveLtc } from "../../lib/payments.js";

// No 0/O, 1/I/L: the customer may have to retype it.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const orderCode = () => `OKI-${Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")}`;

async function litecoinPrice(currency: string): Promise<number | null> {
  try {
    const res = await fetch(`https://api.coinbase.com/v2/prices/LTC-${currency}/spot`, {
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const amount = Number((await res.json())?.data?.amount);
    return amount > 0 && Number.isFinite(amount) ? amount : null;
  } catch {
    return null;
  }
}

export default async (req: Request) => {
  const { caseId, method, customerName, discordId } = await readBody(req);
  if (!Number.isInteger(caseId) || (method !== "ltc" && method !== "paypal"))
    return fail(400, "Commande invalide. Recharge la page et réessaie.");
  if (typeof customerName !== "string" || !customerName.trim() || customerName.trim().length > 100 ||
      (discordId && (typeof discordId !== "string" || !/^\d{17,19}$/.test(discordId))))
    return fail(400, "Indique ton nom et, si possible, ton identifiant Discord valide.");

  const [[product], settings] = await Promise.all([
    db.select().from(cases).where(eq(cases.id, caseId as number)),
    getSettings(),
  ]);
  if (settings.currency !== "EUR") return fail(409, "La boutique doit être configurée en EUR pour les tickets Discord.");
  if (!product?.title || !product.priceCents) return fail(404, "Ce produit n'est plus en vente.");

  // The price always comes from the database, never from the browser.
  const order = {
    code: orderCode(),
    title: product.title,
    priceCents: product.priceCents,
    currency: settings.currency,
    discordUrl: settings.discordUrl,
  };

  const saveOrder = async () => (await db.insert(orders).values({
    id: order.code, customerName: customerName.trim(), discordId: typeof discordId === "string" && discordId ? discordId : null, product: product.title,
    totalCents: product.priceCents!, currency: settings.currency, method,
  }).returning())[0];

  if (method === "paypal") {
    if (!paypalReady()) return fail(409, "Le paiement PayPal n'est pas configuré.");
    const saved = await saveOrder();
    try {
      const origin = process.env.URL || new URL(req.url).origin;
      const paypalUrl = await createPaypal(saved, origin.replace(/\/$/, ""));
      return json({ ...order, paypalUrl });
    } catch { return fail(502, "PayPal est indisponible. Réessaie plus tard."); }
  }

  if (!settings.ltcAddress) return fail(409, "Le paiement en Litecoin n'est pas disponible pour le moment.");
  const rate = await litecoinPrice(settings.currency);
  if (!rate) return fail(503, "Cours Litecoin indisponible. Réessaie plus tard.");
  const saved = await saveOrder();
  const sats = await reserveLtc(saved, settings.ltcAddress, Math.ceil(product.priceCents / 100 / rate * 1e8));
  const ltcAmount = (sats / 1e8).toFixed(8);
  const uri = `litecoin:${settings.ltcAddress}${ltcAmount ? `?amount=${ltcAmount}` : ""}`;
  const qr = await QRCode.toDataURL(uri, { margin: 1, width: 440, color: { dark: "#13251eff", light: "#ffffffff" } });
  return json({ ...order, ltcAddress: settings.ltcAddress, ltcAmount, uri, qr });
};

export const config: Config = {
  path: "/api/checkout",
  method: "POST",
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] },
};

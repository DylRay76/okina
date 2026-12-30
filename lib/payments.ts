import { randomInt } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "../db/index.js";
import { orders } from "../db/schema.js";

type Order = typeof orders.$inferSelect;
const paypalBase = () => process.env.PAYPAL_MODE === "live"
  ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
export const paypalReady = () => !!(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET);
export async function paypal(path: string, init: RequestInit = {}) {
  if (!paypalReady()) throw new Error("PayPal non configuré.");
  const token = await fetch(paypalBase() + "/v1/oauth2/token", {
    method: "POST", headers: {
      Authorization: "Basic " + Buffer.from(process.env.PAYPAL_CLIENT_ID + ":" + process.env.PAYPAL_CLIENT_SECRET).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded",
    }, body: "grant_type=client_credentials", signal: AbortSignal.timeout(10000),
  });
  if (!token.ok) throw new Error("Authentification PayPal impossible.");
  const { access_token } = await token.json() as { access_token: string };
  const res = await fetch(paypalBase() + path, { ...init, headers: {
    Authorization: "Bearer " + access_token, "Content-Type": "application/json",
    ...init.headers,
  }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error("Requête PayPal refusée.");
  return await res.json();
}

export async function createPaypal(order: Order, origin: string) {
  const result = await paypal("/v2/checkout/orders", {
    method: "POST", headers: { "PayPal-Request-Id": order.id },
    body: JSON.stringify({ intent: "CAPTURE", purchase_units: [{
      reference_id: order.id, custom_id: order.id,
      amount: { currency_code: order.currency, value: (order.totalCents / 100).toFixed(2) },
    }], payment_source: { paypal: { experience_context: {
      return_url: origin + "/?payment=" + encodeURIComponent(order.id),
      cancel_url: origin + "/?cancelled=1", user_action: "PAY_NOW",
    } } } }),
  }) as { id: string; links: { rel: string; href: string }[] };
  const approval = result.links.find(l => l.rel === "payer-action" || l.rel === "approve");
  if (!result.id || !approval) throw new Error("Lien PayPal indisponible.");
  await db.update(orders).set({ paymentRef: result.id }).where(eq(orders.id, order.id));
  return approval.href;
}

export async function checkPaypal(order: Order) {
  if (!order.paymentRef) return false;
  const path = "/v2/checkout/orders/" + encodeURIComponent(order.paymentRef);
  let result = await paypal(path) as any;
  if (result.status === "APPROVED") {
    result = await paypal(path + "/capture", { method: "POST",
      headers: { "PayPal-Request-Id": "capture-" + order.id }, body: "{}" });
  }
  const unit = result.purchase_units?.find((u: any) => u.custom_id === order.id);
  const capture = unit?.payments?.captures?.find((c: any) => c.status === "COMPLETED"
    && c.amount?.currency_code === order.currency
    && c.amount?.value === (order.totalCents / 100).toFixed(2));
  if (result.id !== order.paymentRef || !capture?.id) return false;
  await markPaid(order, "paypal:" + capture.id);
  return true;
}

// Reserve an exact amount for each order. Never reuse it for this address.
export async function reserveLtc(order: Order, address: string, baseSats: number) {
  for (let i = 0; i < 20; i++) {
    const sats = baseSats + randomInt(1, 10000);
    try {
      await db.update(orders).set({ ltcSats: sats, paymentAddress: address }).where(eq(orders.id, order.id));
      return sats;
    } catch (e: any) {
      if (e?.code !== "23505" && e?.cause?.code !== "23505") throw e;
    }
  }
  throw new Error("Montant unique indisponible.");
}

export async function checkLtc(order: Order) {
  if (!order.paymentAddress || !order.ltcSats) return false;
  const url = "https://api.blockcypher.com/v1/ltc/main/addrs/" + encodeURIComponent(order.paymentAddress);
  const res = await fetch(url + "?limit=200", { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error("Vérification Litecoin indisponible.");
  const data = await res.json() as { txrefs?: { tx_hash: string; tx_output_n: number; value: number; confirmations: number }[] };
  for (const tx of data.txrefs ?? []) {
    if (tx.value !== order.ltcSats || tx.confirmations < 6 || tx.tx_output_n < 0) continue;
    const detail = await fetch("https://api.blockcypher.com/v1/ltc/main/txs/" + tx.tx_hash, { signal: AbortSignal.timeout(10000) });
    if (!detail.ok) continue;
    const info = await detail.json() as { received?: string; confirmed?: string };
    if (!info.received || !info.confirmed || !Number.isFinite(Date.parse(info.received))
      || Date.parse(info.received) < order.createdAt.getTime() - 1000) continue;
    await markPaid(order, "ltc:" + tx.tx_hash + ":" + tx.tx_output_n);
    return true;
  }
  return false;
}

async function markPaid(order: Order, transactionId: string) {
  await db.update(orders).set({ transactionId, status: "payment_confirmed", error: null })
    .where(and(eq(orders.id, order.id), isNull(orders.transactionId)));
}

export async function fulfill(order: Order) {
  const base = process.env.BOT_API_URL?.replace(/\/$/, "");
  const secret = process.env.API_SECRET_KEY;
  if (!base?.startsWith("https://") || !secret || !["payment_confirmed", "created"].includes(order.status)) return false;
  if (order.status === "created") return true;
  if (order.currency !== "EUR") return false;
  try {
    const response = await fetch(base + "/api/orders", {
      method: "POST", headers: { Authorization: "Bearer " + secret, "Content-Type": "application/json" },
      body: JSON.stringify({ order_id: order.id, customer_name: order.customerName, discord_id: order.discordId,
        products: [order.product], total: (order.totalCents / 100).toFixed(2), created_at: order.createdAt.toISOString() }),
      signal: AbortSignal.timeout(25000),
    });
    const result = await response.json() as { ticket_id?: string; status?: string };
    if ((!response.ok && response.status !== 409) || !result.ticket_id || result.status !== "created") throw new Error();
    await db.update(orders).set({ status: "created", ticketId: result.ticket_id, error: null }).where(eq(orders.id, order.id));
    return true;
  } catch {
    await db.update(orders).set({ error: "Envoi au bot impossible, nouvel essai prévu." }).where(eq(orders.id, order.id));
    return false;
  }
}

export async function reconcile(order: Order) {
  if (order.status === "created") return;
  if (order.status === "pending") {
    if (order.method === "paypal") await checkPaypal(order);
    else if (order.method === "ltc") await checkLtc(order);
  }
  const [fresh] = await db.select().from(orders).where(eq(orders.id, order.id));
  if (fresh?.status === "payment_confirmed") await fulfill(fresh);
}

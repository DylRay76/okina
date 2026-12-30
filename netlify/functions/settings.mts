import type { Config } from "@netlify/functions";
import { db } from "../../db/index.js";
import { settings } from "../../db/schema.js";
import { denied, fail, json, readBody } from "../../lib/http.js";
import { CURRENCIES, isLitecoinAddress, parseDiscord, parsePaypal } from "../../lib/shop.js";

export default async (req: Request) => {
  const refusal = denied(req);
  if (refusal) return refusal;

  const body = await readBody(req);
  const field = (name: string) => (typeof body[name] === "string" ? (body[name] as string).trim() : "");

  const tagline = field("tagline").slice(0, 200);
  const currency = field("currency");
  const ltcAddress = field("ltcAddress");
  const paypal = field("paypalUsername");
  const discord = field("discordUrl");
  const paypalUsername = paypal && parsePaypal(paypal);
  const discordUrl = discord && parseDiscord(discord);

  if (!CURRENCIES.includes(currency)) return fail(400, "Choisis une devise dans la liste.");
  if (ltcAddress && !isLitecoinAddress(ltcAddress))
    return fail(400, "Cette adresse Litecoin n'est pas valide. Recopie-la depuis ton portefeuille (elle commence par ltc1, L ou M).");
  if (paypalUsername === null)
    return fail(400, "Indique ton lien PayPal.Me, par exemple paypal.me/okina. Une adresse e-mail ne marche pas ici.");
  if (discordUrl === null)
    return fail(400, "Indique une invitation Discord, par exemple discord.gg/okina.");

  const values = { tagline, currency, ltcAddress, paypalUsername, discordUrl };
  await db.insert(settings).values({ id: 1, ...values }).onConflictDoUpdate({ target: settings.id, set: values });
  return json({ ok: true });
};

export const config: Config = { path: "/api/settings", method: "PUT" };

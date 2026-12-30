import type { Config } from "@netlify/functions";
import { asc } from "drizzle-orm";
import { db } from "../../db/index.js";
import { cases } from "../../db/schema.js";
import { isOwner } from "../../lib/auth.js";
import { json } from "../../lib/http.js";
import { getSettings } from "../../lib/shop.js";
import { paypalReady } from "../../lib/payments.js";

export default async (req: Request) => {
  const [settings, rows] = await Promise.all([
    getSettings(),
    db.select().from(cases).orderBy(asc(cases.position), asc(cases.id)),
  ]);
  const owner = isOwner(req);
  return json({
    owner,
    tagline: settings.tagline,
    currency: settings.currency,
    discordUrl: settings.discordUrl,
    methods: { ltc: settings.ltcAddress !== "", paypal: paypalReady() },
    cases: rows.map(({ id, title, description, priceCents, sushi }) => ({ id, title, description, priceCents, sushi })),
    ...(owner ? { settings } : {}),
  });
};

export const config: Config = { path: "/api/shop", method: "GET" };

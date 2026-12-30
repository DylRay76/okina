import type { Config } from "@netlify/functions";
import { eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { orders } from "../../db/schema.js";
import { fail, json } from "../../lib/http.js";
import { reconcile } from "../../lib/payments.js";

export default async (req: Request) => {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^OKI-[A-Z2-9]{6}$/.test(id)) return fail(400, "Référence invalide.");
  const [order] = await db.select().from(orders).where(eq(orders.id, id));
  if (!order) return fail(404, "Commande introuvable.");
  try { await reconcile(order); } catch { return fail(503, "Vérification temporairement indisponible."); }
  const [fresh] = await db.select().from(orders).where(eq(orders.id, id));
  return json({ status: fresh.status });
};
export const config: Config = {
  path: "/api/payment-status", method: "GET",
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] },
};

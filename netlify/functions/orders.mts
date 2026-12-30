import type { Config } from "@netlify/functions";
import { desc, eq, and } from "drizzle-orm";
import { db } from "../../db/index.js";
import { orders } from "../../db/schema.js";
import { denied, fail, json, readBody } from "../../lib/http.js";

export default async (req: Request) => {
  const refusal = denied(req);
  if (refusal) return refusal;
  if (req.method === "GET") return json(await db.select().from(orders).orderBy(desc(orders.createdAt)).limit(100));
  const { id, confirmed } = await readBody(req);
  if (typeof id !== "string" || !/^OKI-[A-Z2-9]{6}$/.test(id) || confirmed !== true)
    return fail(400, "Confirme le paiement après vérification des fonds.");
  const base = process.env.BOT_API_URL?.replace(/\/$/, "");
  const secret = process.env.API_SECRET_KEY;
  if (!base?.startsWith("https://") || !secret) return fail(503, "API Discord non configurée.");
  const [order] = await db.select().from(orders).where(eq(orders.id, id));
  if (!order) return fail(404, "Commande introuvable.");
  if (order.status === "created") return json({ ticketId: order.ticketId, status: "created" });
  if (order.currency !== "EUR") return fail(400, "La devise du bot doit être EUR.");
  try {
    const response = await fetch(base + "/api/orders", {
      method: "POST", headers: { Authorization: "Bearer " + secret, "Content-Type": "application/json" },
      body: JSON.stringify({ order_id: order.id, customer_name: order.customerName, discord_id: order.discordId,
        products: [order.product], total: (order.totalCents / 100).toFixed(2), created_at: order.createdAt.toISOString() }),
      signal: AbortSignal.timeout(25000),
    });
    const result = await response.json() as { ticket_id?: string; status?: string };
    if ((!response.ok && response.status !== 409) || !result.ticket_id || result.status !== "created")
      throw new Error("Le bot n’a pas confirmé le ticket.");
    await db.update(orders).set({ status: "created", ticketId: result.ticket_id, error: null }).where(eq(orders.id, id));
    return json({ status: "created", ticketId: result.ticket_id });
  } catch {
    await db.update(orders).set({ status: "payment_confirmed", error: "Envoi au bot impossible. Réessaie." }).where(eq(orders.id, id));
    return fail(502, "Paiement marqué confirmé. Envoi au bot impossible, réessaie.");
  }
};

export const config: Config = { path: "/api/orders", method: ["GET", "POST"] };

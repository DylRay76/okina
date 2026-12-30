import { and, inArray, gt, lte, or, eq, asc } from "drizzle-orm";
import { db } from "../../db/index.js";
import { orders } from "../../db/schema.js";
import { reconcile } from "../../lib/payments.js";

export default async () => {
  const recent = new Date(Date.now() - 7 * 86400000);
  const pending = await db.select().from(orders).where(and(lte(orders.nextCheckAt, new Date()), or(
    eq(orders.status, "payment_confirmed"),
    and(eq(orders.status, "pending"), gt(orders.createdAt, recent),
      inArray(orders.method, ["ltc", "paypal"])),
  ))).orderBy(asc(orders.nextCheckAt)).limit(3);
  await Promise.all(pending.map(async order => {
    await db.update(orders).set({ nextCheckAt: new Date(Date.now() + 300000) }).where(eq(orders.id, order.id));
    try { await reconcile(order); }
    catch { console.warn("Vérification indisponible pour", order.id); }
  }));
  return new Response("OK");
};
export const config = { schedule: "*/5 * * * *" };

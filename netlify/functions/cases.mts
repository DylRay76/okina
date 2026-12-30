import type { Config, Context } from "@netlify/functions";
import { asc, count, eq, max } from "drizzle-orm";
import { db } from "../../db/index.js";
import { cases } from "../../db/schema.js";
import { denied, fail, json, readBody } from "../../lib/http.js";
import { SUSHI } from "../../lib/shop.js";

const MAX_CASES = 60;

export default async (req: Request, context: Context) => {
  const refusal = denied(req);
  if (refusal) return refusal;

  if (req.method === "POST") {
    const [{ total, last }] = await db.select({ total: count(), last: max(cases.position) }).from(cases);
    if (total >= MAX_CASES) return fail(400, `Tu as atteint la limite de ${MAX_CASES} cases.`);
    const [created] = await db
      .insert(cases)
      .values({ position: (last ?? 0) + 1, sushi: SUSHI[total % SUSHI.length] })
      .returning();
    return json(created, { status: 201 });
  }

  const id = Number(context.params.id);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) return fail(404, "Cette case n'existe plus.");

  if (req.method === "DELETE") {
    await db.delete(cases).where(eq(cases.id, id));
    return json({ ok: true });
  }

  const body = await readBody(req);

  // Reordering: swap the case with its neighbour, renumbering as we go.
  if (body.move === -1 || body.move === 1) {
    const rows = await db.select({ id: cases.id }).from(cases).orderBy(asc(cases.position), asc(cases.id));
    const from = rows.findIndex((row) => row.id === id);
    const to = from + body.move;
    if (from < 0) return fail(404, "Cette case n'existe plus.");
    if (to >= 0 && to < rows.length) {
      [rows[from], rows[to]] = [rows[to], rows[from]];
      await db.transaction(async (tx) => {
        for (const [index, row] of rows.entries())
          await tx.update(cases).set({ position: index + 1 }).where(eq(cases.id, row.id));
      });
    }
    return json({ ok: true });
  }

  const { title, description, priceCents, sushi } = body;
  if (typeof title !== "string" || title.length > 80) return fail(400, "Le nom doit faire 80 caractères maximum.");
  if (typeof description !== "string" || description.length > 600)
    return fail(400, "Le texte doit faire 600 caractères maximum.");
  if (priceCents !== null && !(Number.isInteger(priceCents) && (priceCents as number) > 0 && (priceCents as number) <= 1_000_000))
    return fail(400, "Le prix doit être compris entre 0,01 et 10 000.");
  if (!SUSHI.includes(sushi as string)) return fail(400, "Choisis un sushi dans la liste.");

  const [updated] = await db
    .update(cases)
    .set({
      title: title.trim(),
      description: description.trim(),
      priceCents: priceCents as number | null,
      sushi: sushi as string,
      updatedAt: new Date(),
    })
    .where(eq(cases.id, id))
    .returning();
  return updated ? json(updated) : fail(404, "Cette case n'existe plus.");
};

export const config: Config = {
  path: ["/api/cases", "/api/cases/:id"],
  method: ["POST", "PUT", "DELETE"],
};

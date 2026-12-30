import { isOwner } from "./auth.js";

export const json = (body: unknown, init: ResponseInit = {}) => {
  const headers = new Headers(init.headers);
  headers.set("Cache-Control", "no-store");
  return Response.json(body, { ...init, headers });
};

export const fail = (status: number, error: string) => json({ error }, { status });

export const denied = (req: Request) =>
  isOwner(req) ? null : fail(401, "Ta session a expiré. Reconnecte-toi.");

export async function readBody(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    return body && typeof body === "object" && !Array.isArray(body) ? body : {};
  } catch {
    return {};
  }
}

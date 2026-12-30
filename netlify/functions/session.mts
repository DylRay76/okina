import type { Config } from "@netlify/functions";
import { checkPassword, clearedCookie, isConfigured, sessionCookie } from "../../lib/auth.js";
import { fail, json, readBody } from "../../lib/http.js";

export default async (req: Request) => {
  if (req.method === "DELETE") return json({ ok: true }, { headers: { "Set-Cookie": clearedCookie() } });
  if (!isConfigured()) return fail(503, "Le mot de passe gérant n'est pas encore configuré sur le site.");
  const { password } = await readBody(req);
  if (!checkPassword(password)) return fail(401, "Mot de passe incorrect.");
  return json({ ok: true }, { headers: { "Set-Cookie": sessionCookie() } });
};

export const config: Config = {
  path: "/api/session",
  method: ["POST", "DELETE"],
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] },
};

import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const COOKIE = "okina_gerant";
const MAX_AGE = 60 * 60 * 24 * 7;

const password = () => process.env.OKINA_ADMIN_PASSWORD ?? "";
const digest = (value: string) => createHash("sha256").update(value).digest();
const sign = (payload: string) =>
  createHmac("sha256", digest(`okina-session:${password()}`)).update(payload).digest("base64url");

export const isConfigured = () => password().length > 0;

export const checkPassword = (attempt: unknown) =>
  isConfigured() && typeof attempt === "string" && timingSafeEqual(digest(attempt), digest(password()));

// The signature is keyed on the password, so changing it signs everyone out.
export function sessionCookie() {
  const expires = String(Math.floor(Date.now() / 1000) + MAX_AGE);
  return `${COOKIE}=${expires}.${sign(expires)}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=${MAX_AGE}`;
}

export const clearedCookie = () => `${COOKIE}=; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

export function isOwner(req: Request) {
  if (!isConfigured()) return false;
  const cookie = req.headers.get("cookie")?.split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`));
  const [expires, signature] = cookie?.slice(COOKIE.length + 1).split(".") ?? [];
  if (!expires || !signature || Number(expires) * 1000 < Date.now()) return false;
  return timingSafeEqual(digest(signature), digest(sign(expires)));
}

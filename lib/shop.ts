import { createHash } from "node:crypto";
import { bech32, bech32m, createBase58check } from "@scure/base";
import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { settings } from "../db/schema.js";

export const CURRENCIES = ["EUR", "USD", "CAD", "CHF", "GBP"];
export const SUSHI = ["nigiri", "maki", "tamago", "gunkan", "onigiri", "temaki"];

export type Settings = Omit<typeof settings.$inferSelect, "id">;

export async function getSettings(): Promise<Settings> {
  const [row] = await db.select().from(settings).where(eq(settings.id, 1));
  const { id: _id, ...rest } = row ?? {
    id: 1,
    tagline: "",
    currency: "EUR",
    ltcAddress: "",
    paypalUsername: "",
    discordUrl: "",
  };
  return rest;
}

const base58check = createBase58check((data) => new Uint8Array(createHash("sha256").update(data).digest()));

// Verifies the checksum, so a mistyped address is refused instead of losing customers' money.
export function isLitecoinAddress(address: string) {
  try {
    if (/^ltc1/i.test(address)) {
      const lower = address.toLowerCase() as `ltc1${string}`;
      const version = "qpzry9x8gf2tvdw0s3jn54khce6mua7l".indexOf(lower[4]);
      const { words } = (version === 0 ? bech32 : bech32m).decode(lower);
      const size = bech32.fromWords(words.slice(1)).length;
      return version === 0 ? size === 20 || size === 32 : version === 1 && size === 32;
    }
    const bytes = base58check.decode(address);
    // 0x30 = L…, 0x32 = M…, 0x05 = legacy 3…
    return bytes.length === 21 && [0x30, 0x32, 0x05].includes(bytes[0]);
  } catch {
    return false;
  }
}

// Accepts "okina", "@okina", "paypal.me/okina" or the full link.
export function parsePaypal(input: string) {
  const name = input
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^(www\.)?paypal\.(me|com\/paypalme)\//i, "")
    .replace(/^@/, "")
    .replace(/[/?#].*$/, "");
  return /^[a-z0-9]{1,20}$/i.test(name) ? name : null;
}

export function parseDiscord(input: string) {
  const match = input
    .trim()
    .match(/^(?:https?:\/\/)?(?:www\.)?(discord\.gg\/[\w-]+|(?:discord|discordapp)\.com\/(?:invite\/[\w-]+|channels\/\d+(?:\/\d+)*))\/?$/i);
  return match ? `https://${match[1]}` : null;
}

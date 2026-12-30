import { bigint, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

// One case of the bento box = one product. Empty until the owner fills it in.
export const cases = pgTable("cases", {
  id: serial().primaryKey(),
  position: integer().notNull().default(0),
  title: text().notNull().default(""),
  description: text().notNull().default(""),
  priceCents: integer("price_cents"),
  sushi: text().notNull().default("nigiri"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Single row (id = 1).
export const settings = pgTable("settings", {
  id: integer().primaryKey(),
  tagline: text().notNull().default(""),
  currency: text().notNull().default("EUR"),
  ltcAddress: text("ltc_address").notNull().default(""),
  paypalUsername: text("paypal_username").notNull().default(""),
  discordUrl: text("discord_url").notNull().default(""),
});

export const orders = pgTable("shop_orders", {
  id: text().primaryKey(),
  customerName: text("customer_name").notNull(),
  discordId: text("discord_id"),
  product: text().notNull(),
  totalCents: integer("total_cents").notNull(),
  currency: text().notNull(),
  method: text().notNull(),
  status: text().notNull().default("pending"),
  ticketId: text("ticket_id"),
  error: text(),
  paymentRef: text("payment_ref"),
  ltcSats: bigint("ltc_sats", { mode: "number" }),
  paymentAddress: text("payment_address"),
  transactionId: text("transaction_id"),
  nextCheckAt: timestamp("next_check_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

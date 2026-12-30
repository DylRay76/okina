CREATE TABLE "shop_orders" (
  "id" text PRIMARY KEY NOT NULL,
  "customer_name" text NOT NULL,
  "discord_id" text,
  "product" text NOT NULL,
  "total_cents" integer NOT NULL,
  "currency" text NOT NULL,
  "method" text NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "ticket_id" text,
  "error" text,
  "created_at" timestamp DEFAULT now() NOT NULL
);

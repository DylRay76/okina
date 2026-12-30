ALTER TABLE "shop_orders" ADD COLUMN "payment_ref" text;
ALTER TABLE "shop_orders" ADD COLUMN "ltc_sats" bigint;
ALTER TABLE "shop_orders" ADD COLUMN "payment_address" text;
ALTER TABLE "shop_orders" ADD COLUMN "transaction_id" text;
ALTER TABLE "shop_orders" ADD COLUMN "next_check_at" timestamp DEFAULT now() NOT NULL;
CREATE UNIQUE INDEX "shop_orders_transaction_unique" ON "shop_orders" ("transaction_id") WHERE "transaction_id" IS NOT NULL;
CREATE UNIQUE INDEX "shop_orders_ltc_amount_unique" ON "shop_orders" ("payment_address", "ltc_sats") WHERE "ltc_sats" IS NOT NULL;

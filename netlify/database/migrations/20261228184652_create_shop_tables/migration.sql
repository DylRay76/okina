CREATE TABLE "cases" (
	"id" serial PRIMARY KEY,
	"position" integer DEFAULT 0 NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"price_cents" integer,
	"sushi" text DEFAULT 'nigiri' NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"id" integer PRIMARY KEY,
	"tagline" text DEFAULT '' NOT NULL,
	"currency" text DEFAULT 'EUR' NOT NULL,
	"ltc_address" text DEFAULT '' NOT NULL,
	"paypal_username" text DEFAULT '' NOT NULL,
	"discord_url" text DEFAULT '' NOT NULL
);

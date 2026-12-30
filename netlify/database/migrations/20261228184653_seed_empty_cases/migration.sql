INSERT INTO "settings" ("id") VALUES (1) ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "cases" ("position", "sushi") VALUES
  (1, 'nigiri'),
  (2, 'maki'),
  (3, 'gunkan'),
  (4, 'tamago'),
  (5, 'onigiri'),
  (6, 'temaki'),
  (7, 'maki'),
  (8, 'nigiri');

DROP INDEX "inventory_items_team_sku_idx";--> statement-breakpoint
ALTER TABLE "inventory_items" ADD COLUMN "variant" varchar(100) DEFAULT '' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_items_team_sku_variant_idx" ON "inventory_items" USING btree ("team_id","sku","variant");
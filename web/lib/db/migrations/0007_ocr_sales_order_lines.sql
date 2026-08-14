DROP INDEX "inventory_orders_team_order_no_idx";--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_orders_team_order_item_idx" ON "inventory_orders" USING btree ("team_id","order_no","item_id");
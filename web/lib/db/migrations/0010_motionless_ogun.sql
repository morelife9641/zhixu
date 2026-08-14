CREATE TABLE "inventory_document_lines" (
	"id" serial PRIMARY KEY NOT NULL,
	"team_id" integer NOT NULL,
	"document_id" integer NOT NULL,
	"line_no" integer NOT NULL,
	"item_id" integer NOT NULL,
	"from_warehouse_id" integer,
	"to_warehouse_id" integer,
	"quantity" integer NOT NULL,
	"quantity_delta" integer NOT NULL,
	"unit" varchar(20) NOT NULL,
	"unit_price_cents" integer,
	"amount_cents" integer,
	"source_line_id" varchar(100),
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory_documents" (
	"id" serial PRIMARY KEY NOT NULL,
	"team_id" integer NOT NULL,
	"document_no" varchar(100) NOT NULL,
	"document_type" varchar(20) NOT NULL,
	"business_type" varchar(30) NOT NULL,
	"doc_status" varchar(20) DEFAULT 'draft' NOT NULL,
	"business_date" timestamp DEFAULT now() NOT NULL,
	"source_type" varchar(50),
	"source_id" varchar(100),
	"counterparty_name" varchar(160),
	"remark" text,
	"idempotency_key" varchar(160) NOT NULL,
	"created_by" integer,
	"confirmed_by" integer,
	"cancelled_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"confirmed_at" timestamp,
	"cancelled_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "stock_balances" (
	"id" serial PRIMARY KEY NOT NULL,
	"team_id" integer NOT NULL,
	"item_id" integer NOT NULL,
	"warehouse_id" integer NOT NULL,
	"quantity" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stock_ledger_entries" (
	"id" serial PRIMARY KEY NOT NULL,
	"team_id" integer NOT NULL,
	"item_id" integer NOT NULL,
	"warehouse_id" integer NOT NULL,
	"document_id" integer NOT NULL,
	"document_line_id" integer NOT NULL,
	"quantity_delta" integer NOT NULL,
	"balance_after" integer NOT NULL,
	"occurred_at" timestamp DEFAULT now() NOT NULL,
	"created_by" integer,
	"reversal_of_entry_id" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "warehouses" (
	"id" serial PRIMARY KEY NOT NULL,
	"team_id" integer NOT NULL,
	"name" varchar(100) NOT NULL,
	"code" varchar(50) NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "inventory_movements" ADD COLUMN "warehouse_id" integer;--> statement-breakpoint
ALTER TABLE "inventory_movements" ADD COLUMN "document_id" integer;--> statement-breakpoint
ALTER TABLE "inventory_movements" ADD COLUMN "document_line_id" integer;--> statement-breakpoint
ALTER TABLE "inventory_document_lines" ADD CONSTRAINT "inventory_document_lines_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_document_lines" ADD CONSTRAINT "inventory_document_lines_document_id_inventory_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."inventory_documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_document_lines" ADD CONSTRAINT "inventory_document_lines_item_id_inventory_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."inventory_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_document_lines" ADD CONSTRAINT "inventory_document_lines_from_warehouse_id_warehouses_id_fk" FOREIGN KEY ("from_warehouse_id") REFERENCES "public"."warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_document_lines" ADD CONSTRAINT "inventory_document_lines_to_warehouse_id_warehouses_id_fk" FOREIGN KEY ("to_warehouse_id") REFERENCES "public"."warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_documents" ADD CONSTRAINT "inventory_documents_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_documents" ADD CONSTRAINT "inventory_documents_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_documents" ADD CONSTRAINT "inventory_documents_confirmed_by_users_id_fk" FOREIGN KEY ("confirmed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_documents" ADD CONSTRAINT "inventory_documents_cancelled_by_users_id_fk" FOREIGN KEY ("cancelled_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_balances" ADD CONSTRAINT "stock_balances_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_balances" ADD CONSTRAINT "stock_balances_item_id_inventory_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."inventory_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_balances" ADD CONSTRAINT "stock_balances_warehouse_id_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_ledger_entries" ADD CONSTRAINT "stock_ledger_entries_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_ledger_entries" ADD CONSTRAINT "stock_ledger_entries_item_id_inventory_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."inventory_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_ledger_entries" ADD CONSTRAINT "stock_ledger_entries_warehouse_id_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_ledger_entries" ADD CONSTRAINT "stock_ledger_entries_document_id_inventory_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."inventory_documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_ledger_entries" ADD CONSTRAINT "stock_ledger_entries_document_line_id_inventory_document_lines_id_fk" FOREIGN KEY ("document_line_id") REFERENCES "public"."inventory_document_lines"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_ledger_entries" ADD CONSTRAINT "stock_ledger_entries_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "warehouses" ADD CONSTRAINT "warehouses_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_documents_team_no_idx" ON "inventory_documents" USING btree ("team_id","document_no");--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_documents_team_idempotency_idx" ON "inventory_documents" USING btree ("team_id","idempotency_key");--> statement-breakpoint
CREATE UNIQUE INDEX "stock_balances_team_item_warehouse_idx" ON "stock_balances" USING btree ("team_id","item_id","warehouse_id");--> statement-breakpoint
CREATE UNIQUE INDEX "stock_ledger_document_line_warehouse_idx" ON "stock_ledger_entries" USING btree ("document_line_id","warehouse_id");--> statement-breakpoint
CREATE UNIQUE INDEX "warehouses_team_code_idx" ON "warehouses" USING btree ("team_id","code");--> statement-breakpoint
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_warehouse_id_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_document_id_inventory_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."inventory_documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_document_line_id_inventory_document_lines_id_fk" FOREIGN KEY ("document_line_id") REFERENCES "public"."inventory_document_lines"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
INSERT INTO "warehouses" ("team_id", "name", "code", "is_default", "is_active")
SELECT "id", '默认仓库', 'DEFAULT', true, true FROM "teams"
ON CONFLICT ("team_id", "code") DO NOTHING;--> statement-breakpoint
INSERT INTO "stock_balances" ("team_id", "item_id", "warehouse_id", "quantity")
SELECT item."team_id", item."id", warehouse."id", item."stock"
FROM "inventory_items" item
INNER JOIN "warehouses" warehouse
  ON warehouse."team_id" = item."team_id" AND warehouse."code" = 'DEFAULT'
ON CONFLICT ("team_id", "item_id", "warehouse_id") DO NOTHING;

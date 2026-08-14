CREATE TABLE "inventory_categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"team_id" integer NOT NULL,
	"parent_id" integer,
	"name" varchar(100) NOT NULL,
	"code" varchar(120) NOT NULL,
	"source" varchar(20) DEFAULT 'preset' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "inventory_items" ADD COLUMN "category_id" integer;--> statement-breakpoint
ALTER TABLE "teams" ADD COLUMN "industry_preset" varchar(50);--> statement-breakpoint
ALTER TABLE "inventory_categories" ADD CONSTRAINT "inventory_categories_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_categories_team_code_idx" ON "inventory_categories" USING btree ("team_id","code");
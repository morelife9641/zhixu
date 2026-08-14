CREATE TABLE "crm_activities" (
	"id" serial PRIMARY KEY NOT NULL,
	"team_id" integer NOT NULL,
	"customer_id" integer NOT NULL,
	"contact_id" integer,
	"user_id" integer,
	"activity_type" varchar(30) DEFAULT 'note' NOT NULL,
	"content" text NOT NULL,
	"happened_at" timestamp DEFAULT now() NOT NULL,
	"next_follow_up_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "crm_contacts" (
	"id" serial PRIMARY KEY NOT NULL,
	"team_id" integer NOT NULL,
	"customer_id" integer NOT NULL,
	"name" varchar(100) NOT NULL,
	"title" varchar(80),
	"phone" varchar(20),
	"email" varchar(255),
	"is_primary" boolean DEFAULT false NOT NULL,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"archived_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "crm_customers" (
	"id" serial PRIMARY KEY NOT NULL,
	"team_id" integer NOT NULL,
	"name" varchar(160) NOT NULL,
	"customer_type" varchar(20) DEFAULT 'company' NOT NULL,
	"stage" varchar(30) DEFAULT 'lead' NOT NULL,
	"source" varchar(50) DEFAULT 'manual' NOT NULL,
	"industry" varchar(80),
	"owner_id" integer,
	"notes" text,
	"last_contact_at" timestamp,
	"next_follow_up_at" timestamp,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"archived_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "recruiting_candidates" (
	"id" serial PRIMARY KEY NOT NULL,
	"team_id" integer NOT NULL,
	"position_id" integer,
	"name" varchar(100) NOT NULL,
	"phone" varchar(20),
	"email" varchar(255),
	"source" varchar(50) DEFAULT 'manual' NOT NULL,
	"stage" varchar(30) DEFAULT 'new' NOT NULL,
	"current_company" varchar(160),
	"current_title" varchar(120),
	"resume_url" text,
	"notes" text,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"archived_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "recruiting_interviews" (
	"id" serial PRIMARY KEY NOT NULL,
	"team_id" integer NOT NULL,
	"candidate_id" integer NOT NULL,
	"position_id" integer,
	"interviewer_id" integer,
	"scheduled_at" timestamp NOT NULL,
	"duration_minutes" integer DEFAULT 60 NOT NULL,
	"method" varchar(30) DEFAULT 'onsite' NOT NULL,
	"location" varchar(200),
	"status" varchar(20) DEFAULT 'scheduled' NOT NULL,
	"feedback" text,
	"rating" integer,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recruiting_positions" (
	"id" serial PRIMARY KEY NOT NULL,
	"team_id" integer NOT NULL,
	"title" varchar(120) NOT NULL,
	"department" varchar(80),
	"employment_type" varchar(30) DEFAULT 'full_time' NOT NULL,
	"workplace" varchar(30) DEFAULT 'onsite' NOT NULL,
	"location" varchar(120),
	"headcount" integer DEFAULT 1 NOT NULL,
	"status" varchar(20) DEFAULT 'open' NOT NULL,
	"description" text,
	"owner_id" integer,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"archived_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "recruiting_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"team_id" integer NOT NULL,
	"default_interview_duration" integer DEFAULT 60 NOT NULL,
	"default_interview_method" varchar(30) DEFAULT 'onsite' NOT NULL,
	"duplicate_policy" varchar(30) DEFAULT 'phone_or_email' NOT NULL,
	"updated_by" integer,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "crm_activities" ADD CONSTRAINT "crm_activities_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_activities" ADD CONSTRAINT "crm_activities_customer_id_crm_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."crm_customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_activities" ADD CONSTRAINT "crm_activities_contact_id_crm_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."crm_contacts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_activities" ADD CONSTRAINT "crm_activities_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_contacts" ADD CONSTRAINT "crm_contacts_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_contacts" ADD CONSTRAINT "crm_contacts_customer_id_crm_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."crm_customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_contacts" ADD CONSTRAINT "crm_contacts_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_customers" ADD CONSTRAINT "crm_customers_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_customers" ADD CONSTRAINT "crm_customers_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crm_customers" ADD CONSTRAINT "crm_customers_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruiting_candidates" ADD CONSTRAINT "recruiting_candidates_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruiting_candidates" ADD CONSTRAINT "recruiting_candidates_position_id_recruiting_positions_id_fk" FOREIGN KEY ("position_id") REFERENCES "public"."recruiting_positions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruiting_candidates" ADD CONSTRAINT "recruiting_candidates_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruiting_interviews" ADD CONSTRAINT "recruiting_interviews_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruiting_interviews" ADD CONSTRAINT "recruiting_interviews_candidate_id_recruiting_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."recruiting_candidates"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruiting_interviews" ADD CONSTRAINT "recruiting_interviews_position_id_recruiting_positions_id_fk" FOREIGN KEY ("position_id") REFERENCES "public"."recruiting_positions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruiting_interviews" ADD CONSTRAINT "recruiting_interviews_interviewer_id_users_id_fk" FOREIGN KEY ("interviewer_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruiting_interviews" ADD CONSTRAINT "recruiting_interviews_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruiting_positions" ADD CONSTRAINT "recruiting_positions_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruiting_positions" ADD CONSTRAINT "recruiting_positions_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruiting_positions" ADD CONSTRAINT "recruiting_positions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruiting_settings" ADD CONSTRAINT "recruiting_settings_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recruiting_settings" ADD CONSTRAINT "recruiting_settings_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "crm_activities_team_customer_time_idx" ON "crm_activities" USING btree ("team_id","customer_id","happened_at");--> statement-breakpoint
CREATE INDEX "crm_contacts_team_customer_idx" ON "crm_contacts" USING btree ("team_id","customer_id");--> statement-breakpoint
CREATE INDEX "crm_customers_team_stage_idx" ON "crm_customers" USING btree ("team_id","stage");--> statement-breakpoint
CREATE INDEX "crm_customers_team_updated_idx" ON "crm_customers" USING btree ("team_id","updated_at");--> statement-breakpoint
CREATE INDEX "recruiting_candidates_team_stage_idx" ON "recruiting_candidates" USING btree ("team_id","stage");--> statement-breakpoint
CREATE INDEX "recruiting_candidates_team_position_idx" ON "recruiting_candidates" USING btree ("team_id","position_id");--> statement-breakpoint
CREATE INDEX "recruiting_interviews_team_schedule_idx" ON "recruiting_interviews" USING btree ("team_id","scheduled_at");--> statement-breakpoint
CREATE INDEX "recruiting_positions_team_status_idx" ON "recruiting_positions" USING btree ("team_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "recruiting_settings_team_idx" ON "recruiting_settings" USING btree ("team_id");
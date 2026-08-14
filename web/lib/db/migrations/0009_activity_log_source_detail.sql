ALTER TABLE "activity_logs" ADD COLUMN "source" varchar(30) DEFAULT 'web' NOT NULL;--> statement-breakpoint
ALTER TABLE "activity_logs" ADD COLUMN "detail" text;
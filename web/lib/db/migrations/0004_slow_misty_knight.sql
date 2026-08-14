ALTER TABLE "invitations" ALTER COLUMN "email" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "invitations" ADD COLUMN "phone" varchar(20);--> statement-breakpoint
ALTER TABLE "invitations" ADD COLUMN "invite_code" varchar(32);--> statement-breakpoint
UPDATE "invitations" SET "invite_code" = upper(substr(md5("id"::text || clock_timestamp()::text || random()::text), 1, 12)) WHERE "invite_code" IS NULL;--> statement-breakpoint
ALTER TABLE "invitations" ALTER COLUMN "invite_code" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_invite_code_unique" UNIQUE("invite_code");

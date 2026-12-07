ALTER TABLE "activity" RENAME COLUMN "managedBy" TO "managed_by";--> statement-breakpoint
ALTER TABLE "log" RENAME COLUMN "createdAt" TO "created_at";--> statement-breakpoint
DROP INDEX "subscription_user_id_idx";--> statement-breakpoint
ALTER TABLE "activity" ADD CONSTRAINT "activity_managed_by_group_name_fk" FOREIGN KEY ("managed_by") REFERENCES "public"."group"("name") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "log" ADD CONSTRAINT "log_group_group_name_fk" FOREIGN KEY ("group") REFERENCES "public"."group"("name") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "subscription_user_id_idx" ON "subscription" USING btree ("user_id");
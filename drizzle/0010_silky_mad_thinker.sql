ALTER TABLE "subscription" RENAME COLUMN "user_id" TO "end_user_id";--> statement-breakpoint
ALTER TABLE "subscription" DROP CONSTRAINT "subscription_user_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "log" ALTER COLUMN "type" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."log_type";--> statement-breakpoint
CREATE TYPE "public"."log_type" AS ENUM('create_endUser', 'update_endUser', 'update_product', 'create_staff', 'update_staff', 'create_subscription', 'update_subscription', 'ran_query', 'changed_password', 'changed_email', 'create_product_group');--> statement-breakpoint
ALTER TABLE "log" ALTER COLUMN "type" SET DATA TYPE "public"."log_type" USING "type"::"public"."log_type";--> statement-breakpoint
DROP INDEX "subscription_user_id_idx";--> statement-breakpoint
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_end_user_id_user_id_fk" FOREIGN KEY ("end_user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "subscription_user_id_idx" ON "subscription" USING btree ("end_user_id");
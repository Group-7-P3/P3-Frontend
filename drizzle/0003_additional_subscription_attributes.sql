ALTER TABLE "log" ALTER COLUMN "type" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."log_type";--> statement-breakpoint
CREATE TYPE "public"."log_type" AS ENUM('create_user', 'update_user', 'update_product', 'create_staff', 'update_staff', 'delete_staff', 'create_subscription', 'update_subscription', 'ran_query', 'changed_password', 'changed_email', 'create_product_group');--> statement-breakpoint
ALTER TABLE "log" ALTER COLUMN "type" SET DATA TYPE "public"."log_type" USING "type"::"public"."log_type";--> statement-breakpoint
ALTER TABLE "subscription" ADD COLUMN "payment_provider" text;--> statement-breakpoint
ALTER TABLE "subscription" ADD COLUMN "external_reference" text;
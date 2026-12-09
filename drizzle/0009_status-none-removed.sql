ALTER TABLE "invoice" ALTER COLUMN "status" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "invoice" ALTER COLUMN "status" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."invoice_type";--> statement-breakpoint
CREATE TYPE "public"."invoice_type" AS ENUM('sent', 'paid');--> statement-breakpoint
ALTER TABLE "invoice" ALTER COLUMN "status" SET DATA TYPE "public"."invoice_type" USING "status"::"public"."invoice_type";
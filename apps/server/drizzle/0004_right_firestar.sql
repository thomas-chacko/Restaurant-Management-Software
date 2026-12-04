CREATE TYPE "public"."gender" AS ENUM('male', 'female', 'other');--> statement-breakpoint
CREATE TYPE "public"."marital_status" AS ENUM('single', 'married', 'divorced', 'widowed');--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "date_of_birth" date;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "gender" "gender";--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "marital_status" "marital_status";--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "blood_group" varchar(10);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "address" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "city" varchar(100);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "state" varchar(100);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "pincode" varchar(10);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "emergency_contact_name" varchar(255);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "emergency_contact_phone" varchar(20);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "emergency_contact_relation" varchar(50);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "aadhar_number" varchar(255);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "pan_number" varchar(20);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "bank_account_number" varchar(255);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "bank_name" varchar(255);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "ifsc_code" varchar(20);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "account_holder_name" varchar(255);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "joining_date" date;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "employee_id" varchar(50);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "designation" varchar(100);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "department" varchar(100);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "salary" varchar(255);
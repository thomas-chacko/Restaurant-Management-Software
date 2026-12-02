-- Remove old token column, add refresh_token column
ALTER TABLE "sessions" DROP COLUMN IF EXISTS "token";
ALTER TABLE "sessions" ADD COLUMN "refresh_token" varchar(255) NOT NULL DEFAULT '';
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_refresh_token_unique" UNIQUE("refresh_token");
-- Remove the default after adding
ALTER TABLE "sessions" ALTER COLUMN "refresh_token" DROP DEFAULT;

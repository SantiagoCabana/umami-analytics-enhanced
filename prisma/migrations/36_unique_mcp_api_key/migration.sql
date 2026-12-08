ALTER TABLE "api_key" ADD COLUMN "is_mcp" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "api_key" ADD COLUMN "mcp_secret" VARCHAR(512);
CREATE UNIQUE INDEX "api_key_one_mcp_per_user" ON "api_key" ("user_id") WHERE "is_mcp" = true;

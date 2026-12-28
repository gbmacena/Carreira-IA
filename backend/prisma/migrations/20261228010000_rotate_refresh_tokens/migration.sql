-- O login passou para cookie: as sessões antigas não servem mais, e cada pessoa entra de novo uma vez.
DELETE FROM "refresh_tokens";

ALTER TABLE "refresh_tokens" ADD COLUMN "sessionId" TEXT NOT NULL,
ADD COLUMN "replacedAt" TIMESTAMP(3);

CREATE INDEX "refresh_tokens_sessionId_idx" ON "refresh_tokens"("sessionId");
CREATE INDEX "refresh_tokens_expiresAt_idx" ON "refresh_tokens"("expiresAt");

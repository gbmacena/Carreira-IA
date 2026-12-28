-- O banco passa a guardar só o hash do token. As sessões abertas continuam valendo.
ALTER TABLE "refresh_tokens" RENAME COLUMN "token" TO "tokenHash";
ALTER INDEX "refresh_tokens_token_key" RENAME TO "refresh_tokens_tokenHash_key";

UPDATE "refresh_tokens" SET "tokenHash" = encode(sha256(convert_to("tokenHash", 'UTF8')), 'hex');

-- CreateEnum
CREATE TYPE "ResumeStatus" AS ENUM ('QUESTIONS', 'QUEUED', 'PROCESSING', 'READY', 'FAILED');

-- CreateEnum
CREATE TYPE "ResumeTemplate" AS ENUM ('CLASSIC', 'COMPACT', 'DETAILED');

-- CreateEnum
CREATE TYPE "ItemDecision" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED', 'EDITED');

-- CreateEnum
CREATE TYPE "QuestionKind" AS ENUM ('QUANTITY', 'RESULT', 'ROLE', 'TOOL', 'DEADLINE');

-- AlterTable
ALTER TABLE "analyses" ADD COLUMN     "contact" JSONB,
ADD COLUMN     "contentHash" TEXT,
ADD COLUMN     "promptVersion" TEXT,
ADD COLUMN     "requeueCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "sourceLines" JSONB,
ADD COLUMN     "waitingUntil" TIMESTAMP(3),
ALTER COLUMN "filePath" DROP NOT NULL;

-- CreateTable
CREATE TABLE "resumes" (
    "id" TEXT NOT NULL,
    "analysisId" TEXT NOT NULL,
    "status" "ResumeStatus" NOT NULL DEFAULT 'QUESTIONS',
    "contact" JSONB NOT NULL,
    "structure" JSONB NOT NULL,
    "template" "ResumeTemplate" NOT NULL DEFAULT 'CLASSIC',
    "waitingUntil" TIMESTAMP(3),
    "answeredAt" TIMESTAMP(3),
    "readyAt" TIMESTAMP(3),
    "errorMessage" TEXT,
    "requeueCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "resumes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resume_items" (
    "id" TEXT NOT NULL,
    "resumeId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "originalText" TEXT NOT NULL,
    "answerScope" TEXT NOT NULL,
    "suggestedText" TEXT,
    "strong" JSONB,
    "blockReason" TEXT,
    "decision" "ItemDecision" NOT NULL DEFAULT 'PENDING',
    "editedText" TEXT,

    CONSTRAINT "resume_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resume_questions" (
    "id" TEXT NOT NULL,
    "resumeId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "kind" "QuestionKind" NOT NULL,
    "text" TEXT NOT NULL,
    "answer" TEXT,

    CONSTRAINT "resume_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_calls" (
    "id" TEXT NOT NULL,
    "analysisId" TEXT,
    "step" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "promptVersion" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "thoughtTokens" INTEGER,
    "durationMs" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_calls_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "resumes_analysisId_key" ON "resumes"("analysisId");

-- CreateIndex
CREATE UNIQUE INDEX "resume_items_resumeId_position_key" ON "resume_items"("resumeId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "resume_questions_itemId_key" ON "resume_questions"("itemId");

-- CreateIndex
CREATE UNIQUE INDEX "resume_questions_resumeId_position_key" ON "resume_questions"("resumeId", "position");

-- CreateIndex
CREATE INDEX "ai_calls_analysisId_idx" ON "ai_calls"("analysisId");

-- CreateIndex
CREATE INDEX "ai_calls_createdAt_idx" ON "ai_calls"("createdAt");

-- CreateIndex
CREATE INDEX "analyses_userId_createdAt_idx" ON "analyses"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "analyses_userId_contentHash_key" ON "analyses"("userId", "contentHash");

-- AddForeignKey
ALTER TABLE "resumes" ADD CONSTRAINT "resumes_analysisId_fkey" FOREIGN KEY ("analysisId") REFERENCES "analyses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resume_items" ADD CONSTRAINT "resume_items_resumeId_fkey" FOREIGN KEY ("resumeId") REFERENCES "resumes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resume_questions" ADD CONSTRAINT "resume_questions_resumeId_fkey" FOREIGN KEY ("resumeId") REFERENCES "resumes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resume_questions" ADD CONSTRAINT "resume_questions_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "resume_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_calls" ADD CONSTRAINT "ai_calls_analysisId_fkey" FOREIGN KEY ("analysisId") REFERENCES "analyses"("id") ON DELETE SET NULL ON UPDATE CASCADE;


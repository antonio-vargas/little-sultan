-- CreateEnum
CREATE TYPE "AiGenerationStatus" AS ENUM ('PENDING', 'DONE', 'FAILED');

-- CreateTable
CREATE TABLE "ai_avatar_generations" (
    "id" UUID NOT NULL,
    "prompt_hash" TEXT NOT NULL,
    "attributes" JSONB NOT NULL,
    "prompt" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "status" "AiGenerationStatus" NOT NULL DEFAULT 'PENDING',
    "image_key" TEXT,
    "mime_type" TEXT,
    "error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_avatar_generations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ai_avatar_generations_prompt_hash_key" ON "ai_avatar_generations"("prompt_hash");

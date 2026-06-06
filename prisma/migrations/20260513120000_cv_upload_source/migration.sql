-- CreateEnum
CREATE TYPE "CvUploadSource" AS ENUM ('TEXT', 'JSON', 'XML', 'PDF');

-- AlterTable
ALTER TABLE "Application" ADD COLUMN "cvUploadSource" "CvUploadSource" NOT NULL DEFAULT 'TEXT';

-- AlterTable
ALTER TABLE "Candidate" ADD COLUMN     "languages" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "Vacancy" ADD COLUMN     "incompatibleSkills" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "requiredLanguages" TEXT[] DEFAULT ARRAY[]::TEXT[];

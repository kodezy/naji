-- DropForeignKey
ALTER TABLE "export" DROP CONSTRAINT "export_userId_fkey";

-- DropTable
DROP TABLE "export";

-- DropEnum
DROP TYPE "ExportStatus";

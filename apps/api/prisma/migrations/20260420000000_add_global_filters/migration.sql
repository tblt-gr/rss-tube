-- CreateTable
CREATE TABLE "global_filters" (
    "id" SERIAL NOT NULL,
    "field" "FilterField" NOT NULL,
    "expressions" TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "global_filters_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "settings" ADD COLUMN "hide_no_description_global" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "channel_categories" (
    "channel_id" INTEGER NOT NULL,
    "category_id" INTEGER NOT NULL,

    CONSTRAINT "channel_categories_pkey" PRIMARY KEY ("channel_id","category_id")
);

INSERT INTO "channel_categories" ("channel_id", "category_id")
SELECT "id", "category_id" FROM "channels" WHERE "category_id" IS NOT NULL;

ALTER TABLE "channels" DROP COLUMN "category_id";

ALTER TABLE "channel_categories" ADD CONSTRAINT "channel_categories_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "channels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "channel_categories" ADD CONSTRAINT "channel_categories_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

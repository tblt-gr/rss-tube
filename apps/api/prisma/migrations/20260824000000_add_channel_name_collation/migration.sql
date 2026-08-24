CREATE COLLATION channel_name_insensitive (
    provider = icu,
    locale = 'und-u-ks-level1',
    deterministic = false
);

ALTER TABLE "channels" ADD COLUMN "name_sort" VARCHAR(255)
COLLATE channel_name_insensitive GENERATED ALWAYS AS ("name") STORED;

CREATE INDEX "channels_name_sort_id_idx" ON "channels"("name_sort", "id");

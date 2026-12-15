DO $$
BEGIN
    DROP INDEX "asset_gameId_name_key";

    CREATE UNIQUE INDEX "asset_gameId_name_key" ON "asset" ("gameId", (lower("name")));
END
$$;

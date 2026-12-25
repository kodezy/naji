DO $$
BEGIN
    DROP INDEX "server_gameId_name_key";
    DROP INDEX "category_gameId_name_key";

    CREATE UNIQUE INDEX "server_gameId_name_key" ON "server" ("gameId", (lower("name")));
    CREATE UNIQUE INDEX "category_gameId_name_key" ON "category" ("gameId", (lower("name")));
END
$$;

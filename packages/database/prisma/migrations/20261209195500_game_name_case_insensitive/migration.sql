DROP INDEX "game_userId_name_key";

CREATE UNIQUE INDEX "game_userId_name_key" ON "game" ("userId", (lower("name")));

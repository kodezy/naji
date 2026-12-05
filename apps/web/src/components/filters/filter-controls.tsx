import { FilterSelect } from "@/components/filters/filter-select";
import { useAccounts, useAssets, useCategories, useCustomers, useGames, useWorlds } from "@/hooks/use-catalog";
import { useFilters } from "@/hooks/use-filters";

export function FilterControls() {
  const { search, setFilter } = useFilters();
  const games = useGames().data ?? [];
  const accounts = useAccounts().data ?? [];
  const worlds = useWorlds().data ?? [];
  const categories = useCategories().data ?? [];
  const assets = useAssets().data ?? [];
  const customers = useCustomers().data ?? [];
  const gameBound = (rows: { id: string; name: string; gameId: string }[]) =>
    rows.filter(({ gameId }) => gameId === search.gameId);
  const noGame = search.gameId === undefined;

  return (
    <>
      <FilterSelect
        label="Game"
        allLabel="All games"
        value={search.gameId}
        options={games}
        onChange={(value) => setFilter("gameId", value)}
      />
      <FilterSelect
        label="Account"
        allLabel="All accounts"
        value={search.accountId}
        options={gameBound(accounts)}
        disabled={noGame}
        onChange={(value) => setFilter("accountId", value)}
      />
      <FilterSelect
        label="World"
        allLabel="All worlds"
        value={search.worldId}
        options={gameBound(worlds)}
        disabled={noGame}
        onChange={(value) => setFilter("worldId", value)}
      />
      <FilterSelect
        label="Category"
        allLabel="All categories"
        value={search.categoryId}
        options={categories}
        onChange={(value) => setFilter("categoryId", value)}
      />
      <FilterSelect
        label="Asset"
        allLabel="All assets"
        value={search.assetId}
        options={gameBound(assets)}
        disabled={noGame}
        onChange={(value) => setFilter("assetId", value)}
      />
      <FilterSelect
        label="Customer"
        allLabel="All customers"
        value={search.customerId}
        options={customers}
        onChange={(value) => setFilter("customerId", value)}
      />
    </>
  );
}

import type { CommunitySummary } from "@naji/schemas";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { DateRangePicker } from "@/components/filters/date-range-picker";
import { SearchBox } from "@/components/filters/search-box";
import { PageHeader } from "@/components/layout/page-header";
import { CreateButton } from "@/components/ui/create-button";
import { useCommunitySummaries } from "@/features/communities/api/use-community-summaries";
import { CommunitiesTable } from "@/features/communities/components/communities-table";
import { CommunityForm } from "@/features/communities/components/community-form";
import { DeleteCommunityDialog } from "@/features/communities/components/delete-community-dialog";
import { COMMUNITY_SORT_ORDERS, DEFAULT_COMMUNITY_SORT } from "@/features/communities/utils/community-sort";
import { useFilters } from "@/hooks/use-filters";
import { useTableSort } from "@/hooks/use-table-sort";

type Editing = { community?: CommunitySummary } | undefined;

export function CommunitiesPage() {
  const { t } = useTranslation("layout");
  const { t: copy } = useTranslation("communities");
  const { search, setPeriod, reset } = useFilters();
  const communities = useCommunitySummaries(search);
  const { sort, toggle } = useTableSort(COMMUNITY_SORT_ORDERS, DEFAULT_COMMUNITY_SORT);
  const [editing, setEditing] = useState<Editing>();
  const [deleting, setDeleting] = useState<CommunitySummary>();
  const hasFilters = search.q !== undefined || search.from !== undefined || search.to !== undefined;

  return (
    <>
      <PageHeader
        title={t("nav.communities")}
        action={<CreateButton label={copy("new")} compact onClick={() => setEditing({})} />}
      />
      <div className="flex flex-col gap-3 p-4 md:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <SearchBox label={copy("search")} placeholder={copy("searchPlaceholder")} />
          <DateRangePicker
            from={search.from}
            to={search.to}
            clearable
            onChange={({ from, to }) => setPeriod(from, to)}
          />
        </div>
        <CommunitiesTable
          data={communities.data}
          loading={communities.isPending}
          refreshing={communities.isPlaceholderData}
          failed={communities.isError && !communities.data}
          hasFilters={hasFilters}
          sort={sort}
          onSort={toggle}
          onEdit={(community) => setEditing({ community })}
          onDelete={setDeleting}
          onNew={() => setEditing({})}
          onClearFilters={reset}
          onRetry={() => communities.refetch()}
        />
      </div>
      <CommunityForm
        community={editing?.community}
        open={editing !== undefined}
        onOpenChange={(open) => !open && setEditing(undefined)}
      />
      <DeleteCommunityDialog community={deleting} onClose={() => setDeleting(undefined)} />
    </>
  );
}

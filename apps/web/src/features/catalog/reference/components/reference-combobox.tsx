import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { CreatableCombobox, type CreatableComboboxProps } from "@/components/ui/creatable-combobox";
import { type SuggestionKind, useSuggestions } from "@/features/catalog/reference/api/use-reference";
import type { ReferencePick } from "@/features/catalog/reference/utils/reference-pick";
import { type OwnedRecord, offeredNames } from "@/features/catalog/reference/utils/suggestions";

const LOAD_AHEAD = "0px 0px 200px";

type ComboboxOwnedProps = "value" | "selectedName" | "options" | "emptyText" | "ranked" | "onSearchChange" | "onSelect";

type ReferenceComboboxProps = Omit<CreatableComboboxProps, ComboboxOwnedProps> & {
  kind: SuggestionKind;
  referenceGameId: string;
  records: OwnedRecord[];
  picked: ReferencePick | null;
  onPick: (pick: ReferencePick) => void;
};

export function ReferenceCombobox({
  kind,
  referenceGameId,
  records,
  picked,
  onPick,
  ...props
}: ReferenceComboboxProps) {
  const { t } = useTranslation("catalog");
  const [typed, setTyped] = useState("");
  const { suggestions, failed, loading, nextPage } = useSuggestions(kind, referenceGameId, typed);
  const options = offeredNames(records, suggestions, typed);
  const waiting = loading || (Boolean(nextPage) && !failed);
  const count = t(nextPage ? "moreResults" : "resultCount", { count: options.length });

  function select(id: string) {
    const option = options.find((candidate) => candidate.id === id);

    if (option) {
      onPick({ referenceId: id, name: option.name, category: option.category });
    }
  }

  return (
    <CreatableCombobox
      {...props}
      value={picked?.referenceId ?? ""}
      selectedName={picked?.name}
      options={options}
      emptyText={waiting ? t("loadingNames") : failed ? "" : t("noResults")}
      ranked={{
        summary: typed && !loading ? count : "",
        notice: failed ? t("suggestionsUnavailable") : undefined,
        end: nextPage && <ListEnd key={`${nextPage.after}:${typed}`} onReach={nextPage.load} />,
      }}
      onSearchChange={setTyped}
      onSelect={select}
    />
  );
}

function ListEnd({ onReach }: { onReach: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const reach = useEffectEvent(onReach);

  useEffect(() => {
    const end = ref.current;

    if (!end) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some(({ isIntersecting }) => isIntersecting)) {
          reach();
        }
      },
      { root: end.closest("[cmdk-list]"), rootMargin: LOAD_AHEAD },
    );

    observer.observe(end);

    return () => observer.disconnect();
  }, []);

  return <div ref={ref} aria-hidden className="h-px" />;
}

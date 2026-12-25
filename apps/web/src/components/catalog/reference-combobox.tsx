import { useState } from "react";
import { useTranslation } from "react-i18next";

import { CreatableCombobox, type CreatableComboboxProps } from "@/components/catalog/creatable-combobox";
import { type SuggestionKind, useSuggestions } from "@/hooks/use-reference";
import { useLocale } from "@/shared/i18n/store";
import type { ReferencePick } from "@/shared/reference/reference-pick";
import { mergeSuggestions, type OwnedRecord } from "@/shared/reference/suggestions";

type ReferenceComboboxProps = Omit<CreatableComboboxProps, "options" | "selectedName" | "ranked" | "onSearchChange"> & {
  kind: SuggestionKind;
  referenceGameId: string | null;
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
  const locale = useLocale();
  const [typed, setTyped] = useState("");
  const { suggestions, failed, loading } = useSuggestions(kind, referenceGameId, typed);

  if (!referenceGameId) {
    return <CreatableCombobox {...props} options={records} />;
  }

  const options = mergeSuggestions(records, suggestions, typed, locale);

  function select(id: string) {
    const option = options.find((candidate) => candidate.id === id);

    if (option?.suggestion) {
      onPick({ referenceId: id, locale, name: option.name, category: option.suggestion.category });
    } else {
      props.onSelect(id);
    }
  }

  return (
    <CreatableCombobox
      {...props}
      value={picked?.referenceId ?? props.value}
      selectedName={picked?.name ?? records.find(({ id }) => id === props.value)?.name}
      options={options}
      ranked={{
        summary: typed && !loading ? t("resultCount", { count: options.length }) : "",
        notice: failed ? t("suggestionsUnavailable") : undefined,
      }}
      onSearchChange={setTyped}
      onSelect={select}
    />
  );
}

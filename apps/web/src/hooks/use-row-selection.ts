import { useState } from "react";

export type RowSelection = {
  selected: string[];
  allChecked: boolean | "indeterminate";
  isSelected: (id: string) => boolean;
  toggle: (id: string) => void;
  toggleAll: () => void;
  clear: () => void;
};

export function useRowSelection(visibleIds: string[], scope: string): RowSelection {
  const [state, setState] = useState<{ scope: string; ids: string[] }>({ scope, ids: [] });
  const selected = state.scope === scope ? state.ids.filter((id) => visibleIds.includes(id)) : [];
  const allChecked = selected.length === 0 ? false : selected.length === visibleIds.length ? true : "indeterminate";

  return {
    selected,
    allChecked,
    isSelected: (id) => selected.includes(id),
    toggle: (id) =>
      setState({ scope, ids: selected.includes(id) ? selected.filter((other) => other !== id) : [...selected, id] }),
    toggleAll: () => setState({ scope, ids: allChecked === true ? [] : visibleIds }),
    clear: () => setState({ scope, ids: [] }),
  };
}

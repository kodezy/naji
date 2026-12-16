import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useRowSelection } from "../use-row-selection";

describe("useRowSelection", () => {
  it("toggles rows and reports the tri-state of the page", () => {
    const { result } = renderHook(() => useRowSelection(["a", "b", "c"], "page-1"));

    expect(result.current.allChecked).toBe(false);

    act(() => result.current.toggle("a"));

    expect(result.current.selected).toEqual(["a"]);
    expect(result.current.allChecked).toBe("indeterminate");

    act(() => result.current.toggleAll());

    expect(result.current.selected).toEqual(["a", "b", "c"]);
    expect(result.current.allChecked).toBe(true);

    act(() => result.current.toggleAll());

    expect(result.current.selected).toEqual([]);
  });

  it("selects every visible row from an indeterminate state", () => {
    const { result } = renderHook(() => useRowSelection(["a", "b"], "page-1"));

    act(() => result.current.toggle("a"));
    act(() => result.current.toggleAll());

    expect(result.current.selected).toEqual(["a", "b"]);
  });

  it("clears when the scope changes and drops rows that are no longer visible", () => {
    const { result, rerender } = renderHook(({ ids, scope }) => useRowSelection(ids, scope), {
      initialProps: { ids: ["a", "b"], scope: "page-1" },
    });

    act(() => result.current.toggleAll());
    rerender({ ids: ["b"], scope: "page-1" });

    expect(result.current.selected).toEqual(["b"]);

    rerender({ ids: ["b"], scope: "page-2" });

    expect(result.current.selected).toEqual([]);
  });
});

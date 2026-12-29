import { render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { RankedBarList } from "@/features/performance/components/ranked-bar-list";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="/transactions">{children}</a>,
}));

describe("RankedBarList", () => {
  it("grows bars to their share of the largest value and follows new values", async () => {
    const { rerender } = render(
      <RankedBarList
        items={[
          { id: "a", label: "Ana", value: 100, display: "100", search: {} },
          { id: "b", label: "Bruno", value: 50, display: "50", search: {} },
        ]}
      />,
    );

    await waitFor(() => {
      expect(bar("Ana")).toHaveStyle({ width: "100%" });
      expect(bar("Bruno")).toHaveStyle({ width: "50%" });
    });

    rerender(
      <RankedBarList
        items={[
          { id: "a", label: "Ana", value: 20, display: "20", search: {} },
          { id: "b", label: "Bruno", value: 80, display: "80", search: {} },
        ]}
      />,
    );

    await waitFor(() => {
      expect(bar("Ana")).toHaveStyle({ width: "25%" });
      expect(bar("Bruno")).toHaveStyle({ width: "100%" });
    });
  });
});

function bar(label: string) {
  return screen.getByText(label).closest("a")?.querySelector("[aria-hidden] > div");
}

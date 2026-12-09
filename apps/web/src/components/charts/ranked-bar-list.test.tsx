import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { RankedBarList } from "@/components/charts/ranked-bar-list";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="/transactions">{children}</a>,
}));

describe("RankedBarList", () => {
  it("sizes bars by value and animates width", () => {
    const { rerender } = render(
      <RankedBarList
        items={[
          { id: "a", label: "Ana", value: 100, display: "100", search: {} },
          { id: "b", label: "Bruno", value: 50, display: "50", search: {} },
        ]}
      />,
    );

    const ana = screen.getByText("Ana").closest("a")?.querySelector("[aria-hidden] > div");
    const bruno = screen.getByText("Bruno").closest("a")?.querySelector("[aria-hidden] > div");

    expect(ana).toHaveStyle({ width: "100%" });
    expect(bruno).toHaveStyle({ width: "50%" });
    expect(ana).toHaveClass("transition-[width]");

    rerender(
      <RankedBarList
        items={[
          { id: "a", label: "Ana", value: 20, display: "20", search: {} },
          { id: "b", label: "Bruno", value: 80, display: "80", search: {} },
        ]}
      />,
    );

    expect(screen.getByText("Ana").closest("a")?.querySelector("[aria-hidden] > div")).toHaveStyle({ width: "25%" });
    expect(screen.getByText("Bruno").closest("a")?.querySelector("[aria-hidden] > div")).toHaveStyle({ width: "100%" });
  });
});

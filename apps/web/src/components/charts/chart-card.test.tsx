import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { ChartCard } from "./chart-card";
import { Money } from "@/components/values/money";
import { SignedAmount } from "@/components/values/signed-amount";

const table = {
  columns: ["Period", "Purchases", "Realized profit"],
  rows: [
    ["01/11/2026", <Money key="a" value="1234.50" />, <SignedAmount key="b" value="60.00" />],
    ["02/11/2026", <Money key="c" value="0.00" />, <SignedAmount key="d" value="-20.00" />],
  ],
};

const clean = (text: string | null | undefined) => text?.replaceAll(" ", " ");

describe("ChartCard", () => {
  it("swaps the plot for a table with exactly the formatted values", async () => {
    render(
      <ChartCard title="Series" table={table} state="ready">
        <div>plot</div>
      </ChartCard>,
    );

    expect(screen.getByText("plot")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "View as table" }));

    const rows = within(screen.getByRole("table")).getAllByRole("row");
    const first = within(rows[1] as HTMLElement).getAllByRole("cell");
    const second = within(rows[2] as HTMLElement).getAllByRole("cell");

    expect(screen.queryByText("plot")).not.toBeInTheDocument();
    expect(first.map((cell) => clean(cell.textContent))).toEqual(["01/11/2026", "R$ 1.234,50", "+R$ 60,00"]);
    expect(second.map((cell) => clean(cell.textContent))).toEqual(["02/11/2026", "R$ 0,00", "−R$ 20,00"]);

    await userEvent.click(screen.getByRole("button", { name: "View as chart" }));

    expect(screen.getByText("plot")).toBeInTheDocument();
  });

  it("shows a legend only for two or more series", () => {
    const { rerender } = render(
      <ChartCard title="One" legend={[{ label: "Only", color: "red" }]} table={table} state="ready">
        <div />
      </ChartCard>,
    );

    expect(screen.queryByText("Only")).not.toBeInTheDocument();

    rerender(
      <ChartCard
        title="Two"
        legend={[
          { label: "Purchases", color: "blue" },
          { label: "Sales", color: "orange" },
        ]}
        table={table}
        state="ready"
      >
        <div />
      </ChartCard>,
    );

    expect(screen.getByText("Purchases")).toBeInTheDocument();
    expect(screen.getByText("Sales")).toBeInTheDocument();
  });

  it("shows the empty text and disables the table toggle", () => {
    render(
      <ChartCard title="Empty" table={table} state="empty" emptyText="Nothing here">
        <div>plot</div>
      </ChartCard>,
    );

    expect(screen.getByText("Nothing here")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "View as table" })).toBeDisabled();
  });

  it("does not render the plot while loading", () => {
    render(
      <ChartCard title="Loading" table={table} state="loading">
        <div>plot</div>
      </ChartCard>,
    );

    expect(screen.queryByText("plot")).not.toBeInTheDocument();
  });
});

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ChartCard } from "../components/chart-card";

describe("ChartCard", () => {
  it("does not offer a table view of the plot", () => {
    render(
      <ChartCard title="Series" emptyText="Empty" state="ready">
        <div>plot</div>
      </ChartCard>,
    );

    expect(screen.getByText("plot")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /View as table/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("shows a legend only for two or more series", () => {
    const { rerender } = render(
      <ChartCard title="One" emptyText="Empty" legend={[{ label: "Only", color: "red" }]} state="ready">
        <div />
      </ChartCard>,
    );

    expect(screen.queryByText("Only")).not.toBeInTheDocument();

    rerender(
      <ChartCard
        title="Two"
        emptyText="Empty"
        legend={[
          { label: "Purchases", color: "blue" },
          { label: "Sales", color: "orange" },
        ]}
        state="ready"
      >
        <div />
      </ChartCard>,
    );

    expect(screen.getByText("Purchases")).toBeInTheDocument();
    expect(screen.getByText("Sales")).toBeInTheDocument();
  });

  it("shows the empty text", () => {
    render(
      <ChartCard title="Empty" state="empty" emptyText="Nothing here">
        <div>plot</div>
      </ChartCard>,
    );

    expect(screen.getByText("Nothing here")).toBeInTheDocument();
    expect(screen.queryByText("plot")).not.toBeInTheDocument();
  });

  it("does not render the plot while loading", () => {
    render(
      <ChartCard title="Loading" emptyText="Empty" state="loading">
        <div>plot</div>
      </ChartCard>,
    );

    expect(screen.queryByText("plot")).not.toBeInTheDocument();
  });
});

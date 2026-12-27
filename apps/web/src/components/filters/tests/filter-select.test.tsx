import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { FilterSelect } from "@/components/filters/filter-select";

describe("FilterSelect", () => {
  it("names the option list after the filter", async () => {
    render(
      <FilterSelect
        label="Customer"
        allLabel="All customers"
        searchPlaceholder="Search customer"
        clearLabel="Clear customer"
        values={[]}
        options={[{ id: "c1", name: "John" }]}
        onChange={vi.fn()}
      />,
    );

    await userEvent.click(screen.getByRole("combobox", { name: "Customer" }));

    expect(screen.getByRole("listbox", { name: "Customer" })).toBeInTheDocument();
  });
});

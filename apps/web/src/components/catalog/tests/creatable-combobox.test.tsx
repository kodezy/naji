import { NAME_MAX_LENGTH } from "@naji/schemas";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { CreatableCombobox } from "@/components/catalog/creatable-combobox";

function renderCombobox(value: string) {
  render(
    <CreatableCombobox
      label="Customer"
      placeholder="Optional"
      searchPlaceholder="Search customer"
      createLabel={(name) => `Create ${name}`}
      newLabel={(name) => `New ${name}`}
      emptyText="No results"
      value={value}
      pendingName=""
      options={[{ id: "c1", name: "John" }]}
      allowCreate={false}
      emptyOption="No customer"
      onSelect={vi.fn()}
      onCreate={vi.fn()}
    />,
  );
}

describe("CreatableCombobox empty option", () => {
  it("lines up with the other options and shows the check while nothing is selected", async () => {
    renderCombobox("");
    await userEvent.click(screen.getByRole("combobox", { name: "Customer" }));

    const none = screen.getByRole("option", { name: "No customer" });
    const john = screen.getByRole("option", { name: "John" });

    expect(none.querySelector("svg")).toHaveClass("opacity-100");
    expect(john.querySelector("svg")).toHaveClass("opacity-0");
  });

  it("hides the check on the empty option once a customer is selected", async () => {
    renderCombobox("c1");
    await userEvent.click(screen.getByRole("combobox", { name: "Customer" }));

    expect(screen.getByRole("option", { name: "No customer" }).querySelector("svg")).toHaveClass("opacity-0");
    expect(screen.getByRole("option", { name: "John" }).querySelector("svg")).toHaveClass("opacity-100");
  });
});

describe("CreatableCombobox list", () => {
  it("is named after the field", async () => {
    renderCombobox("");
    await userEvent.click(screen.getByRole("combobox", { name: "Customer" }));

    expect(screen.getByRole("listbox", { name: "Customer" })).toBeInTheDocument();
  });
});

describe("CreatableCombobox search", () => {
  it("stops at the longest name the API accepts", async () => {
    renderCombobox("");
    await userEvent.click(screen.getByRole("combobox", { name: "Customer" }));

    const search = screen.getByPlaceholderText("Search customer");

    await userEvent.click(search);
    await userEvent.paste("x".repeat(NAME_MAX_LENGTH + 1));

    expect(search).toHaveValue("x".repeat(NAME_MAX_LENGTH));
  });
});

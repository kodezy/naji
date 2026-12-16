import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderWithLocale } from "../../../../test/render";
import { RowActions } from "@/components/ui/row-actions";
import { SelectionBar } from "@/components/ui/selection-bar";
import { TooltipProvider } from "@/components/ui/tooltip";

describe("SelectionBar", () => {
  it("pluralizes the count and the delete label in English", () => {
    renderWithLocale(<SelectionBar count={2} kind="customer" onDelete={vi.fn()} onClear={vi.fn()} />);

    expect(screen.getByRole("toolbar", { name: "Selected customers" })).toBeInTheDocument();
    expect(screen.getByText("2 selected")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete customers" })).toBeInTheDocument();
  });

  it("uses the singular for one item", () => {
    renderWithLocale(<SelectionBar count={1} kind="transaction" onDelete={vi.fn()} onClear={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Delete transaction" })).toBeInTheDocument();
  });

  it("reads in Portuguese", async () => {
    const onClear = vi.fn();

    renderWithLocale(<SelectionBar count={3} kind="transaction" onDelete={vi.fn()} onClear={onClear} />, "pt-BR");

    expect(screen.getByRole("toolbar", { name: "Transações selecionadas" })).toBeInTheDocument();
    expect(screen.getByText("3 selecionados")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Excluir transações" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Limpar seleção" }));

    expect(onClear).toHaveBeenCalledOnce();
  });
});

describe("RowActions", () => {
  it("labels the buttons with the row name in Portuguese", () => {
    renderWithLocale(
      <TooltipProvider>
        <RowActions name="Ana" onEdit={vi.fn()} onDelete={vi.fn()} />
      </TooltipProvider>,
      "pt-BR",
    );

    expect(screen.getByRole("button", { name: "Editar Ana" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Excluir Ana" })).toBeInTheDocument();
  });
});

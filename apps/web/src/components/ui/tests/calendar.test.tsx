import { render, screen } from "@testing-library/react";
import { act } from "react";
import { describe, expect, it } from "vitest";

import { Calendar } from "@/components/ui/calendar";
import { setLocale } from "@/shared/i18n/store";

function weekdayLabels() {
  return [...document.querySelectorAll(".rdp-weekday")].map((header) => header.getAttribute("aria-label"));
}

describe("Calendar", () => {
  it("starts the week on Sunday in the United States with English month names", () => {
    render(<Calendar mode="single" defaultMonth={new Date(2026, 11, 9)} />);

    expect(weekdayLabels()[0]).toBe("Sunday");
    expect(screen.getByText("December 2026")).toBeInTheDocument();
  });

  it("starts the week on Monday in Brazil with Portuguese month names", () => {
    act(() => {
      setLocale("pt-BR");
    });
    render(<Calendar mode="single" defaultMonth={new Date(2026, 11, 9)} />);

    expect(weekdayLabels()[0]).toBe("segunda-feira");
    expect(screen.getByText("dezembro 2026")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ir para o próximo mês" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ir para o mês anterior" })).toBeInTheDocument();
  });
});

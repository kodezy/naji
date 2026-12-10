import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Percent } from "./percent";

describe("Percent", () => {
  it("shows an em dash when the value is missing", () => {
    render(<Percent value={null} />);

    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("shows a loss with a minus sign", () => {
    render(<Percent value="-10.00" />);

    expect(screen.getByText("−10,00%")).toBeInTheDocument();
  });
});

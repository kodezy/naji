import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DateRangePicker } from "./date-range-picker";

describe("DateRangePicker", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 4));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("applies a preset and closes", async () => {
    const onChange = vi.fn();

    render(<DateRangePicker onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Period" }));
    await userEvent.click(screen.getByRole("button", { name: "Last month" }));

    expect(onChange).toHaveBeenCalledWith({ from: "2026-11-01", to: "2026-11-30" });
    expect(screen.queryByRole("button", { name: "Last month" })).not.toBeInTheDocument();
  });

  it("waits for the second click before applying a custom range", async () => {
    const onChange = vi.fn();

    render(<DateRangePicker from="2026-03-01" to="2026-03-31" onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Period" }));
    await userEvent.click(screen.getByRole("button", { name: /March 10th, 2026/ }));

    expect(onChange).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: /March 4th, 2026/ }));

    expect(onChange).toHaveBeenCalledOnce();
    expect(onChange).toHaveBeenCalledWith({ from: "2026-03-04", to: "2026-03-10" });
  });

  it("offers all time only when clearable", async () => {
    const onChange = vi.fn();

    render(<DateRangePicker from="2026-11-01" to="2026-11-30" clearable onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Period" }));
    await userEvent.click(screen.getByRole("button", { name: "All time" }));

    expect(onChange).toHaveBeenCalledWith({});
  });

  it("labels a custom range with its dates", () => {
    render(<DateRangePicker from="2026-03-04" to="2026-03-10" onChange={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Period" })).toHaveTextContent("4 Mar 2026 – 10 Mar 2026");
  });
});

import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { DateTimePicker } from "@/components/ui/date-time-picker";

function Harness({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial);

  return (
    <>
      <DateTimePicker id="when" value={value} onChange={setValue} />
      <output aria-label="value">{value}</output>
    </>
  );
}

describe("DateTimePicker", () => {
  it("shows the date and the time in one trigger", () => {
    render(<Harness initial="2026-12-04T14:30" />);

    expect(screen.getByRole("button")).toHaveTextContent("12/04/2026 2:30 PM");
  });

  it("asks for a date and time when empty", () => {
    render(<Harness initial="" />);

    expect(screen.getByRole("button")).toHaveTextContent("Choose date and time");
  });

  it("keeps the time when another day is picked and stays open for the time", async () => {
    render(<Harness initial="2026-12-04T14:30" />);

    await userEvent.click(screen.getByRole("button"));
    await userEvent.click(screen.getByRole("button", { name: /December 10th, 2026/ }));

    expect(screen.getByLabelText("value")).toHaveTextContent("2026-12-10T14:30");
    expect(screen.getByLabelText("Time")).toBeInTheDocument();
  });

  it("changes only the time from inside the popover", async () => {
    render(<Harness initial="2026-12-04T14:30" />);

    await userEvent.click(screen.getByRole("button"));
    fireEvent.change(screen.getByLabelText("Time"), { target: { value: "09:05" } });

    expect(screen.getByLabelText("value")).toHaveTextContent("2026-12-04T09:05");
    expect(screen.getByRole("button", { name: /12\/04\/2026 9:05 AM/ })).toBeInTheDocument();
  });

  it("closes with Escape and returns focus to the trigger", async () => {
    render(<Harness initial="2026-12-04T14:30" />);

    const trigger = screen.getByRole("button");

    await userEvent.click(trigger);
    await userEvent.keyboard("{Escape}");

    expect(screen.queryByLabelText("Time")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});

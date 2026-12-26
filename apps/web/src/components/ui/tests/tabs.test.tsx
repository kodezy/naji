import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

function ExampleTabs() {
  return (
    <Tabs defaultValue="assets">
      <TabsList>
        <TabsTrigger value="assets">Assets</TabsTrigger>
        <TabsTrigger value="services">Services</TabsTrigger>
      </TabsList>
      <TabsContent value="assets">Asset list</TabsContent>
      <TabsContent value="services">Service list</TabsContent>
    </Tabs>
  );
}

describe("Tabs", () => {
  it("focuses a clicked tab without the focus ring and activates it", async () => {
    const user = userEvent.setup();
    render(<ExampleTabs />);
    const services = screen.getByRole("tab", { name: "Services" });
    const focus = vi.spyOn(services, "focus");

    await user.click(services);

    expect(focus).toHaveBeenCalledWith({ focusVisible: false });
    expect(services).toHaveFocus();
    expect(services).toHaveAttribute("aria-selected", "true");
  });

  it("moves between tabs with the arrow keys", async () => {
    const user = userEvent.setup();
    render(<ExampleTabs />);
    await user.click(screen.getByRole("tab", { name: "Assets" }));

    await user.keyboard("{ArrowRight}");

    expect(screen.getByRole("tab", { name: "Services" })).toHaveFocus();
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Service list");
  });
});

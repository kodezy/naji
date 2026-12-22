import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Sidebar, SidebarProvider, SidebarRail, SidebarTrigger } from "../sidebar";
import { SIDEBAR_WIDTH_STORAGE_KEY } from "../sidebar-width";
import { useIsMobile } from "@/hooks/use-mobile";

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: vi.fn(() => false),
}));

function Harness() {
  return (
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarRail />
      </Sidebar>
      <SidebarTrigger />
    </SidebarProvider>
  );
}

function wrapperWidth() {
  const wrapper = document.querySelector("[data-slot='sidebar-wrapper']");

  if (!(wrapper instanceof HTMLElement)) {
    throw new Error("missing sidebar wrapper");
  }

  return wrapper.style.getPropertyValue("--sidebar-width");
}

function sidebarState() {
  return document.querySelector("[data-slot='sidebar']")?.getAttribute("data-state");
}

function rail() {
  const node = document.querySelector("[data-slot='sidebar-rail']");

  if (!(node instanceof HTMLElement)) {
    throw new Error("missing sidebar rail");
  }

  return node;
}

function pointer(node: HTMLElement, type: "pointerdown" | "pointermove" | "pointerup", clientX: number) {
  fireEvent(
    node,
    new PointerEvent(type, {
      bubbles: true,
      pointerId: 1,
      clientX,
      button: 0,
      buttons: type === "pointerup" ? 0 : 1,
    }),
  );
}

describe("SidebarRail", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(useIsMobile).mockReturnValue(false);
  });

  it("restores a stored expanded width", () => {
    localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, "280");
    render(<Harness />);

    expect(wrapperWidth()).toBe("280px");
  });

  it("stays collapsed on the next visit", async () => {
    const { unmount } = render(<Harness />);

    pointer(rail(), "pointerdown", 240);
    pointer(rail(), "pointerup", 240);
    unmount();
    render(<Harness />);

    expect(sidebarState()).toBe("collapsed");
  });

  it("toggles on a click without a drag", () => {
    render(<Harness />);

    pointer(rail(), "pointerdown", 240);
    pointer(rail(), "pointerup", 241);

    expect(sidebarState()).toBe("collapsed");
    expect(localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY)).toBeNull();
  });

  it("sets expanded width while dragging the rail", () => {
    render(<Harness />);

    pointer(rail(), "pointerdown", 240);
    pointer(rail(), "pointermove", 280);

    expect(wrapperWidth()).toBe("280px");
    expect(document.querySelector("[data-slot='sidebar-wrapper']")?.getAttribute("data-resizing")).toBe("true");

    pointer(rail(), "pointerup", 280);

    expect(wrapperWidth()).toBe("280px");
    expect(sidebarState()).toBe("expanded");
    expect(localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY)).toBe("280");
  });

  it("collapses when dragged past the minimum", () => {
    render(<Harness />);

    pointer(rail(), "pointerdown", 240);
    pointer(rail(), "pointermove", 40);
    pointer(rail(), "pointerup", 40);

    expect(sidebarState()).toBe("collapsed");
    expect(localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY)).toBe("240");
  });

  it("does not resize when the layout is mobile", async () => {
    vi.mocked(useIsMobile).mockReturnValue(true);
    const user = userEvent.setup();

    render(<Harness />);

    await user.click(screen.getByRole("button", { name: "Toggle navigation" }));

    pointer(rail(), "pointerdown", 240);
    pointer(rail(), "pointermove", 280);
    pointer(rail(), "pointerup", 280);

    expect(wrapperWidth()).toBe("240px");
    expect(localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY)).toBeNull();
  });
});

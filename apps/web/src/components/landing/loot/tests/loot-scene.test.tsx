import { act, render, screen } from "@testing-library/react";
import { type ReactNode, useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import LootScene from "@/components/landing/loot/loot-scene";

type FrameCallback = (state: unknown, elapsed: number) => void;

const { frameCallbacks } = vi.hoisted(() => ({ frameCallbacks: new Set<FrameCallback>() }));

vi.mock("@react-three/fiber", () => ({
  Canvas: ({ frameloop, children }: { frameloop: string; children: ReactNode }) => (
    <div data-testid="canvas" data-frameloop={frameloop}>
      {children}
    </div>
  ),
  useFrame: (callback: FrameCallback) => {
    useEffect(() => {
      frameCallbacks.add(callback);

      return () => {
        frameCallbacks.delete(callback);
      };
    });
  },
  useThree: (select: (state: unknown) => unknown) => select({ size: { width: 1200, height: 600 } }),
}));

vi.mock("@/components/landing/loot/studio-light", () => ({ StudioLight: () => null }));
vi.mock("@/components/landing/loot/loot-item", () => ({ LootItem: () => null }));

let showOnScreen: (isIntersecting: boolean) => void;

function drawFrames(count: number, elapsed: number) {
  act(() => {
    for (let frame = 0; frame < count; frame += 1) {
      for (const callback of [...frameCallbacks]) {
        callback({}, elapsed);
      }
    }
  });
}

function expectFrameloop(frameloop: "always" | "demand") {
  for (const canvas of screen.getAllByTestId("canvas")) {
    expect(canvas).toHaveAttribute("data-frameloop", frameloop);
  }
}

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private readonly notify: () => void) {}
      observe = () => this.notify();
      disconnect = () => undefined;
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(private readonly notify: (entries: unknown[]) => void) {}
      observe = (target: Element) => {
        showOnScreen = (isIntersecting) => act(() => this.notify([{ target, isIntersecting }]));
      };
      unobserve = () => undefined;
      disconnect = () => undefined;
    },
  );

  render(<LootScene content={{ current: document.createElement("div") }} />);
  showOnScreen(true);
});

afterEach(() => {
  vi.unstubAllGlobals();
  frameCallbacks.clear();
});

describe("LootScene", () => {
  it("keeps moving through a short stutter", () => {
    drawFrames(20, 0.06);
    drawFrames(1, 0.016);
    drawFrames(20, 0.06);

    expectFrameloop("always");
  });

  it("stands still on a device that stays slow", () => {
    drawFrames(60, 0.06);

    expectFrameloop("demand");
  });

  it("moves again when it comes back on screen after standing still", () => {
    drawFrames(60, 0.06);

    showOnScreen(false);
    expectFrameloop("demand");

    showOnScreen(true);
    expectFrameloop("always");
  });
});

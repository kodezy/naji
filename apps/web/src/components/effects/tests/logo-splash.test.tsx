import { act, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LogoSplash } from "@/components/effects/logo-splash";
import {
  LOGO_SPLASH_STORAGE_KEY,
  markLogoSplashSeen,
  resetLogoSplashPlay,
} from "@/components/effects/logo-splash-session";

function mockMedia(matching: (query: string) => boolean) {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query) => ({ matches: matching(query), media: query }) as MediaQueryList,
  );
}

describe("LogoSplash", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.history.replaceState(null, "", "/login");
    sessionStorage.clear();
    resetLogoSplashPlay();
  });

  afterEach(() => {
    window.history.replaceState(null, "", "/");
    document.getElementById("root")?.remove();
    sessionStorage.clear();
    resetLogoSplashPlay();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("renders nothing when the visit was already marked", () => {
    markLogoSplashSeen();

    render(<LogoSplash />);

    expect(screen.queryByTestId("logo-splash")).not.toBeInTheDocument();
  });

  it("leaves the landing page to its own entrance and keeps the visit unmarked", () => {
    window.history.replaceState(null, "", "/");

    render(<LogoSplash />);

    expect(screen.queryByTestId("logo-splash")).not.toBeInTheDocument();
    expect(sessionStorage.getItem(LOGO_SPLASH_STORAGE_KEY)).toBeNull();
  });

  it("renders a presentational overlay on a fresh visit", () => {
    mockMedia(() => false);

    render(<LogoSplash />);

    const overlay = screen.getByTestId("logo-splash");
    const mark = overlay.querySelector("svg");

    expect(overlay).toHaveAttribute("aria-hidden", "true");
    expect(overlay.querySelector(".bg-background")).toBeTruthy();
    expect(mark).toBeTruthy();
    expect(screen.getByTestId("logo-splash-mark").className).toContain("text-foreground");
    expect(mark?.querySelector("g")).toBeNull();
  });

  it("marks the visit under StrictMode without replaying after storage is set", () => {
    mockMedia(() => false);

    render(
      <StrictMode>
        <LogoSplash />
      </StrictMode>,
    );

    expect(screen.getByTestId("logo-splash")).toBeInTheDocument();
    expect(sessionStorage.getItem(LOGO_SPLASH_STORAGE_KEY)).toBe("1");
  });

  it("unmounts after 1000ms", () => {
    mockMedia(() => false);

    render(<LogoSplash />);

    expect(screen.getByTestId("logo-splash")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(screen.queryByTestId("logo-splash")).not.toBeInTheDocument();
  });

  it("reduced motion exits after 400ms", () => {
    mockMedia((query) => query.includes("prefers-reduced-motion"));

    render(<LogoSplash />);

    act(() => {
      vi.advanceTimersByTime(200);
    });

    expect(screen.getByTestId("logo-splash")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(200);
    });

    expect(screen.queryByTestId("logo-splash")).not.toBeInTheDocument();
  });

  it("flies to the logo target and unmounts", () => {
    mockMedia(() => false);

    const target = document.createElement("img");
    target.setAttribute("data-logo-target", "");
    document.body.append(target);

    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const size = this.hasAttribute("data-logo-target") ? 28 : 192;

      return { left: 0, top: 0, width: size, height: size } as DOMRect;
    });

    render(<LogoSplash />);

    expect(screen.getByTestId("logo-splash-mark").className).toContain("text-foreground");

    act(() => {
      vi.advanceTimersByTime(500);
    });

    expect(screen.getByTestId("logo-splash-mark").className).toContain("text-primary");

    act(() => {
      vi.advanceTimersByTime(500);
    });

    expect(screen.queryByTestId("logo-splash")).not.toBeInTheDocument();

    target.remove();
  });

  it("never blocks the app underneath", () => {
    mockMedia(() => false);

    const root = document.createElement("div");
    root.id = "root";
    const control = document.createElement("button");
    control.textContent = "Continue";
    root.append(control);
    document.body.append(root);
    control.focus();

    render(<LogoSplash />);

    expect(screen.getByTestId("logo-splash").className).toContain("pointer-events-none");
    expect(root).not.toHaveAttribute("inert");
    expect(fireEvent.keyDown(control, { key: "Enter" })).toBe(true);
    expect(document.activeElement).toBe(control);

    root.remove();
  });
});

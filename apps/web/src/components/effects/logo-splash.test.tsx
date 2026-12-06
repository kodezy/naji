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
    sessionStorage.clear();
    resetLogoSplashPlay();
  });

  afterEach(() => {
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

  it("renders a presentational overlay on a fresh visit", () => {
    mockMedia(() => false);

    render(<LogoSplash />);

    const overlay = screen.getByTestId("logo-splash");
    const mark = overlay.querySelector("svg");

    expect(overlay).toHaveAttribute("aria-hidden", "true");
    expect(overlay.className).toContain("bg-background");
    expect(mark).toBeTruthy();
    expect(mark?.classList.contains("text-primary")).toBe(true);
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

  it("blocks pointer and keyboard while visible", () => {
    mockMedia(() => false);

    const root = document.createElement("div");
    root.id = "root";
    const control = document.createElement("button");
    control.textContent = "Continue";
    root.append(control);
    document.body.append(root);

    render(<LogoSplash />);

    expect(root).toHaveAttribute("inert");
    expect(fireEvent.keyDown(control, { key: "Tab" })).toBe(false);
    expect(fireEvent.keyDown(control, { key: "Enter" })).toBe(false);

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(root).not.toHaveAttribute("inert");
    expect(document.activeElement).toBe(control);

    root.remove();
  });

  it("restores focus to the first control in #root after the overlay unmounts", () => {
    mockMedia(() => false);

    const root = document.createElement("div");
    root.id = "root";
    const email = document.createElement("input");
    email.type = "email";
    email.autofocus = true;
    root.append(email);
    document.body.append(root);
    email.focus();

    render(<LogoSplash />);

    expect(root).toHaveAttribute("inert");

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(screen.queryByTestId("logo-splash")).not.toBeInTheDocument();
    expect(root).not.toHaveAttribute("inert");
    expect(document.activeElement).toBe(email);
  });
});

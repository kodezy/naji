import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HeroTour } from "@/features/landing/components/hero-tour";
import { setLocale } from "@/shared/i18n/store";
import { setTheme } from "@/shared/theme/store";

const { useReducedMotion, useIsMobile } = vi.hoisted(() => ({
  useReducedMotion: vi.fn(() => false),
  useIsMobile: vi.fn(() => false),
}));

vi.mock("motion/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("motion/react")>()),
  useReducedMotion,
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile }));

let intersect: (isIntersecting: boolean) => void;

const video = () => screen.queryByLabelText(/^(Naji tour|Tour pelo Naji)/);

function renderTour() {
  render(<HeroTour />);
  fireEvent.load(screen.getByRole("img"));
}

beforeEach(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe: (target: Element) => void;
      unobserve = vi.fn();
      disconnect = vi.fn();

      constructor(notify: IntersectionObserverCallback) {
        this.observe = (target) => {
          intersect = (isIntersecting) =>
            act(() =>
              notify(
                [{ target, isIntersecting } as IntersectionObserverEntry],
                this as unknown as IntersectionObserver,
              ),
            );
        };
      }
    },
  );
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(async function (this: HTMLMediaElement) {
    fireEvent.play(this);
  });
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(function (this: HTMLMediaElement) {
    fireEvent.pause(this);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useReducedMotion.mockReturnValue(false);
  useIsMobile.mockReturnValue(false);
});

describe("HeroTour", () => {
  it("requests the video only after its first image has loaded", () => {
    render(<HeroTour />);

    expect(video()).not.toBeInTheDocument();

    fireEvent.load(screen.getByRole("img"));

    expect(video()).toBeInTheDocument();
  });

  it("follows the chosen language and theme", () => {
    renderTour();

    act(() => setTheme("light"));
    expect(video()).toHaveAttribute("src", "/landing/tour-en-US-light.mp4");

    act(() => {
      setLocale("pt-BR");
      setTheme("dark");
    });
    expect(video()).toHaveAttribute("src", "/landing/tour-pt-BR-dark.mp4");
  });

  it("plays only while it is on screen", () => {
    renderTour();

    intersect(true);
    expect(screen.getByRole("button", { name: "Pause tour" })).toBeInTheDocument();

    intersect(false);
    expect(screen.getByRole("button", { name: "Play tour" })).toBeInTheDocument();
  });

  it("stays paused by the visitor after leaving and returning to the screen", async () => {
    renderTour();
    intersect(true);

    await userEvent.click(screen.getByRole("button", { name: "Pause tour" }));
    intersect(false);
    intersect(true);

    expect(screen.getByRole("button", { name: "Play tour" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Play tour" }));

    expect(screen.getByRole("button", { name: "Pause tour" })).toBeInTheDocument();
  });

  it("can be started by hand when the browser blocks autoplay", async () => {
    vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValueOnce(new DOMException("blocked", "NotAllowedError"));
    renderTour();
    intersect(true);

    await userEvent.click(screen.getByRole("button", { name: "Play tour" }));

    expect(screen.getByRole("button", { name: "Pause tour" })).toBeInTheDocument();
  });

  it("plays the phone version on a phone", () => {
    useIsMobile.mockReturnValue(true);
    renderTour();

    act(() => setTheme("dark"));

    expect(video()).toHaveAttribute("src", "/landing/tour-mobile-en-US-dark.mp4");
  });

  it("shows only the still image with reduced motion", () => {
    useReducedMotion.mockReturnValue(true);
    renderTour();

    expect(screen.getByRole("img")).toBeInTheDocument();
    expect(video()).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

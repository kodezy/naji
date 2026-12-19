import { renderHook } from "@testing-library/react";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function stubSystem(dark: boolean) {
  let listener: (() => void) | undefined;
  const query = {
    matches: dark,
    addEventListener: (_type: string, next: () => void) => {
      listener = next;
    },
  };

  vi.stubGlobal("matchMedia", () => query);

  return (nextDark: boolean) => {
    query.matches = nextDark;
    listener?.();
  };
}

async function loadStore() {
  vi.resetModules();

  return import("../store");
}

describe("theme store", () => {
  beforeEach(() => {
    document.head.insertAdjacentHTML("beforeend", '<meta name="theme-color" content="#000000" />');
  });

  afterEach(() => {
    document.documentElement.classList.remove("dark");
    document.querySelector('meta[name="theme-color"]')?.remove();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("applies the saved theme on load", async () => {
    stubSystem(false);
    localStorage.setItem("naji.theme", "dark");
    await loadStore();

    expect(document.documentElement).toHaveClass("dark");
  });

  it("follows the system until a theme is chosen", async () => {
    const changeSystem = stubSystem(true);
    const { setTheme, useResolvedTheme, useTheme } = await loadStore();

    const { result } = renderHook(() => ({ theme: useTheme(), resolved: useResolvedTheme() }));

    expect(result.current).toEqual({ theme: "system", resolved: "dark" });
    expect(document.documentElement).toHaveClass("dark");

    act(() => {
      changeSystem(false);
    });

    expect(result.current).toEqual({ theme: "system", resolved: "light" });
    expect(document.documentElement).not.toHaveClass("dark");

    act(() => {
      setTheme("dark");
    });
    act(() => {
      changeSystem(false);
    });

    expect(result.current).toEqual({ theme: "dark", resolved: "dark" });
    expect(document.documentElement).toHaveClass("dark");
  });

  it("saves the choice", async () => {
    stubSystem(true);
    const { setTheme } = await loadStore();

    act(() => {
      setTheme("light");
    });

    expect(localStorage.getItem("naji.theme")).toBe("light");
    expect(document.documentElement).not.toHaveClass("dark");
  });

  it("matches the browser theme color to the page background", async () => {
    stubSystem(false);
    document.documentElement.style.setProperty("--background", "#fafafa");
    const { setTheme } = await loadStore();

    act(() => {
      setTheme("light");
    });

    expect(document.querySelector('meta[name="theme-color"]')).toHaveAttribute("content", "#fafafa");

    document.documentElement.style.removeProperty("--background");
  });

  it("switches inside a view transition tagged as a theme switch", async () => {
    stubSystem(false);
    const { setTheme } = await loadStore();
    const startViewTransition = vi.fn((update: () => void) => {
      update();

      return { finished: Promise.resolve() };
    });

    Object.defineProperty(document, "startViewTransition", { configurable: true, value: startViewTransition });

    act(() => {
      setTheme("dark");
    });

    expect(startViewTransition).toHaveBeenCalledTimes(1);
    expect(document.documentElement).toHaveClass("dark");

    Reflect.deleteProperty(document, "startViewTransition");
  });
});

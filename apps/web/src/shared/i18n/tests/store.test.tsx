import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { setLocale, useLocale } from "../store";

function Probe() {
  const locale = useLocale();

  return (
    <div>
      <p>{locale}</p>
      <input aria-label="note" defaultValue="kept" />
    </div>
  );
}

function viewTransitionMock() {
  return vi.fn((update: () => void) => {
    update();

    return {
      finished: Promise.resolve(),
      ready: Promise.resolve(),
      updateCallbackDone: Promise.resolve(),
      skipTransition: () => undefined,
    };
  });
}

describe("setLocale motion", () => {
  afterEach(() => {
    Reflect.deleteProperty(document, "startViewTransition");
    vi.unstubAllGlobals();
    act(() => {
      setLocale("en-US");
    });
  });

  it("starts one view transition per switch and changes the language", () => {
    const startViewTransition = viewTransitionMock();

    Object.defineProperty(document, "startViewTransition", {
      configurable: true,
      value: startViewTransition,
      writable: true,
    });

    render(<Probe />);
    act(() => {
      setLocale("pt-BR");
    });

    expect(startViewTransition).toHaveBeenCalledTimes(1);
    expect(screen.getByText("pt-BR")).toBeInTheDocument();
  });

  it("applies the language with no transition when the API is absent", () => {
    Object.defineProperty(document, "startViewTransition", { configurable: true, value: undefined, writable: true });

    render(<Probe />);
    act(() => {
      setLocale("pt-BR");
    });

    expect(screen.getByText("pt-BR")).toBeInTheDocument();
  });

  it("applies the language with no transition under reduced motion", () => {
    const startViewTransition = viewTransitionMock();

    Object.defineProperty(document, "startViewTransition", {
      configurable: true,
      value: startViewTransition,
      writable: true,
    });
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("prefers-reduced-motion: reduce"),
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    }));

    render(<Probe />);
    act(() => {
      setLocale("pt-BR");
    });

    expect(startViewTransition).not.toHaveBeenCalled();
    expect(screen.getByText("pt-BR")).toBeInTheDocument();
  });

  it("keeps typed values and focus across a switch", async () => {
    render(<Probe />);
    const field = screen.getByRole("textbox", { name: "note" });

    await userEvent.clear(field);
    await userEvent.type(field, "draft");
    field.focus();
    act(() => {
      setLocale("pt-BR");
    });

    expect(screen.getByRole("textbox", { name: "note" })).toHaveValue("draft");
    expect(screen.getByRole("textbox", { name: "note" })).toHaveFocus();
    expect(screen.getByText("pt-BR")).toBeInTheDocument();
  });
});

import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { routeTree } from "@/app/routeTree.gen";
import { setLocale } from "@/shared/i18n/store";
import { setTheme } from "@/shared/theme/store";

vi.mock("@/shared/auth/client", () => ({
  authClient: { getSession: vi.fn(async () => ({ data: null, error: null })) },
}));

const { LootScene } = vi.hoisted(() => ({ LootScene: vi.fn() }));

vi.mock("@/components/landing/loot/loot-scene", () => ({ default: LootScene }));

async function renderLanding() {
  const router = createRouter({
    routeTree,
    scrollRestoration: true,
    context: { queryClient: new QueryClient() },
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });

  await router.load();
  render(<RouterProvider router={router} />);
  await screen.findByRole("heading", { level: 1 });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("LandingPage", () => {
  it("announces the title as one sentence while its words arrive", async () => {
    await renderLanding();

    expect(screen.getByRole("heading", { level: 1 })).toHaveAccessibleName(
      "Your virtual economy operation, all in one place.",
    );
  });

  it.each(["load", "error"] as const)("holds the hero screen until its image settles with %s", async (outcome) => {
    await renderLanding();
    const hero = screen.getByTestId("hero-tour");

    expect(Number(hero.style.opacity)).toBeLessThan(0.01);

    fireEvent[outcome](screen.getByRole("img", { name: /^Naji Performance screen/ }));

    await waitFor(() => expect(hero).toHaveStyle({ opacity: "1" }), { timeout: 3000 });
  });

  it("offers sign-up and sign-in to a visitor", async () => {
    await renderLanding();

    for (const link of screen.getAllByRole("link", { name: "Sign up" })) {
      expect(link).toHaveAttribute("href", "/signup");
    }

    for (const link of screen.getAllByRole("link", { name: "Log in" })) {
      expect(link).toHaveAttribute("href", "/login");
    }
  });

  it.each([
    ["Features", "features"],
    ["MCP", "mcp"],
    ["FAQ", "faq"],
  ])("links %s in the header and the footer to its section", async (name, section) => {
    await renderLanding();

    const links = screen.getAllByRole("link", { name });

    expect(links).toHaveLength(2);
    expect(document.getElementById(section)).toBeInTheDocument();

    for (const link of links) {
      expect(link).toHaveAttribute("href", `/#${section}`);
    }
  });

  it.each([
    ["Naji", "top"],
    ["FAQ", "faq"],
  ])("scrolls smoothly from %s to #%s on every click", async (name, target) => {
    await renderLanding();
    const scroll = vi.spyOn(Element.prototype, "scrollIntoView");
    const link = within(screen.getByRole("banner")).getByRole("link", { name });

    await userEvent.click(link);
    await waitFor(() => expect(scroll).toHaveBeenCalledTimes(1));

    fireEvent.scroll(document);
    await userEvent.click(link);

    await waitFor(() => expect(scroll).toHaveBeenCalledTimes(2));
    expect(scroll).toHaveBeenLastCalledWith({ behavior: "smooth" });
    expect(scroll.mock.contexts).toEqual(Array(2).fill(document.getElementById(target)));
  });

  it("shows the address to connect an AI app", async () => {
    await renderLanding();

    expect(screen.getByRole("textbox", { name: "Naji MCP address" })).toHaveValue("https://naji.live/api/mcp");
  });

  it("switches the product screen with the feature tabs", async () => {
    await renderLanding();

    await userEvent.click(screen.getByRole("tab", { name: "Services" }));

    expect(screen.getByRole("img", { name: /^Services screen/ })).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /^Inventory screen/ })).not.toBeInTheDocument();
  });

  it("opens one answer at a time", async () => {
    await renderLanding();

    await userEvent.click(screen.getByRole("button", { name: "Does Naji access my game account?" }));
    expect(screen.getByText(/^No. It does not connect/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Does profit account for marketplace fees?" }));
    expect(screen.getByText(/^Not automatically/)).toBeInTheDocument();
    expect(screen.queryByText(/^No. It does not connect/)).not.toBeInTheDocument();
  });

  it("shows the profit of the average cost example", async () => {
    await renderLanding();

    expect(screen.getByRole("cell", { name: "+$60.00" })).toBeInTheDocument();
  });

  it("stays open when the 3D scene cannot start", async () => {
    vi.stubGlobal("WebGL2RenderingContext", class {});
    const reported = vi.spyOn(console, "error").mockImplementation(() => undefined);
    LootScene.mockImplementation(() => {
      throw new Error("Error creating WebGL context.");
    });

    await renderLanding();
    await waitFor(() => expect(reported).toHaveBeenCalled(), { timeout: 4000 });

    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.queryByText("Something went wrong!")).not.toBeInTheDocument();
  });

  it("shows screenshots in the chosen language and theme", async () => {
    await renderLanding();
    const screenshot = () => screen.getByRole("img", { name: /inventory|estoque/i });

    act(() => setTheme("light"));
    expect(screenshot()).toHaveAttribute("src", "/landing/inventory-en-US-light.webp");

    act(() => {
      setLocale("pt-BR");
      setTheme("dark");
    });
    expect(screenshot()).toHaveAttribute("src", "/landing/inventory-pt-BR-dark.webp");
  });
});

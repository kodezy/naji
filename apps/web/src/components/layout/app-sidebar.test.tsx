import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { AppSidebar } from "@/components/layout/app-sidebar";
import { SidebarProvider } from "@/components/ui/sidebar";
import { authClient } from "@/shared/auth/client";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode; [key: string]: unknown }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
  useNavigate: () => vi.fn(),
}));

vi.mock("@/shared/auth/client", () => ({
  authClient: {
    useSession: vi.fn(),
    signOut: vi.fn(),
    changePassword: vi.fn(),
    updateUser: vi.fn(),
  },
}));

function renderSidebar() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SidebarProvider>
        <AppSidebar />
      </SidebarProvider>
    </QueryClientProvider>,
  );
}

describe("AppSidebar", () => {
  it("shows initials and opens the account dialog", async () => {
    vi.mocked(authClient.useSession).mockReturnValue({
      data: {
        user: { name: "Jonathan Viebrantz", email: "jonathan@mail.com", image: null },
      },
    } as never);

    renderSidebar();

    expect(screen.getByText("JV")).toBeInTheDocument();
    expect(screen.getByText("Jonathan Viebrantz")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Jonathan Viebrantz/ }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Account" }));

    expect(await screen.findByRole("dialog", { name: "Account" })).toBeInTheDocument();
  });

  it("links the brand to the dashboard", () => {
    vi.mocked(authClient.useSession).mockReturnValue({
      data: {
        user: { name: "Jonathan Viebrantz", email: "jonathan@mail.com", image: null },
      },
    } as never);

    renderSidebar();

    expect(screen.getByRole("link", { name: "Naji" })).toHaveAttribute("href", "/dashboard");
  });
});

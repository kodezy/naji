import { MAX_ATTACHMENT_BYTES } from "@naji/schemas";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AttachmentUsage } from "@/features/account/components/attachment-usage";
import { apiFetch } from "@/shared/api/client";

vi.mock("@/shared/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/client")>()),
  apiFetch: vi.fn(),
}));

const MIB = 1024 * 1024;
const LIMIT_BYTES = 250 * MIB;

const fetcher = vi.mocked(apiFetch);

function renderUsage() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AttachmentUsage />
    </QueryClientProvider>,
  );
}

describe("AttachmentUsage", () => {
  beforeEach(() => {
    fetcher.mockReset();
  });

  it("shows a placeholder and then how much of the limit is used", async () => {
    fetcher.mockResolvedValue({ usedBytes: 120 * MIB, limitBytes: LIMIT_BYTES });

    const { container } = renderUsage();

    expect(container.querySelector("[data-slot=attachment-usage-loading]")).toBeInTheDocument();
    expect(await screen.findByText("120 MB of 250 MB")).toBeInTheDocument();
    expect(fetcher).toHaveBeenCalledWith("/api/transactions/media-usage");
  });

  it.each([
    { free: MAX_ATTACHMENT_BYTES, warning: null },
    { free: MAX_ATTACHMENT_BYTES - 1, warning: "Little space left. Delete old attachments to free some." },
    { free: 0, warning: "No space for new files. Delete old attachments to free some." },
    { free: -1024 * MIB, warning: "No space for new files. Delete old attachments to free some." },
  ])("warns about the space with $free bytes left: $warning", async ({ free, warning }) => {
    fetcher.mockResolvedValue({ usedBytes: LIMIT_BYTES - free, limitBytes: LIMIT_BYTES });

    renderUsage();

    await screen.findByText(/of 250 MB$/);

    expect(screen.queryByText(/Delete old attachments/)?.textContent ?? null).toBe(warning);
  });

  it("says so when the usage cannot be loaded", async () => {
    fetcher.mockRejectedValue(new Error("offline"));

    renderUsage();

    expect(await screen.findByText("Could not load")).toBeInTheDocument();
  });
});

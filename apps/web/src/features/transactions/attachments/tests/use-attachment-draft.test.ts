import type { TransactionMediaDto } from "@naji/schemas";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useAttachmentDraft } from "@/features/transactions/attachments/hooks/use-attachment-draft";
import { stagedAttachment } from "@/features/transactions/attachments/utils/attachments";

const receipt = media("m1", "receipt.txt");
const proof = media("m2", "proof.txt");

describe("useAttachmentDraft", () => {
  let previews: number;

  beforeEach(() => {
    previews = 0;
    URL.createObjectURL = vi.fn(() => `blob:${++previews}`);
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    Reflect.deleteProperty(URL, "createObjectURL");
    Reflect.deleteProperty(URL, "revokeObjectURL");
  });

  it("starts clean with the saved files and nothing to change", () => {
    const { result } = renderHook(() => useAttachmentDraft([receipt, proof]));

    expect(result.current.attachments.map(({ name }) => name)).toEqual(["receipt.txt", "proof.txt"]);
    expect(result.current.isDirty).toBe(false);
    expect(result.current.changes()).toEqual({ add: [], remove: [] });
  });

  it("reports the staged files to add and the saved files to remove", () => {
    const { result } = renderHook(() => useAttachmentDraft([receipt, proof]));
    const file = new File(["note"], "note.txt");

    act(() =>
      result.current.setAttachments([
        ...result.current.attachments.filter(({ id }) => id !== "m1"),
        stagedAttachment(file, "op1"),
      ]),
    );

    expect(result.current.isDirty).toBe(true);
    expect(result.current.changes()).toEqual({ add: [{ file, operationId: "op1" }], remove: ["m1"] });
  });

  it("keeps only the failed file pending after a partial save, with its preview and mark", () => {
    const { result, rerender } = renderHook(({ saved }) => useAttachmentDraft(saved), {
      initialProps: { saved: [] as TransactionMediaDto[] },
    });
    const stored = new File(["a"], "receipt.txt");
    const pending = new File(["b"], "proof.png");

    act(() => result.current.setAttachments([stagedAttachment(stored, "op1"), stagedAttachment(pending, "op2")]));
    act(() =>
      result.current.keepFailed({
        media: [receipt],
        failedUploads: [{ file: pending, operationId: "op2", failure: { reason: "transfer" } }],
      }),
    );
    rerender({ saved: [receipt] });

    expect(result.current.attachments).toMatchObject([
      { id: "m1" },
      { name: "proof.png", previewUrl: "blob:1", failure: { reason: "transfer" } },
    ]);
    expect(result.current.attachments[0]?.failure).toBeUndefined();
    expect(result.current.isDirty).toBe(true);
    expect(result.current.changes()).toEqual({ add: [{ file: pending, operationId: "op2" }], remove: [] });
  });

  it("revokes the previews of the files still staged when the form closes", () => {
    const { result, unmount } = renderHook(() => useAttachmentDraft([]));

    act(() => result.current.setAttachments([stagedAttachment(new File(["a"], "proof.png"), "op1")]));

    expect(URL.revokeObjectURL).not.toHaveBeenCalled();

    unmount();

    expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith("blob:1");
  });
});

function media(id: string, filename: string): TransactionMediaDto {
  return { id, filename, url: `/media/${id}`, mediaType: "text/plain", byteSize: 4 };
}

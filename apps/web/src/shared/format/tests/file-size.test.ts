import { describe, expect, it } from "vitest";

import { formatFileSize } from "@/shared/format/file-size";

const MIB = 1024 * 1024;

describe("formatFileSize", () => {
  it.each([
    [0, "0 byte"],
    [2048, "2 kB"],
    [1.5 * MIB, "1.5 MB"],
    [1023 * MIB, "1,023 MB"],
    [1024 * MIB - 2048, "1 GB"],
    [1024 * MIB, "1 GB"],
  ])("shows %d bytes as %s", (bytes, shown) => {
    expect(formatFileSize(bytes, "en-US")).toBe(shown);
  });
});

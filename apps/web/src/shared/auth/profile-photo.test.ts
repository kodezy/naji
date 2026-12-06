import { afterEach, describe, expect, it, vi } from "vitest";

import { fileToProfilePhoto, PROFILE_PHOTO_MAX_BYTES, PROFILE_PHOTO_SIZE } from "./profile-photo";

describe("fileToProfilePhoto", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("rejects a non-image type", async () => {
    await expect(fileToProfilePhoto(new File(["x"], "notes.txt", { type: "text/plain" }))).rejects.toThrow(
      "Choose a JPEG, PNG, or WebP image",
    );
  });

  it("rejects a file over the size limit", async () => {
    const file = new File([new Uint8Array(PROFILE_PHOTO_MAX_BYTES + 1)], "photo.png", { type: "image/png" });

    await expect(fileToProfilePhoto(file)).rejects.toThrow("Choose an image smaller than 5 MB");
  });

  it("center-crops to a square jpeg data url", async () => {
    const close = vi.fn();

    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => ({ width: 200, height: 100, close })),
    );

    const drawImage = vi.fn();

    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage } as never);
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/jpeg;base64,abc");

    const result = await fileToProfilePhoto(new File(["x"], "photo.png", { type: "image/png" }));

    expect(result).toBe("data:image/jpeg;base64,abc");
    expect(drawImage).toHaveBeenCalledWith(
      expect.anything(),
      50,
      0,
      100,
      100,
      0,
      0,
      PROFILE_PHOTO_SIZE,
      PROFILE_PHOTO_SIZE,
    );
    expect(close).toHaveBeenCalled();
  });
});

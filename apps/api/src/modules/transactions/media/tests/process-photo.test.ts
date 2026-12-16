import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { processTransactionPhoto } from "../process-photo.js";

async function jpeg(width = 8, height = 4): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: { r: 200, g: 40, b: 40 } } })
    .jpeg()
    .toBuffer();
}

describe("processTransactionPhoto", () => {
  it("resizes the longest edge, writes JPEG, and strips metadata", async () => {
    const source = await sharp({
      create: { width: 2400, height: 1200, channels: 3, background: { r: 10, g: 20, b: 30 } },
    })
      .jpeg()
      .withMetadata({ exif: { IFD0: { Copyright: "keep-me-not" } } })
      .toBuffer();

    const processed = await processTransactionPhoto({
      buffer: source,
      mimetype: "image/jpeg",
      size: source.length,
    });
    const metadata = await sharp(processed).metadata();

    expect(metadata.format).toBe("jpeg");
    expect(metadata.width).toBe(1920);
    expect(metadata.height).toBe(960);
    expect(metadata.exif).toBeUndefined();
  });

  it("accepts PNG and WebP", async () => {
    const png = await sharp({ create: { width: 4, height: 4, channels: 3, background: { r: 1, g: 2, b: 3 } } })
      .png()
      .toBuffer();
    const webp = await sharp({ create: { width: 4, height: 4, channels: 3, background: { r: 4, g: 5, b: 6 } } })
      .webp()
      .toBuffer();

    await expect(
      processTransactionPhoto({ buffer: png, mimetype: "image/png", size: png.length }),
    ).resolves.toBeInstanceOf(Buffer);
    await expect(
      processTransactionPhoto({ buffer: webp, mimetype: "image/webp", size: webp.length }),
    ).resolves.toBeInstanceOf(Buffer);
  });

  it("rejects a disallowed type and an oversized file", async () => {
    const photo = await jpeg();
    const tooBig = Buffer.alloc(5 * 1024 * 1024 + 1);

    await expect(
      processTransactionPhoto({ buffer: photo, mimetype: "image/gif", size: photo.length }),
    ).rejects.toMatchObject({ status: 422, code: "INVALID_MEDIA" });
    await expect(
      processTransactionPhoto({ buffer: tooBig, mimetype: "image/jpeg", size: tooBig.length }),
    ).rejects.toMatchObject({ status: 422, code: "INVALID_MEDIA" });
  });
});

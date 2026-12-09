import sharp from "sharp";

import { invalidMedia } from "../../shared/http/app-error.js";

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const MAX_PHOTO_EDGE = 1920;
export const MAX_TRANSACTION_PHOTOS = 3;

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function processTransactionPhoto(file: {
  buffer: Buffer;
  mimetype: string;
  size: number;
}): Promise<Buffer> {
  if (!ALLOWED_TYPES.has(file.mimetype) || file.size < 1 || file.size > MAX_PHOTO_BYTES) {
    throw invalidMedia();
  }

  try {
    return await sharp(file.buffer)
      .rotate()
      .resize(MAX_PHOTO_EDGE, MAX_PHOTO_EDGE, { fit: "inside", withoutEnlargement: true })
      .jpeg()
      .toBuffer();
  } catch {
    throw invalidMedia();
  }
}

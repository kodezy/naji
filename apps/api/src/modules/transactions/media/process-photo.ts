import { MAX_PHOTO_BYTES, PHOTO_TYPES } from "@naji/schemas";
import sharp from "sharp";

import { invalidMedia } from "../../../shared/http/app-error.js";

const MAX_PHOTO_EDGE = 1920;
const ALLOWED_TYPES = new Set<string>(PHOTO_TYPES);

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

import { PROFILE_PHOTO_MAX_CHARS } from "@naji/schemas";

export const PROFILE_PHOTO_SIZE = 128;
export const PROFILE_PHOTO_MAX_BYTES = 5 * 1024 * 1024;

const ACCEPTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function fileToProfilePhoto(file: File): Promise<string> {
  if (!ACCEPTED_TYPES.has(file.type)) {
    throw new Error("Choose a JPEG, PNG, or WebP image");
  }

  if (file.size > PROFILE_PHOTO_MAX_BYTES) {
    throw new Error("Choose an image smaller than 5 MB");
  }

  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const sx = Math.floor((bitmap.width - side) / 2);
  const sy = Math.floor((bitmap.height - side) / 2);
  const canvas = document.createElement("canvas");

  canvas.width = PROFILE_PHOTO_SIZE;
  canvas.height = PROFILE_PHOTO_SIZE;

  const context = canvas.getContext("2d");

  if (!context) {
    bitmap.close();
    throw new Error("Could not process the image");
  }

  context.drawImage(bitmap, sx, sy, side, side, 0, 0, PROFILE_PHOTO_SIZE, PROFILE_PHOTO_SIZE);
  bitmap.close();

  const dataUrl = canvas.toDataURL("image/jpeg", 0.82);

  if (dataUrl.length > PROFILE_PHOTO_MAX_CHARS) {
    throw new Error("Choose a simpler image");
  }

  return dataUrl;
}

import { extname } from "node:path";

import { ATTACHMENT_EXTENSIONS, MAX_ATTACHMENT_BYTES } from "@naji/schemas";
import sharp from "sharp";

import { AppError, invalidMedia } from "../../../shared/http/app-error.js";

type Extension = (typeof ATTACHMENT_EXTENSIONS)[number];

const IMAGE_FORMATS = { jpg: "jpeg", jpeg: "jpeg", png: "png", webp: "webp" } as const;

const MEDIA_TYPES = {
  txt: "text/plain; charset=utf-8",
  yaml: "application/yaml; charset=utf-8",
  yml: "application/yaml; charset=utf-8",
  json: "application/json; charset=utf-8",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
} satisfies Record<Extension, string>;

const FALLBACK_NAME = "attachment";
const MAX_NAME_LENGTH = 120;

export type Attachment = {
  bytes: Buffer;
  filename: string;
  mediaType: string;
  extension: Extension;
  isImage: boolean;
};

type Upload = { buffer: Buffer; originalname: string; size: number };

export async function validateAttachment(file: Upload): Promise<Attachment> {
  const extension = extensionOf(file.originalname);

  if (!extension) {
    throw invalidMedia("unsupported-type");
  }

  if (file.size < 1) {
    throw invalidMedia("empty");
  }

  if (file.size > MAX_ATTACHMENT_BYTES) {
    throw invalidMedia("too-large");
  }

  const isImage = extension in IMAGE_FORMATS;

  if (isImage) {
    await requireImage(file.buffer, IMAGE_FORMATS[extension as keyof typeof IMAGE_FORMATS]);
  } else {
    requireText(file.buffer);
  }

  return {
    bytes: file.buffer,
    filename: displayName(file.originalname),
    mediaType: MEDIA_TYPES[extension],
    extension,
    isImage,
  };
}

export function downloadName(filename: string | null, position: number, extension: string): string {
  return filename ?? `photo-${position + 1}.${extension}`;
}

export function contentDisposition(disposition: "inline" | "attachment", filename: string): string {
  const ascii = [...filename].map((char) => (isPlainAscii(char) ? char : "_")).join("");

  return `${disposition}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

function extensionOf(name: string): Extension | undefined {
  const extension = extname(name).slice(1).toLowerCase();

  return ATTACHMENT_EXTENSIONS.find((allowed) => allowed === extension);
}

async function requireImage(bytes: Buffer, format: "jpeg" | "png" | "webp"): Promise<void> {
  try {
    const image = sharp(bytes, { failOn: "error" });
    const metadata = await image.metadata();

    if (metadata.format !== format) {
      throw invalidMedia("extension-mismatch");
    }

    await image.resize(1, 1).toBuffer();
  } catch (error) {
    throw error instanceof AppError ? error : invalidMedia("invalid-content");
  }
}

function requireText(bytes: Buffer): void {
  let text: string;

  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw invalidMedia("invalid-content");
  }

  if (text.includes("\u0000")) {
    throw invalidMedia("invalid-content");
  }
}

function displayName(original: string): string {
  const decoded = decodeUtf8(original);
  const base = decoded.split(/[\\/]/).pop() ?? "";
  const cleaned = withoutControlCharacters(base)
    .replace(/[<>:"|?*]/g, "_")
    .trim();
  const extension = extname(cleaned);
  const stem = cleaned.slice(0, cleaned.length - extension.length) || FALLBACK_NAME;

  return `${stem.slice(0, MAX_NAME_LENGTH)}${extension}`;
}

function decodeUtf8(name: string): string {
  const roundTrip = Buffer.from(name, "latin1").toString("utf8");

  return roundTrip.includes("\uFFFD") ? name : roundTrip;
}

function isPlainAscii(char: string): boolean {
  const code = char.codePointAt(0) ?? 0;

  return code >= 0x20 && code <= 0x7e && char !== '"' && char !== "\\";
}

function withoutControlCharacters(value: string): string {
  return [...value].filter((char) => (char.codePointAt(0) ?? 0) > 0x1f && char !== "\u007f").join("");
}

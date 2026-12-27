import { PassThrough, type Readable } from "node:stream";
import { finished } from "node:stream/promises";

import { ZipFile } from "yazl";

import type { Labels } from "./labels.js";
import type { ExportedAttachment } from "./snapshot.js";
import { attachmentName } from "./workbook.js";

const WORKBOOK_FILE = "naji.xlsx";

export type ArchiveContents = {
  workbook: Buffer;
  attachments: ExportedAttachment[];
  open: (attachment: ExportedAttachment) => Promise<Readable | null>;
};

export type Archive = { stream: Readable; missing: string[] };

export function createArchive({ workbook, attachments, open }: ArchiveContents, labels: Labels): Archive {
  const zip = new ZipFile();
  const stream = new PassThrough();
  const closed = new AbortController();
  const missing: string[] = [];

  async function addEntries(): Promise<void> {
    zip.addBuffer(workbook, WORKBOOK_FILE, { compress: false });

    for (const attachment of attachments) {
      const path = `${labels.attachmentsFolder}/${attachment.recordNumber}/${attachmentName(attachment)}`;
      const body = await open(attachment);

      if (body) {
        await addEntry(path, body, !attachment.mediaType.startsWith("image/"));
      } else {
        missing.push(path);
      }
    }

    if (missing.length > 0) {
      zip.addBuffer(Buffer.from(`${missing.join("\n")}\n`), labels.missingFile);
    }

    zip.end();
  }

  async function addEntry(path: string, body: Readable, compress: boolean): Promise<void> {
    try {
      const read = finished(body, { signal: closed.signal });

      zip.addReadStream(body, path, { compress });
      await read;
    } finally {
      body.destroy();
    }
  }

  stream.on("close", () => closed.abort());
  zip.on("error", (error: Error) => stream.destroy(error));
  zip.outputStream.pipe(stream);
  addEntries().catch((error: Error) => stream.destroy(error));

  return { stream, missing };
}

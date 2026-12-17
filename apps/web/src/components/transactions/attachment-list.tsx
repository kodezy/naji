import type { TransactionMediaDto } from "@naji/schemas";
import { Download, FileText } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { AttachmentPreview, type PreviewTarget } from "@/components/transactions/attachment-preview";
import { useFormat } from "@/shared/i18n/use-format";

export function AttachmentList({ media }: { media: TransactionMediaDto[] }) {
  const { t } = useTranslation("transactions");
  const { fileSize } = useFormat();
  const [preview, setPreview] = useState<PreviewTarget>();
  let legacyNumber = 0;

  return (
    <>
      <ul aria-label={t("attachments")} className="flex min-w-0 flex-col gap-1.5 md:flex-1">
        {media.map((item) => {
          legacyNumber += item.filename === null ? 1 : 0;

          const name = item.filename ?? t("legacyPhoto", { n: legacyNumber });
          const isImage = item.mediaType === null || item.mediaType.startsWith("image/");
          const size = item.byteSize === null ? null : fileSize(item.byteSize);

          return (
            <li key={item.id} className="flex items-center gap-2 text-sm">
              {isImage ? (
                <button
                  type="button"
                  aria-label={t("previewAttachment", { name })}
                  className="size-12 shrink-0 overflow-hidden rounded-md border outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => setPreview({ name, src: item.url, download: `${item.url}?download=1` })}
                >
                  <img src={item.url} alt="" className="size-full object-cover" />
                </button>
              ) : (
                <FileText aria-hidden className="size-6 shrink-0 text-muted-foreground" />
              )}
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">{name}</span>
                {size && <span className="text-xs text-muted-foreground">{size}</span>}
              </span>
              <a
                href={`${item.url}?download=1`}
                download
                aria-label={t("downloadAttachment", { name })}
                className="rounded p-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Download aria-hidden className="size-4" />
              </a>
            </li>
          );
        })}
      </ul>
      <AttachmentPreview target={preview} onClose={() => setPreview(undefined)} />
    </>
  );
}

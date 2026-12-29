import { MAX_TRANSACTION_ATTACHMENTS } from "@naji/schemas";
import { FileText, Paperclip, X } from "lucide-react";
import { type DragEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import {
  AttachmentPreview,
  type PreviewTarget,
} from "@/features/transactions/attachments/components/attachment-preview";
import {
  ATTACHMENT_ACCEPT,
  ATTACHMENT_MAX_MB,
  type FormAttachment,
  type Rejection,
  stageFiles,
} from "@/features/transactions/attachments/utils/attachments";
import { cn } from "@/shared/cn";
import { useFormat } from "@/shared/i18n/use-format";

type TransactionAttachmentsProps = {
  attachments: FormAttachment[];
  rejections: Rejection[];
  onChange: (attachments: FormAttachment[]) => void;
  onReject: (rejections: Rejection[]) => void;
};

export function TransactionAttachments({ attachments, rejections, onChange, onReject }: TransactionAttachmentsProps) {
  const { t } = useTranslation("transactions");
  const { fileSize } = useFormat();
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<PreviewTarget>();
  const canAdd = attachments.length < MAX_TRANSACTION_ATTACHMENTS;

  function applyFiles(files: File[]) {
    const staged = stageFiles(attachments, files);

    onReject(staged.rejected);
    onChange(staged.attachments);
  }

  function remove(key: string) {
    const attachment = attachments.find((item) => item.key === key);

    if (attachment?.file && attachment.previewUrl) {
      URL.revokeObjectURL(attachment.previewUrl);
    }

    onReject([]);
    onChange(attachments.filter((item) => item.key !== key));
  }

  function onDragEnter(event: DragEvent<HTMLFieldSetElement>) {
    if (hasFiles(event)) {
      event.preventDefault();
      dragDepth.current += 1;
      setDragging(true);
    }
  }

  function onDragOver(event: DragEvent<HTMLFieldSetElement>) {
    if (hasFiles(event)) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    }
  }

  function onDragLeave(event: DragEvent<HTMLFieldSetElement>) {
    if (!hasFiles(event)) {
      return;
    }

    event.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);

    if (dragDepth.current === 0) {
      setDragging(false);
    }
  }

  function onDrop(event: DragEvent<HTMLFieldSetElement>) {
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    applyFiles(Array.from(event.dataTransfer.files));
  }

  function attachmentStatus({ failure, size }: FormAttachment): string {
    if (failure?.reason === "storage") {
      return t("attachmentDoesNotFit", { size: fileSize(failure.limitBytes) });
    }

    if (failure) {
      return t("attachmentFailed");
    }

    return size === null ? "—" : fileSize(size);
  }

  return (
    <fieldset
      data-slot="transaction-attachments"
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={cn(
        "flex min-w-0 flex-col items-center gap-2 rounded-md border border-dashed border-input p-3 text-center",
        dragging && "border-foreground/30 bg-muted",
      )}
    >
      <legend className="sr-only">{t("attachments")}</legend>
      <span aria-hidden className="text-sm leading-none font-medium">
        {t("attachments")}
        <span className="ml-2 text-xs font-normal text-muted-foreground">
          {t("attachmentCount", { count: attachments.length, max: MAX_TRANSACTION_ATTACHMENTS })}
        </span>
      </span>
      <p id="tx-attachments-help" className="text-xs text-muted-foreground">
        {t("attachmentsHelp", { max: MAX_TRANSACTION_ATTACHMENTS, size: ATTACHMENT_MAX_MB })}
      </p>
      <Button type="button" variant="outline" size="sm" disabled={!canAdd} asChild>
        <label htmlFor="tx-attachments" className={cn(!canAdd && "pointer-events-none opacity-50")}>
          <Paperclip aria-hidden />
          {t("chooseFiles")}
        </label>
      </Button>
      {attachments.length > 0 && (
        <ul className="flex w-full flex-col gap-1.5 text-left">
          {attachments.map((attachment) => {
            const label = attachment.name;
            const target = attachment.isImage && attachment.previewUrl;

            return (
              <li
                key={attachment.key}
                className={cn(
                  "flex items-center gap-2 rounded-md border border-input px-2 py-1.5 text-sm",
                  attachment.failure && "border-destructive",
                )}
              >
                {target ? (
                  <button
                    type="button"
                    aria-label={t("previewAttachment", { name: label })}
                    className="size-10 shrink-0 overflow-hidden rounded border bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() =>
                      setPreview({
                        name: label,
                        src: target,
                        download: attachment.url ? `${attachment.url}?download=1` : undefined,
                      })
                    }
                  >
                    <img src={target} alt="" className="size-full object-cover" />
                  </button>
                ) : (
                  <FileText aria-hidden className="size-6 shrink-0 text-muted-foreground" />
                )}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">{label}</span>
                  <span className={cn("text-xs text-muted-foreground", attachment.failure && "text-destructive")}>
                    {attachmentStatus(attachment)}
                  </span>
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={t("removeAttachment", { name: label })}
                  onClick={() => remove(attachment.key)}
                >
                  <X />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      <input
        id="tx-attachments"
        type="file"
        accept={ATTACHMENT_ACCEPT}
        multiple
        disabled={!canAdd}
        className="sr-only"
        aria-describedby="tx-attachments-help"
        onChange={(event) => {
          applyFiles(Array.from(event.target.files ?? []));
          event.target.value = "";
        }}
      />
      {rejections.length > 0 && (
        <ul id="tx-attachments-error" role="alert" className="flex flex-col gap-0.5 text-xs text-destructive">
          {rejections.map(({ name, reason }) => (
            <li key={`${name}-${reason}`}>
              {t(`rejected.${reason}`, { name, max: MAX_TRANSACTION_ATTACHMENTS, size: ATTACHMENT_MAX_MB })}
            </li>
          ))}
        </ul>
      )}
      <AttachmentPreview target={preview} onClose={() => setPreview(undefined)} />
    </fieldset>
  );
}

function hasFiles(event: DragEvent<HTMLFieldSetElement>): boolean {
  return Array.from(event.dataTransfer.types).includes("Files");
}

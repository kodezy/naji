import { ImagePlus, X } from "lucide-react";
import { type DragEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/shared/cn";
import { randomUuid } from "@/shared/id/random-uuid";

export const MAX_TRANSACTION_PHOTOS = 3;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";

const PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export const PHOTO_MESSAGES = {
  cap: "photoCap",
  type: "photoType",
  size: "photoSize",
} as const;

export type FormPhoto = {
  key: string;
  url: string;
  failed: boolean;
  file?: File;
  id?: string;
};

type TransactionPhotosProps = {
  photos: FormPhoto[];
  error?: string;
  onChange: (photos: FormPhoto[]) => void;
  onError: (message: string | undefined) => void;
};

export function TransactionPhotos({ photos, error, onChange, onError }: TransactionPhotosProps) {
  const { t } = useTranslation("transactions");
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<FormPhoto>();
  const canAdd = photos.length < MAX_TRANSACTION_PHOTOS;

  function applyFiles(files: File[]) {
    const next = [...photos];
    let message: string | undefined;

    for (const file of files) {
      if (next.length >= MAX_TRANSACTION_PHOTOS) {
        message = PHOTO_MESSAGES.cap;
        continue;
      }

      if (!PHOTO_TYPES.has(file.type)) {
        message = PHOTO_MESSAGES.type;
        continue;
      }

      if (file.size > MAX_PHOTO_BYTES) {
        message = PHOTO_MESSAGES.size;
        continue;
      }

      next.push({ key: randomUuid(), url: URL.createObjectURL(file), failed: false, file });
    }

    onError(message);
    onChange(next);
  }

  function removePhoto(key: string) {
    const photo = photos.find((item) => item.key === key);

    if (photo?.file) {
      URL.revokeObjectURL(photo.url);
    }

    if (preview?.key === key) {
      setPreview(undefined);
    }

    onError(undefined);
    onChange(photos.filter((item) => item.key !== key));
  }

  function onDragEnter(event: DragEvent<HTMLFieldSetElement>) {
    if (!hasFiles(event)) {
      return;
    }

    event.preventDefault();
    dragDepth.current += 1;
    setDragging(true);
  }

  function onDragOver(event: DragEvent<HTMLFieldSetElement>) {
    if (!hasFiles(event)) {
      return;
    }

    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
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

  return (
    <fieldset
      data-slot="transaction-photos"
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={cn(
        "flex flex-col gap-1.5 rounded-md border border-dashed border-input p-3",
        photos.length === 0 && "min-h-32 justify-center",
        dragging && "border-foreground/30 bg-muted",
      )}
    >
      <legend className="text-sm leading-none font-medium">{t("photos")}</legend>
      {photos.length === 0 ? (
        <label
          htmlFor="tx-photos"
          className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 text-center text-muted-foreground hover:text-foreground"
        >
          <ImagePlus aria-hidden className="size-6" />
          <span id="tx-photos-help" className="text-xs">
            {t("photosHelp")}
          </span>
        </label>
      ) : (
        <>
          <p id="tx-photos-help" className="text-xs text-muted-foreground">
            {t("photosHelp")}
          </p>
          <div className="flex flex-wrap gap-2">
            {photos.map((photo, index) => (
              <div
                key={photo.key}
                className={cn(
                  "relative size-20 overflow-hidden rounded-md border border-input bg-muted",
                  photo.failed && "border-destructive",
                )}
              >
                <button
                  type="button"
                  className="size-full"
                  aria-label={t("viewPhoto", { n: index + 1 })}
                  onClick={() => setPreview(photo)}
                >
                  <img src={photo.url} alt="" className="size-full object-cover" />
                </button>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon-xs"
                  aria-label={t("removePhoto")}
                  className="absolute top-1 right-1"
                  onClick={() => removePhoto(photo.key)}
                >
                  <X />
                </Button>
              </div>
            ))}
            {canAdd && (
              <label
                htmlFor="tx-photos"
                className="flex size-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed border-input text-muted-foreground hover:bg-muted/50"
              >
                <ImagePlus aria-hidden className="size-4" />
              </label>
            )}
          </div>
        </>
      )}
      <input
        id="tx-photos"
        type="file"
        accept={PHOTO_ACCEPT}
        multiple
        disabled={!canAdd}
        className="sr-only"
        aria-label={t("chooseFiles")}
        aria-describedby="tx-photos-help"
        onChange={(event) => {
          applyFiles(Array.from(event.target.files ?? []));
          event.target.value = "";
        }}
      />
      {error && (
        <p id="tx-photos-error" role="alert" className="text-xs text-destructive">
          {t(error as "photoCap" | "photoType" | "photoSize")}
        </p>
      )}
      <Dialog open={preview !== undefined} onOpenChange={(open) => !open && setPreview(undefined)}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{t("photo")}</DialogTitle>
            <DialogDescription className="sr-only">{t("photoPreview")}</DialogDescription>
          </DialogHeader>
          {preview && <img src={preview.url} alt="" className="max-h-[70vh] w-full object-contain" />}
        </DialogContent>
      </Dialog>
    </fieldset>
  );
}

export function formPhotosFromMedia(media: { id: string; url: string }[]): FormPhoto[] {
  return media.map((item) => ({ key: item.id, url: item.url, failed: false, id: item.id }));
}

export function photosAreDirty(photos: FormPhoto[], baselineIds: string[]): boolean {
  const savedIds = photos.flatMap((photo) => (photo.id && !photo.file ? [photo.id] : []));
  const pending = photos.some((photo) => photo.file);

  if (pending || savedIds.length !== baselineIds.length) {
    return true;
  }

  return savedIds.some((id, index) => id !== baselineIds[index]);
}

export function revokePhotoUrls(photos: FormPhoto[]) {
  for (const photo of photos) {
    if (photo.file) {
      URL.revokeObjectURL(photo.url);
    }
  }
}

function hasFiles(event: DragEvent<HTMLFieldSetElement>): boolean {
  return Array.from(event.dataTransfer.types).includes("Files");
}

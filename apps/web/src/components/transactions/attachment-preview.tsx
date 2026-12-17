import { Download } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export type PreviewTarget = { name: string; src: string; download?: string };

export function AttachmentPreview({ target, onClose }: { target: PreviewTarget | undefined; onClose: () => void }) {
  const { t } = useTranslation("transactions");

  return (
    <Dialog open={target !== undefined} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="truncate">{target?.name}</DialogTitle>
          <DialogDescription className="sr-only">{t("attachmentPreview")}</DialogDescription>
        </DialogHeader>
        {target && <img src={target.src} alt="" className="max-h-[70vh] w-full object-contain" />}
        {target?.download && (
          <Button asChild variant="outline" className="self-start">
            <a href={target.download} download>
              <Download aria-hidden />
              {t("downloadAttachment", { name: target.name })}
            </a>
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}

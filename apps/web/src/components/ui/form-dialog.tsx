import { Check, Loader2 } from "lucide-react";
import { type ComponentProps, createContext, type ReactNode, useContext, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/shared/cn";

type FormDialogContextValue = { requestClose: () => void };

const FormDialogContext = createContext<FormDialogContextValue | null>(null);

type FormDialogProps = {
  open: boolean;
  title: string;
  description: string;
  hideDescription?: boolean;
  size?: "default" | "wide";
  dirty?: boolean;
  children: ReactNode;
  onOpenChange: (open: boolean) => void;
  onOpenAutoFocus?: ComponentProps<typeof DialogContent>["onOpenAutoFocus"];
  onCloseAutoFocus?: ComponentProps<typeof DialogContent>["onCloseAutoFocus"];
};

export function FormDialog({
  open,
  title,
  description,
  hideDescription = false,
  size = "default",
  dirty = false,
  children,
  onOpenChange,
  onOpenAutoFocus,
  onCloseAutoFocus,
}: FormDialogProps) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);

  function requestChange(next: boolean) {
    if (!next && dirty) {
      setConfirming(true);

      return;
    }

    onOpenChange(next);
  }

  function discard() {
    setConfirming(false);
    onOpenChange(false);
  }

  return (
    <>
      <Dialog open={open} onOpenChange={requestChange}>
        <DialogContent
          data-size={size}
          className={cn(
            "flex max-h-[85vh] flex-col gap-0 p-0",
            size === "wide" &&
              "sm:max-w-160 max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:max-h-none max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none max-sm:border-0",
          )}
          onOpenAutoFocus={onOpenAutoFocus}
          onCloseAutoFocus={onCloseAutoFocus}
        >
          <DialogHeader className={cn("border-b px-5 py-4 pr-12 text-left", !hideDescription && "gap-1")}>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription className={hideDescription ? "sr-only" : undefined}>{description}</DialogDescription>
          </DialogHeader>
          <FormDialogContext.Provider value={{ requestClose: () => requestChange(false) }}>
            {children}
          </FormDialogContext.Provider>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={confirming}
        title={t("discard.title")}
        description={t("discard.description")}
        confirmLabel={t("discard.confirm")}
        cancelLabel={t("discard.keepEditing")}
        onConfirm={discard}
        onOpenChange={setConfirming}
      />
    </>
  );
}

export function FormDialogBody({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4", className)} {...props} />;
}

type FormDialogFooterProps = {
  submitLabel: string;
  submitting?: boolean;
  submitDisabled?: boolean;
};

export function FormDialogFooter({ submitLabel, submitting = false, submitDisabled = false }: FormDialogFooterProps) {
  const dialog = useContext(FormDialogContext);
  const { t } = useTranslation();

  return (
    <div className="flex flex-col-reverse gap-2 border-t bg-card px-5 py-3 sm:flex-row sm:justify-end">
      <Button type="button" variant="outline" onClick={() => dialog?.requestClose()}>
        {t("cancel")}
      </Button>
      <Button type="submit" disabled={submitting || submitDisabled}>
        {submitting ? <Loader2 className="animate-spin" /> : <Check />}
        {submitLabel}
      </Button>
    </div>
  );
}

import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useRequestDeletion } from "@/features/account/api/use-request-deletion";
import { describeApiError } from "@/shared/api/describe-error";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";

export function DeleteAccount({ email }: { email: string }) {
  const { t } = useTranslation("account");
  const [confirming, setConfirming] = useState(false);
  const openButton = useRef<HTMLButtonElement>(null);
  const { mutate, isPending } = useRequestDeletion();

  function sendLink() {
    mutate(undefined, {
      onSuccess: () => {
        setConfirming(false);
        notifySuccess(t("linkSent", { email }));
      },
      onError: (error) => notifyError(t("deletionLinkNotSent", { reason: describeApiError(error) })),
    });
  }

  return (
    <section className="flex flex-col items-start border-t pt-5">
      <h3 className="text-sm font-medium">{t("deleteAccount")}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{t("deleteAccountHint")}</p>
      <Button
        ref={openButton}
        type="button"
        variant="outline"
        className="mt-4 text-destructive hover:text-destructive"
        onClick={() => setConfirming(true)}
      >
        {t("deleteAccount")}
      </Button>
      <ConfirmDialog
        open={confirming}
        title={t("deleteAccountTitle")}
        description={t("deleteAccountDescription", { email })}
        confirmLabel={t("sendLink")}
        pending={isPending}
        onConfirm={sendLink}
        onOpenChange={setConfirming}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          openButton.current?.focus();
        }}
      />
    </section>
  );
}

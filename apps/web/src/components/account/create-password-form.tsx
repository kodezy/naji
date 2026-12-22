import type { FormEvent } from "react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { FormDialogBody, FormDialogFooter } from "@/components/ui/form-dialog";
import { authClient } from "@/shared/auth/client";
import { authClientErrorMessage } from "@/shared/auth/error-message";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";

export function CreatePasswordForm({ email }: { email: string }) {
  const { t } = useTranslation("account");
  const [sending, setSending] = useState(false);

  async function sendLink(event: FormEvent) {
    event.preventDefault();
    setSending(true);

    try {
      const { error } = await authClient.requestPasswordReset({ email });

      if (error) {
        notifyError(authClientErrorMessage(error, t("passwordLinkNotSent")));

        return;
      }

      notifySuccess(t("passwordLinkSent", { email }));
    } catch {
      notifyError(t("passwordLinkNotSent"));
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={sendLink} className="flex min-h-0 flex-1 flex-col">
      <FormDialogBody>
        <p className="text-sm text-muted-foreground">{t("noPassword")}</p>
      </FormDialogBody>
      <FormDialogFooter submitLabel={t("sendPasswordLink")} submitting={sending} />
    </form>
  );
}

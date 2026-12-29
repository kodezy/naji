import type { DeleteUserInput } from "@naji/schemas";
import { useMutation } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { AuthCard } from "@/features/auth/components/auth-card";
import { EmailEmphasis } from "@/features/auth/components/email-emphasis";
import { ApiRequestError, apiFetch } from "@/shared/api/client";
import { describeApiError } from "@/shared/api/describe-error";
import { dismissNotices, notifyError } from "@/shared/feedback/notify";

type DeleteAccountPageProps = {
  token?: string;
  email: string;
  onDeleted: () => void;
  onOpenNaji: () => void;
};

export function DeleteAccountPage({ token, email, onDeleted, onOpenNaji }: DeleteAccountPageProps) {
  const { t } = useTranslation("auth");
  const deletion = useMutation({
    mutationFn: (input: DeleteUserInput) =>
      apiFetch<undefined>("/api/me/delete", { method: "POST", body: JSON.stringify(input) }),
  });
  const keepButton = useRef<HTMLButtonElement>(null);
  const deleting = deletion.isPending || deletion.isSuccess;

  useEffect(() => {
    keepButton.current?.focus();
  }, []);

  if (token === undefined || isInvalidLink(deletion.error)) {
    return <InvalidLink onOpenNaji={onOpenNaji} />;
  }

  function confirm(input: DeleteUserInput) {
    dismissNotices();
    deletion.mutate(input, {
      onSuccess: onDeleted,
      onError: (error) => {
        if (!isInvalidLink(error)) {
          notifyError(t("accountNotDeleted", { reason: describeApiError(error) }));
        }
      },
    });
  }

  return (
    <AuthCard
      title={t("deleteAccountTitle")}
      description={
        <span className="wrap-anywhere">
          <EmailEmphasis i18nKey="deleteAccountDescription" email={email} />
        </span>
      }
      footer={null}
    >
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button ref={keepButton} type="button" variant="outline" disabled={deleting} onClick={onOpenNaji}>
          {t("keepAccount")}
        </Button>
        <Button type="button" variant="destructive" disabled={deleting} onClick={() => confirm({ token })}>
          {deleting && <Loader2 className="animate-spin" />}
          {t("deleteAccountSubmit")}
        </Button>
      </div>
    </AuthCard>
  );
}

function InvalidLink({ onOpenNaji }: { onOpenNaji: () => void }) {
  const { t } = useTranslation("auth");
  const openButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    openButton.current?.focus();
  }, []);

  return (
    <AuthCard
      title={t("deleteAccountTitle")}
      description={<span role="status">{t("invalidDeletionLink")}</span>}
      footer={null}
    >
      <Button ref={openButton} type="button" className="w-full" onClick={onOpenNaji}>
        {t("openNaji")}
      </Button>
    </AuthCard>
  );
}

function isInvalidLink(error: unknown): boolean {
  return error instanceof ApiRequestError && error.code === "INVALID_DELETION_LINK";
}

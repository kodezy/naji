import { Link } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { AuthCard } from "@/features/auth/components/auth-card";
import { EmailEmphasis } from "@/features/auth/components/email-emphasis";
import { SuccessCheck } from "@/features/auth/components/success-check";
import { useCooldown } from "@/features/auth/hooks/use-cooldown";
import { authClient } from "@/shared/auth/client";
import { authClientErrorMessage } from "@/shared/auth/error-message";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";

const RESEND_COOLDOWN_SECONDS = 60;

type CheckEmailPageProps = {
  email: string;
};

export function CheckEmailPage({ email }: CheckEmailPageProps) {
  const { t } = useTranslation("auth");
  const { remaining, restart } = useCooldown(RESEND_COOLDOWN_SECONDS);
  const [sending, setSending] = useState(false);

  async function resend() {
    setSending(true);

    try {
      const { error } = await authClient.sendVerificationEmail({ email });

      if (error) {
        notifyError(authClientErrorMessage(error, t("couldNotResend")));

        return;
      }

      notifySuccess(t("resent"));
      restart();
    } finally {
      setSending(false);
    }
  }

  return (
    <AuthCard
      mark={<SuccessCheck />}
      centered
      title={t("checkEmailTitle")}
      description={<EmailEmphasis i18nKey="checkEmailDescription" email={email} />}
      footer={
        <Link to="/login" className="text-foreground underline underline-offset-4">
          {t("backToSignIn")}
        </Link>
      }
    >
      <Button type="button" variant="outline" className="w-full" disabled={sending || remaining > 0} onClick={resend}>
        {sending && <Loader2 className="animate-spin" />}
        {remaining > 0 ? t("resendIn", { seconds: remaining }) : t("resend")}
      </Button>
    </AuthCard>
  );
}

import { resetPasswordSchema } from "@naji/schemas";
import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { z } from "zod";

import { Button } from "@/components/ui/button";
import { PasswordField } from "@/features/auth/components/credential-fields";
import { useFocusAfterFailure } from "@/features/auth/hooks/use-focus-after-failure";
import { notifyError } from "@/shared/feedback/notify";
import { useZodForm } from "@/shared/forms/use-zod-form";
import { zodResolver } from "@/shared/forms/zod-resolver";

type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

type ResetPasswordFormProps = {
  onSubmit: (newPassword: string) => Promise<string | undefined>;
};

export function ResetPasswordForm({ onSubmit }: ResetPasswordFormProps) {
  const { t } = useTranslation("auth");
  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors, isSubmitting },
  } = useZodForm<ResetPasswordValues, unknown, ResetPasswordValues>({ resolver: zodResolver(resetPasswordSchema) });

  const focusPasswordAfterSubmit = useFocusAfterFailure(isSubmitting, () => setFocus("newPassword"));

  async function submit({ newPassword }: ResetPasswordValues) {
    const failure = await onSubmit(newPassword);

    if (failure) {
      notifyError(failure);
      focusPasswordAfterSubmit();
    }
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="flex flex-col gap-4">
      <PasswordField
        register={register("newPassword")}
        invalid={!!errors.newPassword}
        error={errors.newPassword?.message}
        disabled={isSubmitting}
        autoComplete="new-password"
        id="new-password"
        kind="newPassword"
      />

      <PasswordField
        register={register("confirmPassword")}
        invalid={!!errors.confirmPassword}
        error={errors.confirmPassword?.message}
        disabled={isSubmitting}
        autoComplete="new-password"
        id="confirm-password"
        kind="confirmPassword"
      />

      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="animate-spin" />}
        {t("resetSubmit")}
      </Button>
    </form>
  );
}

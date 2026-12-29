import { forgotPasswordSchema } from "@naji/schemas";
import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { z } from "zod";

import { Button } from "@/components/ui/button";
import { EmailField } from "@/features/auth/components/credential-fields";
import { useFocusAfterFailure } from "@/features/auth/hooks/use-focus-after-failure";
import { notifyError } from "@/shared/feedback/notify";
import { useZodForm } from "@/shared/forms/use-zod-form";
import { zodResolver } from "@/shared/forms/zod-resolver";

type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

type ForgotPasswordFormProps = {
  onSubmit: (values: ForgotPasswordValues) => Promise<string | undefined>;
};

export function ForgotPasswordForm({ onSubmit }: ForgotPasswordFormProps) {
  const { t } = useTranslation("auth");
  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors, isSubmitting },
  } = useZodForm<ForgotPasswordValues, unknown, ForgotPasswordValues>({ resolver: zodResolver(forgotPasswordSchema) });

  const focusEmailAfterSubmit = useFocusAfterFailure(isSubmitting, () => setFocus("email"));

  async function submit(values: ForgotPasswordValues) {
    const failure = await onSubmit(values);

    if (failure) {
      notifyError(failure);
      focusEmailAfterSubmit();
    }
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="flex flex-col gap-4">
      <EmailField
        register={register("email")}
        invalid={!!errors.email}
        error={errors.email?.message}
        disabled={isSubmitting}
        autoFocus
      />

      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="animate-spin" />}
        {t("forgotSubmit")}
      </Button>
    </form>
  );
}

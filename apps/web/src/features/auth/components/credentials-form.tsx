import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import type { z } from "zod";

import { Button } from "@/components/ui/button";
import { EmailField, PasswordField } from "@/features/auth/components/credential-fields";
import { useFocusAfterFailure } from "@/features/auth/hooks/use-focus-after-failure";
import { notifyError } from "@/shared/feedback/notify";
import { useZodForm } from "@/shared/forms/use-zod-form";
import { zodResolver } from "@/shared/forms/zod-resolver";

type Credentials = { email: string; password: string };

type CredentialsFormProps = {
  schema: z.ZodType<Credentials, Credentials>;
  submitLabel: string;
  passwordAutoComplete: "current-password" | "new-password";
  belowPassword?: ReactNode;
  onSubmit: (values: Credentials) => Promise<string | undefined>;
};

export function CredentialsForm({
  schema,
  submitLabel,
  passwordAutoComplete,
  belowPassword,
  onSubmit,
}: CredentialsFormProps) {
  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors, isSubmitting },
  } = useZodForm<Credentials, unknown, Credentials>({ resolver: zodResolver(schema) });

  const focusEmailAfterSubmit = useFocusAfterFailure(isSubmitting, () => setFocus("email"));

  async function submit(values: Credentials) {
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

      <PasswordField
        register={register("password")}
        invalid={!!errors.password}
        error={errors.password?.message}
        disabled={isSubmitting}
        autoComplete={passwordAutoComplete}
      />

      {belowPassword}

      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="animate-spin" />}
        {submitLabel}
      </Button>
    </form>
  );
}

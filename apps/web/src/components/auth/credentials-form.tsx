import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import type { z } from "zod";

import { EmailField, PasswordField } from "@/components/auth/credential-fields";
import { Button } from "@/components/ui/button";
import { useZodForm } from "@/shared/forms/use-zod-form";

type Credentials = { email: string; password: string };

type CredentialsFormProps = {
  schema: z.ZodType<Credentials, Credentials>;
  submitLabel: string;
  passwordAutoComplete: "current-password" | "new-password";
  onSubmit: (values: Credentials) => Promise<string | undefined>;
};

export function CredentialsForm({ schema, submitLabel, passwordAutoComplete, onSubmit }: CredentialsFormProps) {
  const [formError, setFormError] = useState<string>();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useZodForm<Credentials, unknown, Credentials>({ resolver: zodResolver(schema) });

  async function submit(values: Credentials) {
    setFormError(await onSubmit(values));
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="flex flex-col gap-4">
      <EmailField register={register("email")} invalid={!!errors.email} disabled={isSubmitting} autoFocus />

      <PasswordField
        register={register("password")}
        invalid={!!errors.password}
        disabled={isSubmitting}
        autoComplete={passwordAutoComplete}
      />

      {formError && (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}

      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="animate-spin" />}
        {submitLabel}
      </Button>
    </form>
  );
}

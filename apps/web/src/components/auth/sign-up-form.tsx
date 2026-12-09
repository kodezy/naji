import { zodResolver } from "@hookform/resolvers/zod";
import { signUpSchema } from "@naji/schemas";
import { Loader2, User } from "lucide-react";
import { useState } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import type { z } from "zod";

import { EmailField, PasswordField } from "@/components/auth/credential-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useZodForm } from "@/shared/forms/use-zod-form";

type SignUpValues = z.infer<typeof signUpSchema>;

type SignUpFormProps = {
  onSubmit: (values: SignUpValues) => Promise<string | undefined>;
};

export function SignUpForm({ onSubmit }: SignUpFormProps) {
  const [formError, setFormError] = useState<string>();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useZodForm<SignUpValues, unknown, SignUpValues>({ resolver: zodResolver(signUpSchema) });

  async function submit(values: SignUpValues) {
    setFormError(await onSubmit(values));
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <NameField
          id="first-name"
          label="First name"
          autoComplete="given-name"
          autoFocus
          disabled={isSubmitting}
          error={errors.firstName}
          register={register("firstName")}
        />
        <NameField
          id="last-name"
          label="Last name"
          autoComplete="family-name"
          disabled={isSubmitting}
          error={errors.lastName}
          register={register("lastName")}
        />
      </div>

      <EmailField register={register("email")} invalid={!!errors.email} disabled={isSubmitting} />

      <PasswordField
        register={register("password")}
        invalid={!!errors.password}
        disabled={isSubmitting}
        autoComplete="new-password"
      />

      {formError && (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}

      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="animate-spin" />}
        Create account
      </Button>
    </form>
  );
}

type NameFieldProps = {
  id: string;
  label: string;
  autoComplete: string;
  autoFocus?: boolean;
  disabled?: boolean;
  error?: { message?: string };
  register: UseFormRegisterReturn;
};

function NameField({ id, label, autoComplete, autoFocus, disabled, error, register }: NameFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <User className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={id}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          className="pl-9 md:pl-8"
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          {...register}
          disabled={disabled}
        />
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          Enter a name
        </p>
      )}
    </div>
  );
}

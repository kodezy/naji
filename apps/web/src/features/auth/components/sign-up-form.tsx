import { signUpSchema } from "@naji/schemas";
import { Loader2, User } from "lucide-react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmailField, PasswordField } from "@/features/auth/components/credential-fields";
import { useFocusAfterFailure } from "@/features/auth/hooks/use-focus-after-failure";
import { notifyError } from "@/shared/feedback/notify";
import { useZodForm } from "@/shared/forms/use-zod-form";
import { zodResolver } from "@/shared/forms/zod-resolver";
import { isErrorKey, translateError } from "@/shared/i18n/error-key";

const formSchema = signUpSchema
  .extend({ confirmPassword: z.string() })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "passwordsMismatch",
    params: { i18n: "passwordsMismatch" },
  });

type SignUpValues = z.infer<typeof signUpSchema>;
type FormValues = z.infer<typeof formSchema>;

type SignUpFormProps = {
  onSubmit: (values: SignUpValues) => Promise<string | undefined>;
};

export function SignUpForm({ onSubmit }: SignUpFormProps) {
  const { t } = useTranslation("auth");
  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors, isSubmitting },
  } = useZodForm<FormValues, unknown, FormValues>({ resolver: zodResolver(formSchema) });

  const focusEmailAfterSubmit = useFocusAfterFailure(isSubmitting, () => setFocus("email"));

  async function submit({ confirmPassword: _confirmPassword, ...values }: FormValues) {
    const failure = await onSubmit(values);

    if (failure) {
      notifyError(failure);
      focusEmailAfterSubmit();
    }
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <NameField
          id="first-name"
          label={t("firstName")}
          autoComplete="given-name"
          autoFocus
          disabled={isSubmitting}
          error={errors.firstName?.message}
          register={register("firstName")}
        />
        <NameField
          id="last-name"
          label={t("lastName")}
          autoComplete="family-name"
          disabled={isSubmitting}
          error={errors.lastName?.message}
          register={register("lastName")}
        />
      </div>

      <EmailField
        register={register("email")}
        invalid={!!errors.email}
        error={errors.email?.message}
        disabled={isSubmitting}
      />

      <PasswordField
        register={register("password")}
        invalid={!!errors.password}
        error={errors.password?.message}
        disabled={isSubmitting}
        autoComplete="new-password"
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
        {t("signUpSubmit")}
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
  error?: string;
  register: UseFormRegisterReturn;
};

function NameField({ id, label, autoComplete, autoFocus, disabled, error, register }: NameFieldProps) {
  const { t } = useTranslation("auth");
  const { t: errorsT } = useTranslation("errors");
  const errorText = error && isErrorKey(error) ? translateError(errorsT, error) : t("enterName");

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
          {errorText}
        </p>
      )}
    </div>
  );
}

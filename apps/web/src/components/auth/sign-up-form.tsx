import { signUpSchema } from "@naji/schemas";
import { Loader2, User } from "lucide-react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { z } from "zod";

import { EmailField, PasswordField } from "@/components/auth/credential-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFocusAfterFailure } from "@/hooks/use-focus-after-failure";
import { notifyError } from "@/shared/feedback/notify";
import { useZodForm } from "@/shared/forms/use-zod-form";
import { zodResolver } from "@/shared/forms/zod-resolver";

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

      <PasswordField
        register={register("confirmPassword")}
        invalid={!!errors.confirmPassword}
        disabled={isSubmitting}
        autoComplete="new-password"
        id="confirm-password"
        label="Confirm password"
        error={errors.confirmPassword?.message}
      />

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

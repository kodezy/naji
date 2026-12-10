import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { useState } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { translateError } from "@/shared/i18n/error-key";

type EmailFieldProps = {
  register: UseFormRegisterReturn;
  invalid: boolean;
  disabled: boolean;
  autoFocus?: boolean;
};

type PasswordFieldProps = {
  register: UseFormRegisterReturn;
  invalid: boolean;
  disabled: boolean;
  autoComplete: "current-password" | "new-password";
  id?: string;
  label?: string;
  error?: string;
};

export function EmailField({ register, invalid, disabled, autoFocus }: EmailFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="email">Email</Label>
      <div className="relative">
        <Mail className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id="email"
          type="email"
          autoComplete="email"
          autoFocus={autoFocus}
          className="pl-9 md:pl-8"
          aria-invalid={invalid}
          aria-describedby={invalid ? "email-error" : undefined}
          {...register}
          disabled={disabled}
        />
      </div>
      {invalid && (
        <p id="email-error" role="alert" className="text-xs text-destructive">
          Enter a valid email address
        </p>
      )}
    </div>
  );
}

export function PasswordField({
  register,
  invalid,
  disabled,
  autoComplete,
  id = "password",
  label = "Password",
  error = "Use 8 to 128 characters",
}: PasswordFieldProps) {
  const { t } = useTranslation("errors");
  const [visible, setVisible] = useState(false);
  const noun = label.toLowerCase();
  const errorText = translateError(t, error);

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Lock className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          className="px-9 md:px-8"
          aria-invalid={invalid}
          aria-describedby={invalid ? `${id}-error` : undefined}
          {...register}
          disabled={disabled}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={visible ? `Hide ${noun}` : `Show ${noun}`}
          aria-pressed={visible}
          className="absolute top-1/2 right-1.5 -translate-y-1/2 text-muted-foreground"
          disabled={disabled}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </Button>
      </div>
      {invalid && (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {errorText}
        </p>
      )}
    </div>
  );
}

import type { TFunction } from "i18next";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { useState } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isErrorKey, translateError } from "@/shared/i18n/error-key";

type EmailFieldProps = {
  register: UseFormRegisterReturn;
  invalid: boolean;
  disabled: boolean;
  error?: string;
  autoFocus?: boolean;
};

type PasswordKind = "password" | "newPassword" | "confirmPassword";

type PasswordFieldProps = {
  register: UseFormRegisterReturn;
  invalid: boolean;
  disabled: boolean;
  autoComplete: "current-password" | "new-password";
  id?: string;
  kind?: PasswordKind;
  error?: string;
};

export function EmailField({ register, invalid, disabled, error, autoFocus }: EmailFieldProps) {
  const { t } = useTranslation("auth");
  const { t: errorsT } = useTranslation("errors");
  const errorText = error && isErrorKey(error) ? translateError(errorsT, error) : t("enterValidEmail");

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="email">{t("email")}</Label>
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
          {errorText}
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
  kind = "password",
  error,
}: PasswordFieldProps) {
  const { t } = useTranslation("auth");
  const { t: errorsT } = useTranslation("errors");
  const [visible, setVisible] = useState(false);
  const errorText = error && isErrorKey(error) ? translateError(errorsT, error) : t("passwordLength");
  const revealLabel = confirmRevealLabel(t, kind, visible);

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{t(kind)}</Label>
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
          aria-label={revealLabel}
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

function confirmRevealLabel(t: TFunction<"auth">, kind: PasswordKind, visible: boolean) {
  if (kind === "confirmPassword") {
    return visible ? t("hideConfirmPassword") : t("showConfirmPassword");
  }

  return visible ? t("hidePassword") : t("showPassword");
}

import { zodResolver } from "@hookform/resolvers/zod";
import { signUpSchema } from "@naji/schemas";
import { Eye, EyeOff, Loader2, Lock, Mail, User } from "lucide-react";
import { useState } from "react";
import { type UseFormRegisterReturn, useForm } from "react-hook-form";
import type { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type SignUpValues = z.infer<typeof signUpSchema>;

type SignUpFormProps = {
  onSubmit: (values: SignUpValues) => Promise<string | undefined>;
};

export function SignUpForm({ onSubmit }: SignUpFormProps) {
  const [formError, setFormError] = useState<string>();
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignUpValues, unknown, SignUpValues>({ resolver: zodResolver(signUpSchema) });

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

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">Email</Label>
        <div className="relative">
          <Mail className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="email"
            type="email"
            autoComplete="email"
            className="pl-9 md:pl-8"
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? "email-error" : undefined}
            {...register("email")}
            disabled={isSubmitting}
          />
        </div>
        {errors.email && (
          <p id="email-error" role="alert" className="text-xs text-destructive">
            Enter a valid email address
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">Password</Label>
        <div className="relative">
          <Lock className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            className="px-9 md:px-8"
            aria-invalid={!!errors.password}
            aria-describedby={errors.password ? "password-error" : undefined}
            {...register("password")}
            disabled={isSubmitting}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            className="absolute top-1/2 right-1.5 -translate-y-1/2 text-muted-foreground"
            disabled={isSubmitting}
            onClick={() => setShowPassword((current) => !current)}
          >
            {showPassword ? <EyeOff /> : <Eye />}
          </Button>
        </div>
        {errors.password && (
          <p id="password-error" role="alert" className="text-xs text-destructive">
            Use 8 to 128 characters
          </p>
        )}
      </div>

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

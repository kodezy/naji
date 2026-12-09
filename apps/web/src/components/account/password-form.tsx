import { zodResolver } from "@hookform/resolvers/zod";
import { changePasswordSchema } from "@naji/schemas";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/shared/auth/client";
import { useZodForm } from "@/shared/forms/use-zod-form";

const formSchema = changePasswordSchema
  .extend({ confirmPassword: z.string() })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

type PasswordValues = z.infer<typeof formSchema>;

export function PasswordForm() {
  const [formError, setFormError] = useState<string>();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useZodForm<PasswordValues>({ resolver: zodResolver(formSchema) });

  async function submit({ currentPassword, newPassword }: PasswordValues) {
    setFormError(undefined);

    const { error } = await authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true });

    if (error) {
      setFormError(error.message ?? "Could not change the password");

      return;
    }

    reset();
    toast.success("Password changed. Other sessions were signed out.");
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="flex flex-col gap-4">
      <Field id="current-password" label="Current password" error={errors.currentPassword && "Use 8 to 128 characters"}>
        <Input
          id="current-password"
          type="password"
          autoComplete="current-password"
          aria-invalid={!!errors.currentPassword}
          {...register("currentPassword")}
        />
      </Field>
      <Field id="new-password" label="New password" error={errors.newPassword && "Use 8 to 128 characters"}>
        <Input
          id="new-password"
          type="password"
          autoComplete="new-password"
          aria-invalid={!!errors.newPassword}
          {...register("newPassword")}
        />
      </Field>
      <Field id="confirm-password" label="Confirm new password" error={errors.confirmPassword?.message}>
        <Input
          id="confirm-password"
          type="password"
          autoComplete="new-password"
          aria-invalid={!!errors.confirmPassword}
          {...register("confirmPassword")}
        />
      </Field>
      {formError && (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}
      <Button type="submit" disabled={isSubmitting} className="self-start">
        Change password
      </Button>
    </form>
  );
}

type FieldProps = { id: string; label: string; error?: string | false; children: React.ReactNode };

function Field({ id, label, error, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

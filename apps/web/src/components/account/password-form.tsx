import { zodResolver } from "@hookform/resolvers/zod";
import { changePasswordSchema } from "@naji/schemas";
import { useEffect } from "react";
import { z } from "zod";

import { Field, FieldControl } from "@/components/ui/field";
import { FormDialogBody, FormDialogFooter } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { authClient } from "@/shared/auth/client";
import { AUTH_RATE_LIMITED_MESSAGE, authClientErrorMessage } from "@/shared/auth/error-message";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";
import { useZodForm } from "@/shared/forms/use-zod-form";

const formSchema = changePasswordSchema
  .extend({ confirmPassword: z.string() })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

type PasswordValues = z.infer<typeof formSchema>;

const LENGTH_HINT = "Use 8 to 128 characters";

export function PasswordForm({ onDirtyChange }: { onDirtyChange: (dirty: boolean) => void }) {
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useZodForm<PasswordValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  async function submit({ currentPassword, newPassword }: PasswordValues) {
    const { error } = await authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true });

    if (error?.code === "INVALID_PASSWORD") {
      setError("currentPassword", { type: "server", message: "The current password is wrong" }, { shouldFocus: true });

      return;
    }

    if (error) {
      const mapped = authClientErrorMessage(error, "try again.");

      notifyError(mapped === AUTH_RATE_LIMITED_MESSAGE ? mapped : `Password not changed: ${mapped}`);

      return;
    }

    reset();
    notifySuccess("Password changed. Other sessions were signed out.");
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="flex min-h-0 flex-1 flex-col">
      <FormDialogBody>
        <p className="text-sm text-muted-foreground">Changing it signs out every other session.</p>
        <Field
          htmlFor="current-password"
          label="Current password"
          error={
            errors.currentPassword?.type === "server"
              ? errors.currentPassword.message
              : errors.currentPassword && LENGTH_HINT
          }
        >
          <FieldControl>
            <Input
              id="current-password"
              type="password"
              autoComplete="current-password"
              {...register("currentPassword")}
            />
          </FieldControl>
        </Field>
        <Field htmlFor="new-password" label="New password" error={errors.newPassword && LENGTH_HINT}>
          <FieldControl>
            <Input id="new-password" type="password" autoComplete="new-password" {...register("newPassword")} />
          </FieldControl>
        </Field>
        <Field htmlFor="confirm-password" label="Confirm new password" error={errors.confirmPassword?.message}>
          <FieldControl>
            <Input id="confirm-password" type="password" autoComplete="new-password" {...register("confirmPassword")} />
          </FieldControl>
        </Field>
      </FormDialogBody>
      <FormDialogFooter submitLabel="Change password" submitting={isSubmitting} submitDisabled={!isDirty} />
    </form>
  );
}

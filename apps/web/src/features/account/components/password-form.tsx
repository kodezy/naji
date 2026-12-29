import { changePasswordSchema } from "@naji/schemas";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";

import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldControl } from "@/components/ui/field";
import { FormDialogBody, FormDialogFooter } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useConnections, useDisconnectAllApps } from "@/features/account/api/use-connections";
import { describeApiError } from "@/shared/api/describe-error";
import { authClient } from "@/shared/auth/client";
import { authClientErrorMessage } from "@/shared/auth/error-message";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";
import { useZodForm } from "@/shared/forms/use-zod-form";
import { zodResolver } from "@/shared/forms/zod-resolver";

const formSchema = changePasswordSchema
  .extend({ confirmPassword: z.string() })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "passwordsMismatch",
    params: { i18n: "passwordsMismatch" },
  });

type PasswordValues = z.infer<typeof formSchema>;

export function PasswordForm({ onDirtyChange }: { onDirtyChange: (dirty: boolean) => void }) {
  const { t } = useTranslation("account");
  const { data: apps = [] } = useConnections();
  const disconnectAll = useDisconnectAllApps();
  const [disconnectApps, setDisconnectApps] = useState(false);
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
      setError("currentPassword", { type: "server", message: "INVALID_PASSWORD" }, { shouldFocus: true });

      return;
    }

    if (error) {
      const mapped = authClientErrorMessage(error, t("tryAgain"));

      notifyError(error.status === 429 ? mapped : t("passwordNotChanged", { reason: mapped }));

      return;
    }

    reset();

    if (!disconnectApps || apps.length === 0) {
      notifySuccess(t("passwordChanged"));

      return;
    }

    try {
      await disconnectAll.mutateAsync();
      setDisconnectApps(false);
      notifySuccess(t("passwordChangedAppsDisconnected"));
    } catch (failure) {
      notifyError(t("appsNotDisconnected", { reason: describeApiError(failure) }));
    }
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="flex min-h-0 flex-1 flex-col">
      <FormDialogBody>
        <Field
          htmlFor="current-password"
          label={t("currentPassword")}
          error={
            errors.currentPassword?.type === "server"
              ? errors.currentPassword.message
              : errors.currentPassword
                ? t("passwordLength")
                : undefined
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
        <Field htmlFor="new-password" label={t("newPassword")} error={errors.newPassword && t("passwordLength")}>
          <FieldControl>
            <Input id="new-password" type="password" autoComplete="new-password" {...register("newPassword")} />
          </FieldControl>
        </Field>
        <Field htmlFor="confirm-password" label={t("confirmNewPassword")} error={errors.confirmPassword?.message}>
          <FieldControl>
            <Input id="confirm-password" type="password" autoComplete="new-password" {...register("confirmPassword")} />
          </FieldControl>
        </Field>
        {apps.length > 0 && (
          <div className="flex flex-col gap-2 rounded-lg border px-3 py-3 text-sm">
            <p id="connected-apps-notice" className="text-muted-foreground wrap-anywhere">
              {t("appsStayConnected", { apps: apps.map(({ name }) => name).join(", ") })}
            </p>
            <div className="flex items-center gap-2">
              <Checkbox
                id="disconnect-apps"
                checked={disconnectApps}
                aria-describedby="connected-apps-notice"
                onCheckedChange={(checked) => setDisconnectApps(checked === true)}
              />
              <Label htmlFor="disconnect-apps">{t("disconnectAppsToo")}</Label>
            </div>
          </div>
        )}
      </FormDialogBody>
      <FormDialogFooter submitLabel={t("changePassword")} submitting={isSubmitting} submitDisabled={!isDirty} />
    </form>
  );
}

import { displayName, PHOTO_TYPES, updateProfileNameSchema } from "@naji/schemas";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ImageUp, Trash2 } from "lucide-react";
import { type ComponentProps, useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { z } from "zod";

import { Button } from "@/components/ui/button";
import { Field, FieldControl } from "@/components/ui/field";
import { FormDialog, FormDialogBody, FormDialogFooter } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConnectedAppsPanel } from "@/features/account/components/connected-apps-panel";
import { CreatePasswordForm } from "@/features/account/components/create-password-form";
import { ExportPanel } from "@/features/account/components/export-panel";
import { PasswordForm } from "@/features/account/components/password-form";
import { UserAvatar } from "@/features/account/components/user-avatar";
import { splitDisplayName } from "@/features/account/utils/display-name";
import { fileToProfilePhoto } from "@/features/account/utils/profile-photo";
import { authClient } from "@/shared/auth/client";
import { authClientErrorMessage } from "@/shared/auth/error-message";
import { hasPasswordQueryOptions, SESSION_QUERY_KEY } from "@/shared/auth/session";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";
import { useZodForm } from "@/shared/forms/use-zod-form";
import { zodResolver } from "@/shared/forms/zod-resolver";

const STACKED_TAB = "col-start-1 row-start-1 flex min-h-0 flex-col data-[state=inactive]:invisible";

const PHOTO_ERROR_KEYS = new Set<string>([
  "photoInvalidType",
  "photoTooLarge",
  "photoCouldNotProcess",
  "photoTooComplex",
]);

type AccountUser = {
  name: string;
  email: string;
  image?: string | null;
};

type AccountDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus?: ComponentProps<typeof FormDialog>["onCloseAutoFocus"];
  user: AccountUser;
};

type NameValues = z.infer<typeof updateProfileNameSchema>;

type PhotoChange = { kind: "keep" } | { kind: "replace"; image: string } | { kind: "remove" };

type PhotoErrorKey = "photoInvalidType" | "photoTooLarge" | "photoCouldNotProcess" | "photoTooComplex";

export function AccountDialog({ open, onOpenChange, onCloseAutoFocus, user }: AccountDialogProps) {
  const { t } = useTranslation("account");
  const { data: hasPassword } = useQuery({ ...hasPasswordQueryOptions, enabled: open });
  const [dirty, setDirty] = useState({ profile: false, security: false });
  const setProfileDirty = useCallback((profile: boolean) => setDirty((current) => ({ ...current, profile })), []);
  const setSecurityDirty = useCallback((security: boolean) => setDirty((current) => ({ ...current, security })), []);

  return (
    <FormDialog
      open={open}
      title={t("title")}
      description={user.email}
      dirty={dirty.profile || dirty.security}
      onOpenChange={onOpenChange}
      onCloseAutoFocus={onCloseAutoFocus}
    >
      <Tabs defaultValue="profile" className="flex min-h-0 flex-1 flex-col gap-0">
        <div className="px-5 pt-4">
          <TabsList aria-label={t("title")} className="[&_button]:flex-auto">
            <TabsTrigger value="profile">{t("profile")}</TabsTrigger>
            <TabsTrigger value="security">{t("security")}</TabsTrigger>
            <TabsTrigger value="apps">{t("connections")}</TabsTrigger>
            <TabsTrigger value="data">{t("data")}</TabsTrigger>
          </TabsList>
        </div>
        <div className="grid min-h-0 flex-1">
          <TabsContent value="profile" forceMount className={STACKED_TAB}>
            <ProfileForm key={`${user.name}|${user.image ?? ""}`} user={user} onDirtyChange={setProfileDirty} />
          </TabsContent>
          <TabsContent value="security" forceMount className={STACKED_TAB}>
            {hasPassword === false ? (
              <CreatePasswordForm email={user.email} />
            ) : (
              <PasswordForm onDirtyChange={setSecurityDirty} />
            )}
          </TabsContent>
          <TabsContent value="apps" forceMount className={STACKED_TAB}>
            <ConnectedAppsPanel />
          </TabsContent>
          <TabsContent value="data" forceMount className={STACKED_TAB}>
            <ExportPanel email={user.email} />
          </TabsContent>
        </div>
      </Tabs>
    </FormDialog>
  );
}

type ProfileFormProps = { user: AccountUser; onDirtyChange: (dirty: boolean) => void };

function ProfileForm({ user, onDirtyChange }: ProfileFormProps) {
  const { t } = useTranslation("account");
  const queryClient = useQueryClient();
  const parts = splitDisplayName(user.name);
  const inputRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<PhotoChange>({ kind: "keep" });
  const [photoError, setPhotoError] = useState<string>();
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isDirty, isSubmitting },
  } = useZodForm<NameValues, unknown, NameValues>({
    resolver: zodResolver(updateProfileNameSchema),
    defaultValues: { firstName: parts.firstName, lastName: parts.lastName },
  });
  const shown = photo.kind === "replace" ? photo.image : photo.kind === "remove" ? null : user.image;
  const changed = isDirty || photo.kind !== "keep";
  const previewName = displayName(watch("firstName") ?? "", watch("lastName") ?? "") || user.name;

  useEffect(() => {
    onDirtyChange(changed);
  }, [changed, onDirtyChange]);

  async function onFile(file: File | undefined) {
    setPhotoError(undefined);

    if (!file) {
      return;
    }

    try {
      setPhoto({ kind: "replace", image: await fileToProfilePhoto(file) });
    } catch (error) {
      const code = error instanceof Error ? error.message : undefined;

      setPhotoError(code && isPhotoErrorKey(code) ? t(code) : t("couldNotReadImage"));
    }
  }

  function removePhoto() {
    setPhotoError(undefined);
    setPhoto({ kind: "remove" });

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  async function submit({ firstName, lastName }: NameValues) {
    const { error } = await authClient.updateUser({
      ...(isDirty && { name: displayName(firstName, lastName) }),
      ...(photo.kind === "replace" && { image: photo.image }),
      ...(photo.kind === "remove" && { image: "" }),
    });

    if (error) {
      notifyError(t("profileNotSaved", { reason: authClientErrorMessage(error, t("tryAgain")) }));

      return;
    }

    await queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
    notifySuccess(t("profileUpdated"));
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="flex min-h-0 flex-1 flex-col">
      <FormDialogBody className="gap-5">
        <div className="flex items-center gap-4">
          <UserAvatar name={previewName} image={shown} className="size-16 border text-lg" />
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap gap-2">
              <input
                ref={inputRef}
                id="profile-photo"
                type="file"
                accept={PHOTO_TYPES.join(",")}
                aria-label={t("profilePhoto")}
                aria-describedby="profile-photo-hint"
                className="sr-only"
                onChange={(event) => void onFile(event.target.files?.[0])}
              />
              <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
                <ImageUp />
                {shown ? t("changePhoto") : t("choosePhoto")}
              </Button>
              {shown && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={t("removePhoto")}
                  className="text-muted-foreground hover:text-destructive"
                  onClick={removePhoto}
                >
                  <Trash2 />
                  {t("remove")}
                </Button>
              )}
            </div>
            {photoError ? (
              <p role="alert" className="text-xs text-destructive">
                {photoError}
              </p>
            ) : (
              <p id="profile-photo-hint" className="text-xs text-muted-foreground">
                {t("photoHint")}
              </p>
            )}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("firstName")} htmlFor="account-first-name" error={errors.firstName && t("enterName")}>
            <FieldControl>
              <Input id="account-first-name" autoComplete="given-name" {...register("firstName")} />
            </FieldControl>
          </Field>
          <Field label={t("lastName")} htmlFor="account-last-name" error={errors.lastName && t("enterName")}>
            <FieldControl>
              <Input id="account-last-name" autoComplete="family-name" {...register("lastName")} />
            </FieldControl>
          </Field>
        </div>
      </FormDialogBody>
      <FormDialogFooter submitLabel={t("saveChanges")} submitting={isSubmitting} submitDisabled={!changed} />
    </form>
  );
}

function isPhotoErrorKey(value: string): value is PhotoErrorKey {
  return PHOTO_ERROR_KEYS.has(value);
}

import { zodResolver } from "@hookform/resolvers/zod";
import { displayName, updateProfileNameSchema } from "@naji/schemas";
import { useQueryClient } from "@tanstack/react-query";
import { ImageUp, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { z } from "zod";

import { PasswordForm } from "@/components/account/password-form";
import { UserAvatar } from "@/components/layout/user-avatar";
import { Button } from "@/components/ui/button";
import { Field, FieldControl } from "@/components/ui/field";
import { FormDialog, FormDialogBody, FormDialogFooter } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { authClient } from "@/shared/auth/client";
import { splitDisplayName } from "@/shared/auth/display-name";
import { fileToProfilePhoto } from "@/shared/auth/profile-photo";
import { SESSION_QUERY_KEY } from "@/shared/auth/session";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";
import { useZodForm } from "@/shared/forms/use-zod-form";

type AccountUser = {
  name: string;
  email: string;
  image?: string | null;
};

type AccountDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: AccountUser;
};

type NameValues = z.infer<typeof updateProfileNameSchema>;

type PhotoChange = { kind: "keep" } | { kind: "replace"; image: string } | { kind: "remove" };

const STACKED_TAB = "col-start-1 row-start-1 flex min-h-0 flex-col data-[state=inactive]:invisible";

export function AccountDialog({ open, onOpenChange, user }: AccountDialogProps) {
  const [dirty, setDirty] = useState({ profile: false, security: false });
  const setProfileDirty = useCallback((profile: boolean) => setDirty((current) => ({ ...current, profile })), []);
  const setSecurityDirty = useCallback((security: boolean) => setDirty((current) => ({ ...current, security })), []);

  return (
    <FormDialog
      open={open}
      title="Account"
      description={user.email}
      dirty={dirty.profile || dirty.security}
      onOpenChange={onOpenChange}
    >
      <Tabs defaultValue="profile" className="flex min-h-0 flex-1 flex-col gap-0">
        <div className="px-5 pt-4">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="profile">Profile</TabsTrigger>
            <TabsTrigger value="security">Security</TabsTrigger>
          </TabsList>
        </div>
        <div className="grid min-h-0 flex-1">
          <TabsContent value="profile" forceMount className={STACKED_TAB}>
            <ProfileForm key={`${user.name}|${user.image ?? ""}`} user={user} onDirtyChange={setProfileDirty} />
          </TabsContent>
          <TabsContent value="security" forceMount className={STACKED_TAB}>
            <PasswordForm onDirtyChange={setSecurityDirty} />
          </TabsContent>
        </div>
      </Tabs>
    </FormDialog>
  );
}

type ProfileFormProps = { user: AccountUser; onDirtyChange: (dirty: boolean) => void };

function ProfileForm({ user, onDirtyChange }: ProfileFormProps) {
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
      setPhotoError(error instanceof Error ? error.message : "Could not read the image");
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
      notifyError(`Profile not saved: ${error.message ?? "try again."}`);

      return;
    }

    await queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
    notifySuccess("Profile updated");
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
                accept="image/jpeg,image/png,image/webp"
                aria-label="Profile photo"
                aria-describedby="profile-photo-hint"
                className="sr-only"
                onChange={(event) => void onFile(event.target.files?.[0])}
              />
              <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
                <ImageUp />
                {shown ? "Change photo" : "Choose photo"}
              </Button>
              {shown && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label="Remove photo"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={removePhoto}
                >
                  <Trash2 />
                  Remove
                </Button>
              )}
            </div>
            {photoError ? (
              <p role="alert" className="text-xs text-destructive">
                {photoError}
              </p>
            ) : (
              <p id="profile-photo-hint" className="text-xs text-muted-foreground">
                JPG, PNG, or WEBP. Shown in the sidebar.
              </p>
            )}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="First name" htmlFor="account-first-name" error={errors.firstName && "Enter a name"}>
            <FieldControl>
              <Input id="account-first-name" autoComplete="given-name" {...register("firstName")} />
            </FieldControl>
          </Field>
          <Field label="Last name" htmlFor="account-last-name" error={errors.lastName && "Enter a name"}>
            <FieldControl>
              <Input id="account-last-name" autoComplete="family-name" {...register("lastName")} />
            </FieldControl>
          </Field>
        </div>
      </FormDialogBody>
      <FormDialogFooter submitLabel="Save changes" submitting={isSubmitting} submitDisabled={!changed} />
    </form>
  );
}

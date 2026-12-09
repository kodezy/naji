import { zodResolver } from "@hookform/resolvers/zod";
import { displayName, updateProfileNameSchema } from "@naji/schemas";
import { useRef, useState } from "react";
import { toast } from "sonner";
import type { z } from "zod";

import { PasswordForm } from "@/components/account/password-form";
import { UserAvatar } from "@/components/layout/user-avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { authClient } from "@/shared/auth/client";
import { splitDisplayName } from "@/shared/auth/display-name";
import { fileToProfilePhoto } from "@/shared/auth/profile-photo";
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

export function AccountDialog({ open, onOpenChange, user }: AccountDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Account</DialogTitle>
          <DialogDescription>{user.email}</DialogDescription>
        </DialogHeader>
        <ProfilePhoto user={user} />
        <Separator />
        <NameForm key={user.name} user={user} />
        <Separator />
        <PasswordForm />
      </DialogContent>
    </Dialog>
  );
}

function ProfilePhoto({ user }: { user: AccountUser }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string>();
  const [photoError, setPhotoError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const shown = preview ?? user.image;

  async function onFile(file: File | undefined) {
    setPhotoError(undefined);

    if (!file) {
      return;
    }

    try {
      setPreview(await fileToProfilePhoto(file));
    } catch (error) {
      setPreview(undefined);
      setPhotoError(error instanceof Error ? error.message : "Could not read the image");
    }
  }

  async function savePhoto() {
    if (!preview) {
      return;
    }

    setBusy(true);
    setPhotoError(undefined);

    const { error } = await authClient.updateUser({ image: preview });

    setBusy(false);

    if (error) {
      setPhotoError(error.message ?? "Could not save the photo");

      return;
    }

    setPreview(undefined);
    toast.success("Photo updated");
  }

  async function removePhoto() {
    setBusy(true);
    setPhotoError(undefined);

    const { error } = await authClient.updateUser({ image: "" });

    setBusy(false);

    if (error) {
      setPhotoError(error.message ?? "Could not remove the photo");

      return;
    }

    setPreview(undefined);

    if (inputRef.current) {
      inputRef.current.value = "";
    }

    toast.success("Photo removed");
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <UserAvatar name={user.name} image={shown} className="size-12 text-sm" />
        <div className="flex flex-wrap gap-2">
          <input
            ref={inputRef}
            id="profile-photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label="Profile photo"
            className="sr-only"
            onChange={(event) => void onFile(event.target.files?.[0])}
          />
          <Button type="button" variant="outline" onClick={() => inputRef.current?.click()}>
            Choose photo
          </Button>
          {preview && (
            <Button type="button" disabled={busy} onClick={() => void savePhoto()}>
              Save photo
            </Button>
          )}
          {user.image && !preview && (
            <Button type="button" variant="outline" disabled={busy} onClick={() => void removePhoto()}>
              Remove photo
            </Button>
          )}
        </div>
      </div>
      {photoError && (
        <p role="alert" className="text-sm text-destructive">
          {photoError}
        </p>
      )}
    </div>
  );
}

function NameForm({ user }: { user: AccountUser }) {
  const parts = splitDisplayName(user.name);
  const [formError, setFormError] = useState<string>();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useZodForm<NameValues, unknown, NameValues>({
    resolver: zodResolver(updateProfileNameSchema),
    defaultValues: { firstName: parts.firstName, lastName: parts.lastName },
  });

  async function submit({ firstName, lastName }: NameValues) {
    setFormError(undefined);

    const { error } = await authClient.updateUser({ name: displayName(firstName, lastName) });

    if (error) {
      setFormError(error.message ?? "Could not save the name");

      return;
    }

    toast.success("Name updated");
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="account-first-name">First name</Label>
          <Input
            id="account-first-name"
            autoComplete="given-name"
            aria-invalid={!!errors.firstName}
            {...register("firstName")}
          />
          {errors.firstName && (
            <p role="alert" className="text-xs text-destructive">
              Enter a name
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="account-last-name">Last name</Label>
          <Input
            id="account-last-name"
            autoComplete="family-name"
            aria-invalid={!!errors.lastName}
            {...register("lastName")}
          />
          {errors.lastName && (
            <p role="alert" className="text-xs text-destructive">
              Enter a name
            </p>
          )}
        </div>
      </div>
      {formError && (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}
      <Button type="submit" disabled={isSubmitting} className="self-start">
        Save name
      </Button>
    </form>
  );
}

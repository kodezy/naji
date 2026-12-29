import {
  type CommunitySummary,
  communityIconSchema,
  DEFAULT_COMMUNITY_ICON,
  LINK_MAX_LENGTH,
  linkSchema,
  NAME_MAX_LENGTH,
  NOTE_MAX_LENGTH,
  type UpdateCommunityInput,
} from "@naji/schemas";
import { useEffect, useState } from "react";
import { Controller } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";

import { Field, FieldControl } from "@/components/ui/field";
import { FormDialog, FormDialogBody, FormDialogFooter } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { CommunityIconPicker } from "@/features/communities/components/community-icon-picker";
import { CustomerPicker } from "@/features/communities/components/customer-picker";
import { describeApiError, isDuplicateName } from "@/shared/api/describe-error";
import { useCreateCollectionItem, useUpdateCollectionItem } from "@/shared/api/use-collection-mutations";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";
import { useZodForm } from "@/shared/forms/use-zod-form";
import { zodResolver } from "@/shared/forms/zod-resolver";

const formSchema = z.object({
  name: z
    .string()
    .trim()
    .refine((value) => value.length >= 1, { message: "Enter a name", params: { i18n: "enterName" } })
    .refine((value) => value.length <= NAME_MAX_LENGTH, {
      message: "Use at most 100 characters",
      params: { i18n: "nameTooLong" },
    }),
  icon: communityIconSchema,
  link: z
    .string()
    .trim()
    .refine((value) => value === "" || linkSchema.safeParse(value).success, {
      message: "Enter a link that starts with http:// or https://",
      params: { i18n: "enterValidLink" },
    }),
  note: z
    .string()
    .trim()
    .refine((value) => value.length <= NOTE_MAX_LENGTH, {
      message: "Use at most 500 characters",
      params: { i18n: "noteTooLong" },
    }),
  customerIds: z.array(z.string()),
});

type CommunityValues = z.infer<typeof formSchema>;

type CommunityFormProps = { community?: CommunitySummary; open: boolean; onOpenChange: (open: boolean) => void };

export function CommunityForm({ community, open, onOpenChange }: CommunityFormProps) {
  const { t } = useTranslation("communities");
  const [dirty, setDirty] = useState(false);

  function close(next: boolean) {
    setDirty(false);
    onOpenChange(next);
  }

  return (
    <FormDialog
      open={open}
      dirty={dirty}
      title={community ? t("edit") : t("new")}
      description={t("description")}
      hideDescription
      onOpenChange={close}
    >
      <CommunityFields community={community} onDirtyChange={setDirty} onDone={() => close(false)} />
    </FormDialog>
  );
}

type CommunityFieldsProps = {
  community?: CommunitySummary;
  onDirtyChange: (dirty: boolean) => void;
  onDone: () => void;
};

function CommunityFields({ community, onDirtyChange, onDone }: CommunityFieldsProps) {
  const { t } = useTranslation("communities");
  const create = useCreateCollectionItem("communities");
  const update = useUpdateCollectionItem("communities");
  const [nameError, setNameError] = useState<string>();
  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
  } = useZodForm<CommunityValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: community?.name ?? "",
      icon: community?.icon ?? DEFAULT_COMMUNITY_ICON,
      link: community?.link ?? "",
      note: community?.note ?? "",
      customerIds: community?.members.map(({ id }) => id) ?? [],
    },
  });

  useEffect(() => {
    onDirtyChange(isDirty);

    return () => onDirtyChange(false);
  }, [isDirty, onDirtyChange]);

  async function submit({ name, icon, link, note, customerIds }: CommunityValues) {
    setNameError(undefined);

    try {
      if (community) {
        const body: UpdateCommunityInput = { name, icon, link: link || null, note: note || null };

        if (
          customerIds.length !== community.members.length ||
          customerIds.some((id) => !community.members.some((member) => member.id === id))
        ) {
          body.customerIds = customerIds;
        }

        await update.mutateAsync({ id: community.id, body });
        notifySuccess(t("changesSaved"));
      } else {
        await create.mutateAsync({
          name,
          icon,
          ...(link && { link }),
          ...(note && { note }),
          ...(customerIds.length > 0 && { customerIds }),
        });
        notifySuccess(t("created"));
      }

      onDone();
    } catch (failure) {
      if (isDuplicateName(failure)) {
        setNameError(describeApiError(failure));
      } else {
        notifyError(describeApiError(failure));
      }
    }
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="flex min-h-0 flex-1 flex-col">
      <FormDialogBody>
        <Field label={t("name")} htmlFor="community-name" error={errors.name?.message ?? nameError}>
          <div className="relative">
            <div className="absolute top-1/2 left-1 z-10 -translate-y-1/2">
              <Controller
                control={control}
                name="icon"
                render={({ field }) => (
                  <CommunityIconPicker
                    value={field.value}
                    label={t("icon")}
                    variant="ghost"
                    className="size-8 md:size-7"
                    onChange={field.onChange}
                  />
                )}
              />
            </div>
            <FieldControl>
              <Input id="community-name" autoComplete="off" className="pl-10 md:pl-9" {...register("name")} />
            </FieldControl>
          </div>
        </Field>
        <Field label={t("link")} htmlFor="community-link" error={errors.link?.message}>
          <FieldControl>
            <Input
              id="community-link"
              type="url"
              inputMode="url"
              autoComplete="off"
              maxLength={LINK_MAX_LENGTH}
              placeholder="https://"
              {...register("link")}
            />
          </FieldControl>
        </Field>
        <Field label={t("note")} htmlFor="community-note" error={errors.note?.message}>
          <FieldControl>
            <Input id="community-note" autoComplete="off" {...register("note")} />
          </FieldControl>
        </Field>
        <Controller
          control={control}
          name="customerIds"
          render={({ field }) => <CustomerPicker value={field.value} onChange={field.onChange} />}
        />
      </FormDialogBody>
      <FormDialogFooter submitting={isSubmitting} submitLabel={community ? t("saveChanges") : t("create")} />
    </form>
  );
}

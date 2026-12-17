import {
  COMMUNITY_NETWORK_ICONS,
  COMMUNITY_NETWORKS,
  type CommunityIcon,
  type CommunityNetwork,
  type CommunitySummary,
  communityIconSchema,
  communityNetworkSchema,
  LINK_MAX_LENGTH,
  linkSchema,
  NAME_MAX_LENGTH,
  NOTE_MAX_LENGTH,
} from "@naji/schemas";
import { useEffect, useState } from "react";
import { Controller } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";

import { CommunityIconPicker } from "@/components/communities/community-icon-picker";
import { CustomerPicker } from "@/components/customers/customer-picker";
import { Field, FieldControl } from "@/components/ui/field";
import { FormDialog, FormDialogBody, FormDialogFooter } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCreateCatalogItem, useUpdateCatalogItem } from "@/hooks/use-catalog-mutations";
import { describeApiError, isDuplicateName } from "@/shared/api/describe-error";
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
  network: communityNetworkSchema,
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
  const create = useCreateCatalogItem("communities");
  const update = useUpdateCatalogItem("communities");
  const [nameError, setNameError] = useState<string>();
  const {
    control,
    register,
    handleSubmit,
    getValues,
    setValue,
    formState: { errors, isSubmitting, isDirty },
  } = useZodForm<CommunityValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: community?.name ?? "",
      network: community?.network ?? "WHATSAPP",
      icon: community?.icon ?? COMMUNITY_NETWORK_ICONS.WHATSAPP,
      link: community?.link ?? "",
      note: community?.note ?? "",
      customerIds: community?.members.map(({ id }) => id) ?? [],
    },
  });

  useEffect(() => {
    onDirtyChange(isDirty);

    return () => onDirtyChange(false);
  }, [isDirty, onDirtyChange]);

  function changeNetwork(next: CommunityNetwork, onChange: (network: CommunityNetwork) => void) {
    const { network, icon } = getValues();

    if (icon === COMMUNITY_NETWORK_ICONS[network]) {
      setValue("icon", COMMUNITY_NETWORK_ICONS[next], { shouldDirty: true });
    }

    onChange(next);
  }

  async function submit({ name, network, icon, link, note, customerIds }: CommunityValues) {
    setNameError(undefined);

    try {
      if (community) {
        const body: Record<string, unknown> = { name, network, icon, link: link || null, note: note || null };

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
          network,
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
                    value={field.value as CommunityIcon}
                    label={t("icon")}
                    variant="ghost"
                    className="size-8 md:size-7"
                    onChange={(icon) => setValue("icon", icon, { shouldDirty: true })}
                  />
                )}
              />
            </div>
            <FieldControl>
              <Input id="community-name" autoComplete="off" className="pl-10 md:pl-9" {...register("name")} />
            </FieldControl>
          </div>
        </Field>
        <Field label={t("network")} htmlFor="community-network">
          <Controller
            control={control}
            name="network"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={(next) => changeNetwork(communityNetworkSchema.parse(next), field.onChange)}
              >
                <FieldControl>
                  <SelectTrigger id="community-network" ref={field.ref} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                </FieldControl>
                <SelectContent>
                  {COMMUNITY_NETWORKS.map((network) => (
                    <SelectItem key={network} value={network}>
                      {t(`networks.${network}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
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

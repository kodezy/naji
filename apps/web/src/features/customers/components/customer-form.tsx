import { type Customer, NAME_MAX_LENGTH, phoneSchema, type UpdateCustomerInput } from "@naji/schemas";
import { useEffect, useState } from "react";
import { Controller } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";

import { Field, FieldControl } from "@/components/ui/field";
import { FormDialog, FormDialogBody, FormDialogFooter } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { CommunityPicker } from "@/features/communities/components/community-picker";
import { PhoneField } from "@/features/customers/components/phone-field";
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
  phone: z
    .string()
    .trim()
    .refine((value) => value === "" || phoneSchema.safeParse(value).success, {
      message: "Enter a valid phone number",
      params: { i18n: "enterValidPhone" },
    }),
  communityIds: z.array(z.string()),
});

type CustomerValues = z.infer<typeof formSchema>;

type CustomerFormProps = {
  customer?: Customer;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function CustomerForm({ customer, open, onOpenChange }: CustomerFormProps) {
  const { t } = useTranslation("customers");
  const [dirty, setDirty] = useState(false);

  function close(next: boolean) {
    setDirty(false);
    onOpenChange(next);
  }

  return (
    <FormDialog
      open={open}
      dirty={dirty}
      title={customer ? t("edit") : t("new")}
      description={t("description")}
      hideDescription
      onOpenChange={close}
    >
      <CustomerFields customer={customer} onDirtyChange={setDirty} onDone={() => close(false)} />
    </FormDialog>
  );
}

type CustomerFieldsProps = { customer?: Customer; onDirtyChange: (dirty: boolean) => void; onDone: () => void };

function CustomerFields({ customer, onDirtyChange, onDone }: CustomerFieldsProps) {
  const { t } = useTranslation("customers");
  const create = useCreateCollectionItem("customers");
  const update = useUpdateCollectionItem("customers");
  const [nameError, setNameError] = useState<string>();
  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty, dirtyFields },
  } = useZodForm<CustomerValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: customer?.name ?? "",
      phone: customer?.phone ?? "",
      communityIds: customer?.communities.map(({ id }) => id) ?? [],
    },
  });

  useEffect(() => {
    onDirtyChange(isDirty);

    return () => onDirtyChange(false);
  }, [isDirty, onDirtyChange]);

  async function submit({ name, phone, communityIds }: CustomerValues) {
    setNameError(undefined);

    try {
      if (customer) {
        const body: UpdateCustomerInput = { name };

        if (dirtyFields.phone) {
          body.phone = phone || null;
        }

        if (
          communityIds.length !== customer.communities.length ||
          communityIds.some((id) => !customer.communities.some((entry) => entry.id === id))
        ) {
          body.communityIds = communityIds;
        }

        await update.mutateAsync({ id: customer.id, body });
        notifySuccess(t("changesSaved"));
      } else {
        await create.mutateAsync({
          name,
          ...(phone && { phone }),
          ...(communityIds.length > 0 && { communityIds }),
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
        <Field label={t("name")} htmlFor="customer-name" error={errors.name?.message ?? nameError}>
          <FieldControl>
            <Input id="customer-name" autoComplete="off" {...register("name")} />
          </FieldControl>
        </Field>
        <Field label={t("phone")} htmlFor="customer-phone" error={errors.phone?.message}>
          <Controller
            control={control}
            name="phone"
            render={({ field }) => (
              <FieldControl>
                <PhoneField id="customer-phone" value={field.value} onBlur={field.onBlur} onChange={field.onChange} />
              </FieldControl>
            )}
          />
        </Field>
        <Controller
          control={control}
          name="communityIds"
          render={({ field }) => <CommunityPicker value={field.value} onChange={field.onChange} />}
        />
      </FormDialogBody>
      <FormDialogFooter submitting={isSubmitting} submitLabel={customer ? t("saveChanges") : t("create")} />
    </form>
  );
}

import { zodResolver } from "@hookform/resolvers/zod";
import type { Customer } from "@naji/schemas";
import { useState } from "react";
import { z } from "zod";

import { describeCatalogError } from "@/components/catalog/catalog-error";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCreateCatalogItem, useUpdateCatalogItem } from "@/hooks/use-catalog-mutations";
import { useZodForm } from "@/shared/forms/use-zod-form";

const formSchema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(100, "Use at most 100 characters"),
  phone: z.string().trim().max(30, "Use at most 30 characters"),
});

type CustomerValues = z.infer<typeof formSchema>;

type CustomerFormProps = {
  customer?: Customer;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function CustomerForm({ customer, open, onOpenChange }: CustomerFormProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <CustomerFields customer={customer} onDone={() => onOpenChange(false)} onCancel={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

type CustomerFieldsProps = { customer?: Customer; onDone: () => void; onCancel: () => void };

function CustomerFields({ customer, onDone, onCancel }: CustomerFieldsProps) {
  const create = useCreateCatalogItem("customers");
  const update = useUpdateCatalogItem("customers");
  const [formError, setFormError] = useState<string>();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useZodForm<CustomerValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: customer?.name ?? "", phone: customer?.phone ?? "" },
  });

  async function submit({ name, phone }: CustomerValues) {
    setFormError(undefined);

    try {
      if (customer) {
        await update.mutateAsync({ id: customer.id, body: { name, phone: phone || null } });
      } else {
        await create.mutateAsync(phone ? { name, phone } : { name });
      }

      onDone();
    } catch (failure) {
      setFormError(describeCatalogError(failure, "customer"));
    }
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>{customer ? "Edit customer" : "New customer"}</DialogTitle>
        <DialogDescription>A customer is optional on a transaction. Only the name is required.</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="customer-name">Name</Label>
        <Input id="customer-name" autoComplete="off" aria-invalid={!!errors.name} {...register("name")} />
        {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="customer-phone">Phone</Label>
        <Input
          id="customer-phone"
          autoComplete="off"
          placeholder="Optional"
          aria-invalid={!!errors.phone}
          {...register("phone")}
        />
        {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
      </div>
      {formError && (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {customer ? "Save changes" : "Create customer"}
        </Button>
      </DialogFooter>
    </form>
  );
}

import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { MultiPicker } from "@/features/communities/components/multi-picker";
import { useRefetchOnFocus } from "@/features/communities/hooks/use-refetch-on-focus";
import { useCustomers } from "@/shared/api/use-collections";

type CustomerPickerProps = { value: string[]; onChange: (ids: string[]) => void };

export function CustomerPicker({ value, onChange }: CustomerPickerProps) {
  const { t } = useTranslation("communities");
  const customers = useCustomers();
  const options = (customers.data ?? []).map(({ id, name }) => ({ id, name }));

  const none = customers.data?.length === 0;

  useRefetchOnFocus(none, customers.refetch);

  return (
    <MultiPicker
      label={t("customerPickerLabel")}
      noneLabel={t("customerPickerNone")}
      searchLabel={t("customerPickerSearch")}
      clearLabel={t("customerPickerClear")}
      summary={value.length > 0 ? t("customerPickerSelected", { count: value.length }) : undefined}
      empty={
        none ? (
          <p className="text-sm text-muted-foreground">
            {t("customerPickerEmpty")}{" "}
            <Link
              to="/customers"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-foreground"
            >
              {t("customerPickerEmptyLink")}
            </Link>
          </p>
        ) : undefined
      }
      removeLabel={(name) => t("removeCustomer", { name })}
      options={options}
      value={value}
      onChange={onChange}
    />
  );
}

import { useTranslation } from "react-i18next";

import { DEFAULT_SERVICE_VIEW, ServicesToolbar } from "@/components/transactions/services-toolbar";
import { TransactionsView } from "@/components/transactions/transactions-view";
import { CreateButton } from "@/components/ui/create-button";
import { useFilters } from "@/hooks/use-filters";

export function ServicesPage() {
  const { t } = useTranslation("layout");
  const { t: trade } = useTranslation("transactions");
  const { search } = useFilters();
  const view = search.status ?? DEFAULT_SERVICE_VIEW;

  return (
    <TransactionsView
      title={t("nav.services")}
      layout="services"
      recordKind="SERVICE"
      status={view === "ALL" ? undefined : view}
      newKind="SERVICE"
      emptyCopy={{
        title: trade(`emptyServices.${view}`),
        hint: trade("emptyServicesHint"),
        filtered: trade("noMatchesServices"),
        newLabel: trade("newService"),
      }}
      toolbar={<ServicesToolbar />}
      action={(open) => <CreateButton label={trade("newService")} compact onClick={open} />}
    />
  );
}

import { useTranslation } from "react-i18next";

import { CreateButton } from "@/components/ui/create-button";
import { ServicesSummary } from "@/features/transactions/list/components/services-summary";
import {
  DEFAULT_SERVICE_VIEW,
  ServicesTabs,
  ServicesToolbar,
} from "@/features/transactions/list/components/services-toolbar";
import { TransactionsView } from "@/features/transactions/list/components/transactions-view";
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
      summary={<ServicesSummary />}
      tabs={<ServicesTabs />}
      action={(open) => <CreateButton label={trade("newService")} compact onClick={open} />}
    />
  );
}

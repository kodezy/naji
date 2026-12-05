import { createFileRoute } from "@tanstack/react-router";

import { PageHeader } from "@/components/layout/page-header";

export const Route = createFileRoute("/_app/transactions")({
  component: () => <PageHeader title="Transactions" />,
});

import { createFileRoute } from "@tanstack/react-router";

import { CreditsPage } from "@/pages/credits";

export const Route = createFileRoute("/credits")({ component: CreditsPage });

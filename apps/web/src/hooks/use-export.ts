import { EXPORT_OUTCOMES, type ExportOutcome, exportCookieName } from "@naji/schemas";
import { useIsMutating, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { notifyError } from "@/shared/feedback/notify";
import { getLocale } from "@/shared/i18n/store";
import { randomUuid } from "@/shared/id/random-uuid";

const EXPORT_MUTATION_KEY = ["export"] as const;
const OUTCOME_POLL_MS = 500;
const OUTCOME_TIMEOUT_MS = 3 * 60_000;

export function useExport() {
  const { t } = useTranslation("account");
  const queryClient = useQueryClient();
  const preparing = useIsMutating({ mutationKey: EXPORT_MUTATION_KEY }) > 0;
  const { mutate } = useMutation({
    mutationKey: EXPORT_MUTATION_KEY,
    mutationFn: startDownload,
    onSuccess: (outcome) => {
      if (outcome !== "started") {
        notifyError(t(outcome === "busy" ? "dataBusy" : "dataFailed"));
      }
    },
  });

  function exportData() {
    if (queryClient.isMutating({ mutationKey: EXPORT_MUTATION_KEY }) === 0) {
      mutate();
    }
  }

  return { preparing, exportData };
}

function startDownload(): Promise<ExportOutcome> {
  const ticket = randomUuid();
  const frame = document.createElement("iframe");

  frame.hidden = true;
  frame.src = `/api/export?${new URLSearchParams({ locale: getLocale(), ticket })}`;

  return new Promise((resolve) => {
    const finish = (outcome: ExportOutcome) => {
      clearInterval(poll);
      clearTimeout(deadline);
      frame.remove();
      resolve(outcome);
    };
    const poll = setInterval(() => {
      const outcome = readOutcome(ticket);

      if (outcome) {
        finish(outcome);
      }
    }, OUTCOME_POLL_MS);
    const deadline = setTimeout(() => finish("failed"), OUTCOME_TIMEOUT_MS);

    document.body.append(frame);
    frame.addEventListener("load", () => finish(readOutcome(ticket) ?? "failed"));
  });
}

function readOutcome(ticket: string): ExportOutcome | undefined {
  const prefix = `${exportCookieName(ticket)}=`;
  const value = document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith(prefix))
    ?.slice(prefix.length);

  return EXPORT_OUTCOMES.find((outcome) => outcome === value);
}

import type { McpLevel } from "@naji/schemas";
import { useQuery } from "@tanstack/react-query";
import { Check, Loader2, TriangleAlert } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { EmptyFrame } from "@/components/ui/empty-frame";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthCard } from "@/features/auth/components/auth-card";
import {
  authorizationRedirect,
  grantedScopes,
  type OAuthRequest,
  readOAuthRequest,
} from "@/features/auth/utils/oauth-request";
import { authClient } from "@/shared/auth/client";
import { authClientErrorMessage } from "@/shared/auth/error-message";
import { cn } from "@/shared/cn";
import { notifyError } from "@/shared/feedback/notify";

const CLOSE_HINT_DELAY_MS = 3000;

const LEVEL_KEYS = {
  read: { label: "levelRead", hint: "levelReadHint" },
  write: { label: "levelWrite", hint: "levelWriteHint" },
  delete: { label: "levelDelete", hint: "levelDeleteHint" },
} as const satisfies Record<McpLevel, { label: string; hint: string }>;

type ConnectPageProps = {
  search: string;
  email: string;
  onNavigate: (url: string) => void;
  onNotYou: () => void;
  onOpenNaji: () => void;
};

type Outcome = "allowed" | "denied";

export function ConnectPage({ search, email, onNavigate, onNotYou, onOpenNaji }: ConnectPageProps) {
  const { t } = useTranslation("connect");
  const parsed = readOAuthRequest(search);
  const clientId = parsed.status === "ok" ? parsed.request.clientId : "";
  const client = useQuery({
    queryKey: ["oauth-client", clientId],
    enabled: parsed.status === "ok",
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
    queryFn: async () => {
      const { data, error } = await authClient.oauth2.publicClient({ query: { client_id: clientId } });

      if (error || !data) {
        throw new Error(error?.message ?? "Unknown app");
      }

      return data.client_name?.trim() || undefined;
    },
  });
  const [expired, setExpired] = useState(false);

  if (parsed.status === "invalid" || client.isError || expired) {
    return <ExpiredFrame app={client.data} onOpenNaji={onOpenNaji} />;
  }

  if (client.isPending) {
    return <LoadingCard />;
  }

  return (
    <ConsentCard
      request={parsed.request}
      app={client.data ?? t("appFallback")}
      email={email}
      onNavigate={onNavigate}
      onNotYou={onNotYou}
      onExpired={() => setExpired(true)}
    />
  );
}

function LoadingCard() {
  const { t } = useTranslation("connect");

  return (
    <AuthCard homeLink={false} title={t("titleUnknown")} description={<Skeleton className="h-4 w-40" />} footer={null}>
      <div role="status" aria-label={t("loadingApp")} className="flex flex-col gap-3">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-8 w-full" />
      </div>
    </AuthCard>
  );
}

type ConsentCardProps = {
  request: OAuthRequest;
  app: string;
  email: string;
  onNavigate: (url: string) => void;
  onNotYou: () => void;
  onExpired: () => void;
};

function ConsentCard({ request, app, email, onNavigate, onNotYou, onExpired }: ConsentCardProps) {
  const { t } = useTranslation("connect");
  const groupLabelId = useId();
  const warningId = useId();
  const [level, setLevel] = useState<McpLevel>(request.defaultLevel);
  const [submitting, setSubmitting] = useState<Outcome>();
  const [outcome, setOutcome] = useState<Outcome>();
  const [showCloseHint, setShowCloseHint] = useState(false);
  const defaultRadio = useRef<HTMLInputElement>(null);

  useEffect(() => {
    defaultRadio.current?.focus();
  }, []);

  useEffect(() => {
    if (!outcome) {
      return;
    }

    const timer = setTimeout(() => setShowCloseHint(true), CLOSE_HINT_DELAY_MS);

    return () => clearTimeout(timer);
  }, [outcome]);

  async function decide(decision: Outcome) {
    if (submitting) {
      return;
    }

    setSubmitting(decision);

    const { data, error } = await authClient.oauth2.consent({
      accept: decision === "allowed",
      ...(decision === "allowed" && { scope: grantedScopes(level, request.offlineAccess) }),
    });
    const url = authorizationRedirect(data);

    if (error || !url) {
      setSubmitting(undefined);

      if (error?.status === 400 || error?.status === 401) {
        onExpired();

        return;
      }

      notifyError(t("submitFailed", { reason: error ? authClientErrorMessage(error, t("tryAgain")) : t("tryAgain") }));

      return;
    }

    setOutcome(decision);
    onNavigate(url);
  }

  if (outcome) {
    return (
      <AuthCard
        homeLink={false}
        centered
        title={outcome === "allowed" ? t("returning", { app }) : t("notGranted")}
        description={showCloseHint ? t("closeWindow") : <Loader2 aria-hidden className="size-4 animate-spin" />}
        footer={null}
      />
    );
  }

  return (
    <AuthCard
      homeLink={false}
      title={t("title", { app })}
      description={
        <span className="flex flex-col gap-1">
          <span>
            {email} ·{" "}
            <button type="button" className="underline underline-offset-4 hover:text-foreground" onClick={onNotYou}>
              {t("notYou")}
            </button>
          </span>
          <span>{t("returnsTo", { host: request.redirectHost })}</span>
        </span>
      }
      footer={null}
    >
      <div className="flex flex-col gap-4">
        <div role="radiogroup" aria-labelledby={groupLabelId} className="divide-y rounded-md border">
          <span id={groupLabelId} className="sr-only">
            {t("accessLabel", { app })}
          </span>
          {request.levels.map((option) => (
            <label
              key={option}
              className={cn(
                "flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 transition-colors first-of-type:rounded-t-md last:rounded-b-md",
                "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-inset",
                level === option ? "bg-accent" : "hover:bg-muted/40",
              )}
            >
              <input
                type="radio"
                name="level"
                value={option}
                aria-labelledby={`${groupLabelId}-${option}`}
                aria-describedby={cn(
                  `${groupLabelId}-${option}-hint`,
                  option === "delete" && level === "delete" && warningId,
                )}
                checked={level === option}
                ref={option === request.defaultLevel ? defaultRadio : undefined}
                disabled={submitting !== undefined}
                className="size-4 shrink-0 accent-foreground outline-none"
                onChange={() => setLevel(option)}
              />
              <span className="flex flex-1 flex-wrap items-center justify-between gap-x-3">
                <span id={`${groupLabelId}-${option}`} className="text-sm font-medium">
                  {t(LEVEL_KEYS[option].label)}
                </span>
                <span id={`${groupLabelId}-${option}-hint`} className="text-sm text-muted-foreground">
                  {t(LEVEL_KEYS[option].hint)}
                </span>
              </span>
            </label>
          ))}
        </div>
        {level === "delete" && (
          <p id={warningId} className="text-sm text-muted-foreground">
            {t("deleteWarning")}
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={submitting !== undefined}
            onClick={() => void decide("denied")}
          >
            {submitting === "denied" && <Loader2 className="animate-spin" />}
            {t("cancel")}
          </Button>
          <Button type="button" disabled={submitting !== undefined} onClick={() => void decide("allowed")}>
            {submitting === "allowed" ? <Loader2 className="animate-spin" /> : <Check />}
            {t("allow")}
          </Button>
        </div>
      </div>
    </AuthCard>
  );
}

type ExpiredFrameProps = { app?: string; onOpenNaji: () => void };

function ExpiredFrame({ app, onOpenNaji }: ExpiredFrameProps) {
  const { t } = useTranslation("connect");

  return (
    <AuthCard homeLink={false} title={t("titleUnknown")} description={null} footer={null}>
      <EmptyFrame
        dashed
        icon={<TriangleAlert />}
        title={t("expiredTitle")}
        description={app ? t("expiredHint", { app }) : t("expiredHintUnknown")}
        action={
          <Button variant="outline" onClick={onOpenNaji}>
            {t("openNaji")}
          </Button>
        }
      />
    </AuthCard>
  );
}

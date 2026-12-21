import type { Connection, McpLevel } from "@naji/schemas";
import { Copy, Plug, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { EmptyFrame } from "@/components/layout/empty-frame";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useConnections, useDisconnectApp } from "@/hooks/use-connections";
import { describeApiError } from "@/shared/api/describe-error";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";
import { toIsoDate } from "@/shared/format/date";
import { useFormat } from "@/shared/i18n/use-format";

const LEVEL_KEYS = { read: "levelRead", write: "levelWrite", delete: "levelDelete" } as const satisfies Record<
  McpLevel,
  string
>;

const SKELETON_ROWS = ["first", "second"];

export function ConnectedAppsPanel() {
  const { t } = useTranslation("account");
  const { data, isPending, isError, refetch } = useConnections();
  const [target, setTarget] = useState<Connection>();
  const disconnect = useDisconnectApp();

  function confirmDisconnect() {
    if (!target) {
      return;
    }

    const { id, name } = target;

    disconnect.mutate(id, {
      onSuccess: () => {
        setTarget(undefined);
        notifySuccess(t("disconnected", { name }));
      },
      onError: (error) => {
        setTarget(undefined);
        notifyError(t("disconnectFailed", { name, reason: describeApiError(error) }));
      },
    });
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 py-4">
      <AddApp />
      <div className="flex flex-col gap-2">
        {isPending && <LoadingRows />}
        {isError && !data && (
          <EmptyFrame
            dashed
            icon={<TriangleAlert />}
            title={t("loadFailed")}
            description={t("loadFailedHint")}
            action={
              <Button variant="outline" onClick={() => void refetch()}>
                {t("retry")}
              </Button>
            }
          />
        )}
        {data?.length === 0 && (
          <EmptyFrame dashed icon={<Plug />} title={t("noApps")} description={t("noAppsHint")} action={null} />
        )}
        {data && data.length > 0 && (
          <ul className="flex flex-col divide-y rounded-lg border">
            {data.map((connection) => (
              <ConnectionRow key={connection.id} connection={connection} onDisconnect={() => setTarget(connection)} />
            ))}
          </ul>
        )}
      </div>
      <ConfirmDialog
        open={target !== undefined}
        title={t("disconnectTitle", { name: target?.name })}
        description={t("disconnectDescription", { name: target?.name })}
        confirmLabel={t("disconnect")}
        pending={disconnect.isPending}
        onConfirm={confirmDisconnect}
        onOpenChange={(open) => !open && setTarget(undefined)}
      />
    </div>
  );
}

function AddApp() {
  const { t } = useTranslation("account");
  const url = `${window.location.origin}/api/mcp`;

  async function copy() {
    await navigator.clipboard.writeText(url);
    notifySuccess(t("addressCopied"));
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input readOnly value={url} aria-label={t("serverUrl")} className="font-mono text-xs" />
        <Button type="button" variant="outline" onClick={() => void copy()}>
          <Copy />
          {t("copy")}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">{t("addHint")}</p>
    </div>
  );
}

function LoadingRows() {
  return (
    <div className="flex flex-col divide-y rounded-lg border" aria-hidden="true">
      {SKELETON_ROWS.map((row) => (
        <div key={row} className="flex items-center gap-3 px-3 py-3">
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}

type ConnectionRowProps = { connection: Connection; onDisconnect: () => void };

function ConnectionRow({ connection, onDisconnect }: ConnectionRowProps) {
  const { t } = useTranslation("account");
  const format = useFormat();

  return (
    <li className="flex items-center gap-3 px-3 py-3">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-sm font-medium">{connection.name}</span>
        <span className="flex flex-wrap gap-x-1 text-xs text-muted-foreground">
          <span>{t(LEVEL_KEYS[connection.level])}</span>
          <span aria-hidden="true">·</span>
          <span>{t("connectedOn", { date: format.date(toIsoDate(new Date(connection.connectedAt))) })}</span>
        </span>
      </div>
      <Button
        type="button"
        variant="ghost"
        aria-label={t("disconnectApp", { name: connection.name })}
        onClick={onDisconnect}
      >
        {t("disconnect")}
      </Button>
    </li>
  );
}

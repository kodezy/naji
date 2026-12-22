import { Copy } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { notifySuccess } from "@/shared/feedback/notify";

type McpAddressProps = { url: string };

export function McpAddress({ url }: McpAddressProps) {
  const { t } = useTranslation("account");

  async function copy() {
    await navigator.clipboard.writeText(url);
    notifySuccess(t("addressCopied"));
  }

  return (
    <div className="@container">
      <div className="flex flex-col gap-2 @sm:flex-row">
        <Input readOnly value={url} aria-label={t("serverUrl")} className="font-mono text-xs" />
        <Button type="button" variant="outline" onClick={() => void copy()}>
          <Copy />
          {t("copy")}
        </Button>
      </div>
    </div>
  );
}

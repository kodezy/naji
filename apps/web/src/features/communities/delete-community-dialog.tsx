import type { CommunitySummary } from "@naji/schemas";
import { useTranslation } from "react-i18next";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { describeApiError } from "@/shared/api/describe-error";
import { useDeleteCollectionItem } from "@/shared/api/use-collection-mutations";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";

type DeleteCommunityDialogProps = { community: CommunitySummary | undefined; onClose: () => void };

export function DeleteCommunityDialog({ community, onClose }: DeleteCommunityDialogProps) {
  const { t } = useTranslation("communities");
  const { t: common } = useTranslation("common");
  const remove = useDeleteCollectionItem("communities");
  const members = community?.members.length ?? 0;

  async function confirm() {
    if (!community) {
      return;
    }

    try {
      await remove.mutateAsync(community.id);
      notifySuccess(t("deleted"));
    } catch (failure) {
      notifyError(t("notDeleted", { reason: describeApiError(failure) }));
    }

    onClose();
  }

  return (
    <ConfirmDialog
      open={community !== undefined}
      title={t("deleteTitle", { name: community?.name ?? t("thisCommunity") })}
      description={members === 0 ? t("deleteDescriptionEmpty") : t("deleteDescription", { count: members })}
      confirmLabel={common("delete")}
      pending={remove.isPending}
      onConfirm={confirm}
      onOpenChange={(open) => !open && onClose()}
    />
  );
}

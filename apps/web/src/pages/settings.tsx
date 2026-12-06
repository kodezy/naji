import { PageHeader } from "@/components/layout/page-header";
import { CategoriesTab } from "@/components/settings/categories-tab";

export function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" />
      <div className="p-4 md:p-6">
        <CategoriesTab />
      </div>
    </>
  );
}

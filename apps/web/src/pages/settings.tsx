import { PageHeader } from "@/components/layout/page-header";
import { CategoriesTab } from "@/components/settings/categories-tab";
import { PasswordTab } from "@/components/settings/password-tab";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type SettingsTab = "categories" | "password";

type SettingsPageProps = {
  tab: SettingsTab;
  onTabChange: (tab: SettingsTab) => void;
};

export function SettingsPage({ tab, onTabChange }: SettingsPageProps) {
  return (
    <>
      <PageHeader title="Settings" />
      <div className="p-4 md:p-6">
        <Tabs value={tab} onValueChange={(next) => onTabChange(next as SettingsTab)}>
          <TabsList>
            <TabsTrigger value="categories">Categories</TabsTrigger>
            <TabsTrigger value="password">Password</TabsTrigger>
          </TabsList>
          <TabsContent value="categories" className="pt-2">
            <CategoriesTab />
          </TabsContent>
          <TabsContent value="password" className="pt-4">
            <PasswordTab />
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
}

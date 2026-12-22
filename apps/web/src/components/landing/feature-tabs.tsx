import { useTranslation } from "react-i18next";

import { Screenshot } from "@/components/landing/screenshot";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const FEATURES = ["inventory", "services", "customers"] as const;

export function FeatureTabs() {
  const { t } = useTranslation("landing");

  return (
    <Tabs defaultValue={FEATURES[0]} className="gap-6">
      <TabsList aria-label={t("features.title")}>
        {FEATURES.map((feature) => (
          <TabsTrigger key={feature} value={feature}>
            {t(`features.${feature}.name`)}
          </TabsTrigger>
        ))}
      </TabsList>
      {FEATURES.map((feature) => (
        <TabsContent key={feature} value={feature} className="flex flex-col gap-6">
          <p className="text-base text-pretty text-muted-foreground">{t(`features.${feature}.description`)}</p>
          <Screenshot name={feature} alt={t(`features.${feature}.screenshot`)} />
        </TabsContent>
      ))}
    </Tabs>
  );
}

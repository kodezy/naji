import { useTranslation } from "react-i18next";

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const QUESTIONS = ["spreadsheet", "gameAccess", "averageCost", "priorStock", "fees", "assistant"] as const;

export function Faq() {
  const { t } = useTranslation("landing");

  return (
    <Accordion type="single" collapsible className="border-t text-base">
      {QUESTIONS.map((question) => (
        <AccordionItem key={question} value={question}>
          <AccordionTrigger>{t(`faq.${question}.question`)}</AccordionTrigger>
          <AccordionContent className="pr-8 text-pretty text-muted-foreground">
            {t(`faq.${question}.answer`)}
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

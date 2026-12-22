import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { McpAddress } from "@/components/account/mcp-address";
import { Reveal } from "@/components/effects/reveal";

const MCP_URL = "https://naji.live/api/mcp";
const STEP_DELAY = 0.08;

export function McpTutorial() {
  const { t } = useTranslation("landing");
  const steps = [
    { name: "copy", visual: <McpAddress url={MCP_URL} /> },
    { name: "access", visual: <AccessLevels /> },
    { name: "ask", visual: <Conversation /> },
  ] as const;

  return (
    <ol className="grid gap-10 lg:grid-cols-3 lg:gap-6">
      {steps.map(({ name, visual }, index) => (
        <li key={name}>
          <Reveal
            onScroll
            delay={index * STEP_DELAY}
            className="flex flex-col gap-4 md:max-lg:grid md:max-lg:grid-cols-2 md:max-lg:items-center md:max-lg:gap-8"
          >
            <div className="flex gap-3 text-base">
              <span aria-hidden="true" className="tabular text-muted-foreground">
                {index + 1}
              </span>
              <div>
                <h3 className="font-medium">{t(`mcp.${name}.title`)}</h3>
                <p className="text-pretty text-muted-foreground">{t(`mcp.${name}.description`)}</p>
              </div>
            </div>
            <StepFrame>{visual}</StepFrame>
          </Reveal>
        </li>
      ))}
    </ol>
  );
}

function StepFrame({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-48 flex-col justify-center rounded-xl border bg-card p-4 md:p-6 lg:min-h-52">
      {children}
    </div>
  );
}

function AccessLevels() {
  const { t } = useTranslation("connect");
  const levels = [
    { name: t("levelRead"), hint: t("levelReadHint") },
    { name: t("levelWrite"), hint: t("levelWriteHint") },
    { name: t("levelDelete"), hint: t("levelDeleteHint") },
  ];

  return (
    <dl className="divide-y rounded-md border">
      {levels.map(({ name, hint }) => (
        <div key={name} className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 px-3 py-2">
          <dt className="font-medium">{name}</dt>
          <dd className="text-muted-foreground">{hint}</dd>
        </div>
      ))}
    </dl>
  );
}

function Conversation() {
  const { t } = useTranslation("landing");

  return (
    <div className="flex flex-col gap-4">
      <p className="ml-8 self-end rounded-lg bg-accent px-3 py-2 text-pretty">{t("mcp.ask.request")}</p>
      <p className="mr-8 text-pretty text-muted-foreground">{t("mcp.ask.reply")}</p>
    </div>
  );
}

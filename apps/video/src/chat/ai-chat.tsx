import type { ReactNode } from "react";
import { Img, staticFile, useCurrentFrame } from "remotion";

import { Money } from "../components/money";
import { useCopy } from "../locale/locale";
import { arrival, movement } from "../motion/progress";
import { QUESTION, REQUEST } from "../tour/assistant-beats";
import { CHAT_WIDTH } from "../tour/stage";
import { Composer } from "./composer";
import { ProfitRanking } from "./profit-ranking";
import { ToolCall } from "./tool-call";

const REQUEST_PROFIT = 114.5;
const FIRST_EXCHANGE_HEIGHT = 560;

export function AiChat() {
  const { assistant } = useCopy();

  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        bottom: 0,
        left: 0,
        width: CHAT_WIDTH,
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        border: "2px solid var(--border)",
        borderRadius: 20,
        backgroundColor: "var(--card)",
      }}
    >
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          height: 86,
          flexShrink: 0,
          padding: "0 28px",
          borderBottom: "2px solid var(--border)",
        }}
      >
        <span style={{ fontSize: 28, fontWeight: 600 }}>{assistant.app}</span>
        <span
          style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 22, color: "var(--muted-foreground)" }}
        >
          <Img src={staticFile("logo.png")} style={{ width: 30, height: 30 }} />
          {assistant.connected}
        </span>
      </header>
      <Conversation />
      <Composer
        drafts={[
          { text: assistant.question, type: QUESTION.type, send: QUESTION.send },
          { text: assistant.request, type: REQUEST.type, send: REQUEST.send },
        ]}
      />
    </div>
  );
}

function Conversation() {
  const { assistant } = useCopy();
  const frame = useCurrentFrame();
  const scrolled = movement(frame, REQUEST.send - 4, 34);

  return (
    <div style={{ flex: 1, minHeight: 0, overflow: "hidden", fontSize: 28, lineHeight: 1.4 }}>
      <div style={{ padding: "0 28px", translate: `0px ${-scrolled * FIRST_EXCHANGE_HEIGHT}px` }}>
        <Exchange height={FIRST_EXCHANGE_HEIGHT}>
          <Message start={QUESTION.send}>
            <Bubble>{assistant.question}</Bubble>
          </Message>
          <Message start={QUESTION.call}>
            <ToolCall label={assistant.ranking} done={frame >= QUESTION.done} />
          </Message>
          <Message start={QUESTION.reply}>
            <strong style={{ fontWeight: 600 }}>Tibia Traders</strong> {assistant.leader}
            <ProfitRanking start={QUESTION.reply + 8} />
          </Message>
        </Exchange>
        <Exchange>
          <Message start={REQUEST.send}>
            <Bubble>{assistant.request}</Bubble>
          </Message>
          <Message start={REQUEST.call}>
            <ToolCall label={assistant.recording} done={frame >= REQUEST.done} />
          </Message>
          <Message start={REQUEST.reply}>
            {assistant.recorded}
            <br />
            {assistant.profit}{" "}
            <strong style={{ fontWeight: 600 }}>
              <Money value={REQUEST_PROFIT} />
            </strong>
            .
          </Message>
        </Exchange>
      </div>
    </div>
  );
}

function Exchange({ height, children }: { height?: number; children: ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28, boxSizing: "border-box", height, paddingTop: 32 }}>
      {children}
    </div>
  );
}

function Message({ start, children }: { start: number; children: ReactNode }) {
  const entered = arrival(useCurrentFrame(), start);

  return <div style={{ opacity: entered, translate: `0px ${(1 - entered) * 24}px` }}>{children}</div>;
}

function Bubble({ children }: { children: ReactNode }) {
  return (
    <div style={{ marginLeft: 56, padding: "18px 24px", borderRadius: 20, backgroundColor: "var(--accent)" }}>
      {children}
    </div>
  );
}

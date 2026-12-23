import { ArrowUp } from "lucide-react";
import { interpolate, useCurrentFrame } from "remotion";

import { useCopy } from "../locale/locale";
import { COMPACT_BOTTOM, useIsCompact } from "../tour/stage";

const SEND_PAUSE = 8;

type Draft = {
  text: string;
  type: number;
  send: number;
};

export function Composer({ drafts }: { drafts: Draft[] }) {
  const { assistant } = useCopy();
  const compact = useIsCompact();
  const frame = useCurrentFrame();
  const draft = drafts.find(({ type, send }) => frame > type && frame < send);

  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-end",
        gap: 16,
        minHeight: 82,
        flexShrink: 0,
        margin: 24,
        marginBottom: compact ? COMPACT_BOTTOM : 24,
        padding: 18,
        border: "2px solid var(--input)",
        borderRadius: 18,
        fontSize: 28,
        lineHeight: 1.4,
        backgroundColor: "var(--background)",
      }}
    >
      <div style={{ flex: 1, alignSelf: "flex-start", color: draft ? undefined : "var(--muted-foreground)" }}>
        {draft ? typedText(draft, frame) : assistant.placeholder}
      </div>
      <span
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 48,
          height: 48,
          borderRadius: 24,
          color: "var(--background)",
          backgroundColor: "var(--foreground)",
          opacity: draft ? 1 : 0.4,
        }}
      >
        <ArrowUp size={28} />
      </span>
    </div>
  );
}

function typedText({ text, type, send }: Draft, frame: number): string {
  const typed = interpolate(frame, [type, send - SEND_PAUSE], [0, text.length], { extrapolateRight: "clamp" });

  return text.slice(0, Math.ceil(typed));
}

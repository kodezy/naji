import { Check, LoaderCircle } from "lucide-react";
import { Img, staticFile, useCurrentFrame } from "remotion";

export function ToolCall({ label, done }: { label: string; done: boolean }) {
  const frame = useCurrentFrame();

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        height: 72,
        padding: "0 18px",
        border: "2px solid var(--border)",
        borderRadius: 14,
        fontSize: 24,
        backgroundColor: "var(--background)",
      }}
    >
      <Img src={staticFile("logo.png")} style={{ width: 30, height: 30 }} />
      <span style={{ fontWeight: 500 }}>Naji</span>
      <span style={{ color: "var(--muted-foreground)" }}>{label}</span>
      <span style={{ display: "flex", marginLeft: "auto", color: "var(--muted-foreground)" }}>
        {done ? (
          <Check size={28} color="var(--foreground)" />
        ) : (
          <LoaderCircle size={28} style={{ rotate: `${frame * 6}deg` }} />
        )}
      </span>
    </div>
  );
}

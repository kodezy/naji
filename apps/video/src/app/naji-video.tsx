import { AbsoluteFill, useVideoConfig } from "remotion";

import { type Locale, LocaleProvider } from "../locale/locale";
import { type Device, Stage } from "../tour/stage";
import { Tour } from "../tour/tour";

type NajiVideoProps = {
  device: Device;
  locale: Locale;
  theme: "dark" | "light";
};

export function NajiVideo({ device, locale, theme }: NajiVideoProps) {
  const { width, height } = useVideoConfig();

  return (
    <LocaleProvider locale={locale}>
      <AbsoluteFill
        className={theme}
        style={{
          overflow: "hidden",
          backgroundColor: "var(--background)",
          color: "var(--foreground)",
          fontFamily: "Inter Variable",
          fontSize: 24,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        <Stage device={device} width={width} height={height}>
          <Tour />
        </Stage>
      </AbsoluteFill>
    </LocaleProvider>
  );
}

import interUrl from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2";
import { loadFont } from "@remotion/fonts";
import { Composition } from "remotion";
import "web/tokens.css";

import { NajiVideo } from "./naji-video";

void loadFont({ family: "Inter Variable", url: interUrl, format: "woff2", weight: "100 900" });

export function Root() {
  return (
    <>
      <Composition
        id="tour-en-US-dark"
        component={NajiVideo}
        width={1600}
        height={1000}
        fps={60}
        durationInFrames={900}
        defaultProps={{ device: "desktop", locale: "en-US", theme: "dark" }}
      />
      <Composition
        id="tour-en-US-light"
        component={NajiVideo}
        width={1600}
        height={1000}
        fps={60}
        durationInFrames={900}
        defaultProps={{ device: "desktop", locale: "en-US", theme: "light" }}
      />
      <Composition
        id="tour-pt-BR-dark"
        component={NajiVideo}
        width={1600}
        height={1000}
        fps={60}
        durationInFrames={900}
        defaultProps={{ device: "desktop", locale: "pt-BR", theme: "dark" }}
      />
      <Composition
        id="tour-pt-BR-light"
        component={NajiVideo}
        width={1600}
        height={1000}
        fps={60}
        durationInFrames={900}
        defaultProps={{ device: "desktop", locale: "pt-BR", theme: "light" }}
      />
      <Composition
        id="tour-mobile-en-US-dark"
        component={NajiVideo}
        width={780}
        height={1440}
        fps={60}
        durationInFrames={900}
        defaultProps={{ device: "mobile", locale: "en-US", theme: "dark" }}
      />
      <Composition
        id="tour-mobile-en-US-light"
        component={NajiVideo}
        width={780}
        height={1440}
        fps={60}
        durationInFrames={900}
        defaultProps={{ device: "mobile", locale: "en-US", theme: "light" }}
      />
      <Composition
        id="tour-mobile-pt-BR-dark"
        component={NajiVideo}
        width={780}
        height={1440}
        fps={60}
        durationInFrames={900}
        defaultProps={{ device: "mobile", locale: "pt-BR", theme: "dark" }}
      />
      <Composition
        id="tour-mobile-pt-BR-light"
        component={NajiVideo}
        width={780}
        height={1440}
        fps={60}
        durationInFrames={900}
        defaultProps={{ device: "mobile", locale: "pt-BR", theme: "light" }}
      />
    </>
  );
}

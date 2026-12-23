import { interpolate, Sequence, useCurrentFrame, useVideoConfig } from "remotion";

import { AiChat } from "../chat/ai-chat";
import { arrival, movement } from "../motion/progress";
import { Page, PlatformWindow } from "../platform/platform-window";
import { PAGES, type PageCue, RESULTS_AT, SPLIT_AT } from "./script";
import { splitProgress } from "./split";
import { useIsCompact } from "./stage";

const HANDOFF = 12;
const COMPACT_PAGES = PAGES.filter(({ page }) => page !== "transactions");

export function Tour() {
  const compact = useIsCompact();
  const split = splitProgress(useCurrentFrame());
  const chat = (
    <Sequence name="Chat" from={SPLIT_AT} durationInFrames={RESULTS_AT + 50 - SPLIT_AT} layout="none">
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: compact ? 1 : interpolate(split, [0.35, 1], [0, 1], { extrapolateLeft: "clamp" }),
          translate: compact ? `0px ${(1 - split) * 102}%` : `${(split - 1) * 80}px 0px`,
        }}
      >
        <AiChat />
      </div>
    </Sequence>
  );

  return compact ? (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", borderRadius: 20 }}>
      <Platform pages={COMPACT_PAGES} split={0} />
      {chat}
    </div>
  ) : (
    <>
      {chat}
      <Platform pages={PAGES} split={split} />
    </>
  );
}

function Platform({ pages, split }: { pages: PageCue[]; split: number }) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const current = pages.findLastIndex(({ start }) => frame >= start);
  const cue = pages[current];

  if (!cue) {
    return null;
  }

  return (
    <PlatformWindow
      previousPage={pages[current - 1]?.page ?? cue.page}
      page={cue.page}
      switched={movement(frame, cue.start, 36)}
      split={split}
    >
      {pages.map((item, index) => {
        const next = pages[index + 1];
        const end = next ? next.start + HANDOFF : durationInFrames;

        return (
          <Sequence
            key={item.start}
            name={item.page}
            from={item.start}
            durationInFrames={end - item.start}
            layout="none"
          >
            <CuedPage cue={item} next={next} split={split} />
          </Sequence>
        );
      })}
    </PlatformWindow>
  );
}

type CuedPageProps = {
  cue: PageCue;
  next: PageCue | undefined;
  split: number;
};

function CuedPage({ cue, next, split }: CuedPageProps) {
  const frame = useCurrentFrame();
  const Content = cue.content;
  const entered = arrival(frame, 8, 30);
  const visible = next
    ? interpolate(frame + cue.start, [next.start, next.start + HANDOFF], [1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 1;

  return (
    <Page page={cue.page} action={cue.action} opacity={entered * visible} offset={(1 - entered) * 16}>
      <Content split={split} />
    </Page>
  );
}

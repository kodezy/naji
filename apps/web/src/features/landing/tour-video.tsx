import { Pause, Play } from "lucide-react";
import { useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { cn } from "@/shared/cn";

export function TourVideo({ source }: { source: string }) {
  const { t } = useTranslation("landing");
  const video = useRef<HTMLVideoElement>(null);
  const visible = useInView(video, { amount: 0.25 });
  const [stopped, setStopped] = useState(false);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const Icon = playing ? Pause : Play;

  useEffect(() => {
    if (visible && !stopped) {
      video.current?.play().catch(() => undefined);
    } else {
      video.current?.pause();
    }
  }, [visible, stopped]);

  function toggle() {
    setStopped(playing);

    if (!playing) {
      video.current?.play().catch(() => undefined);
    }
  }

  return (
    <>
      <video
        ref={video}
        src={source}
        aria-label={t("hero.tour")}
        muted
        loop
        playsInline
        preload="none"
        onPlaying={() => setStarted(true)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        className={cn("absolute inset-0 size-full", !started && "opacity-0")}
      />
      <Button
        variant="outline"
        size="icon"
        aria-label={playing ? t("hero.pause") : t("hero.play")}
        onClick={toggle}
        className="absolute right-3 bottom-3 size-8 after:absolute after:-inset-1.5"
      >
        <Icon />
      </Button>
    </>
  );
}

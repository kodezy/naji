import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { motion, useInView, useReducedMotion } from "motion/react";
import { type MouseEvent, type RefObject, useEffect, useMemo, useRef, useState } from "react";

import { DEPTHS, type Depth, PIECES } from "@/components/landing/loot/arrangement";
import { LootItem, type Push } from "@/components/landing/loot/loot-item";
import { type Box, scatter } from "@/components/landing/loot/scatter";
import { StudioLight } from "@/components/landing/loot/studio-light";

const LAYERS = Object.keys(DEPTHS) as Depth[];
const SHARP_DPR: [min: number, max: number] = [1, 1.5];
const BLURRED_DPR = 0.75;
const FADE_SECONDS = 0.9;
const SLOW_FRAME_SECONDS = 0.045;
const SLOW_FRAMES_BEFORE_STILL = 40;

type LootSceneProps = { content: RefObject<HTMLElement | null> };

export default function LootScene({ content }: LootSceneProps) {
  const container = useRef<HTMLDivElement>(null);
  const push = useRef<Push>(null);
  const visible = useInView(container);
  const text = useBox(content);
  const [isSlow, setIsSlow] = useState(false);
  const [isDrawn, setIsDrawn] = useState(false);
  const still = (useReducedMotion() ?? false) || isSlow;

  useEffect(() => {
    if (!visible) {
      setIsSlow(false);
    }
  }, [visible]);

  const pushFromPointer = ({ clientX, clientY, currentTarget }: MouseEvent) => {
    const { left, top, width, height } = currentTarget.getBoundingClientRect();

    push.current = { x: clientX - left - width / 2, y: top + height / 2 - clientY };
  };

  return (
    <motion.div
      ref={container}
      aria-hidden="true"
      className="relative size-full"
      initial={{ opacity: 0 }}
      animate={{ opacity: isDrawn ? 1 : 0 }}
      transition={{ duration: FADE_SECONDS, ease: "easeOut" }}
      onClick={pushFromPointer}
    >
      {text &&
        LAYERS.map((depth) => {
          const { blur, opacity } = DEPTHS[depth];

          return (
            <div
              key={depth}
              className="pointer-events-none absolute inset-0"
              style={{ opacity, filter: blur ? `blur(${blur}px)` : undefined }}
            >
              <Canvas
                orthographic
                dpr={blur ? BLURRED_DPR : SHARP_DPR}
                camera={{ position: [0, 0, 500], near: 1, far: 1000, zoom: 1 }}
                frameloop={still || !visible ? "demand" : "always"}
                eventSource={container as RefObject<HTMLElement>}
              >
                <StudioLight />
                <Layer depth={depth} text={text} still={still} push={push} />
                {depth === "near" && !isDrawn && <FirstFrame onDraw={() => setIsDrawn(true)} />}
                {depth === "near" && !still && <FrameWatch onSlow={() => setIsSlow(true)} />}
              </Canvas>
            </div>
          );
        })}
    </motion.div>
  );
}

type LayerProps = { depth: Depth; text: Box; still: boolean; push: RefObject<Push | null> };

function Layer({ depth, text, still, push }: LayerProps) {
  const { width, height } = useThree((state) => state.size);
  const places = useMemo(() => scatter(PIECES, { width, height }, text), [width, height, text]);

  return places.map(
    (place, index) =>
      place.piece.depth === depth && (
        <LootItem key={place.piece.name} place={place} phase={index} still={still} push={push} />
      ),
  );
}

function FirstFrame({ onDraw }: { onDraw: () => void }) {
  useFrame(onDraw);

  return null;
}

function FrameWatch({ onSlow }: { onSlow: () => void }) {
  const slowFrames = useRef(0);

  useFrame((_, elapsed) => {
    slowFrames.current = elapsed > SLOW_FRAME_SECONDS ? slowFrames.current + 1 : 0;

    if (slowFrames.current === SLOW_FRAMES_BEFORE_STILL) {
      onSlow();
    }
  });

  return null;
}

function useBox(element: RefObject<HTMLElement | null>): Box | undefined {
  const [box, setBox] = useState<Box>();

  useEffect(() => {
    const target = element.current;

    if (!target) {
      return;
    }

    const observer = new ResizeObserver(() => setBox({ width: target.offsetWidth, height: target.offsetHeight }));

    observer.observe(target);

    return () => observer.disconnect();
  }, [element]);

  return box;
}

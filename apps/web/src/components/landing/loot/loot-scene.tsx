import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useInView, useReducedMotion } from "motion/react";
import { type RefObject, useMemo, useRef, useState } from "react";
import { MathUtils } from "three";

import { PIECES, WANDER } from "@/components/landing/loot/arrangement";
import { LootItem } from "@/components/landing/loot/loot-item";
import { createOrbit } from "@/components/landing/loot/orbit";
import { StudioLight } from "@/components/landing/loot/studio-light";

const TURN_SECONDS = 90;
const WANDERS_PER_TURN = 6;
const SLOW_FRAME_SECONDS = 0.045;
const SLOW_FRAMES_BEFORE_STILL = 12;

type LootSceneProps = { content: RefObject<HTMLElement | null> };

export default function LootScene({ content }: LootSceneProps) {
  const container = useRef<HTMLDivElement>(null);
  const visible = useInView(container);
  const [isSlow, setIsSlow] = useState(false);
  const still = (useReducedMotion() ?? false) || isSlow;

  return (
    <div ref={container} aria-hidden="true" className="size-full">
      <Canvas
        orthographic
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 500], near: 1, far: 1000, zoom: 1 }}
        frameloop={still || !visible ? "demand" : "always"}
      >
        <StudioLight />
        <Orbit content={content} still={still} onSlow={() => setIsSlow(true)} />
      </Canvas>
    </div>
  );
}

type OrbitProps = LootSceneProps & { still: boolean; onSlow: () => void };

function Orbit({ content, still, onSlow }: OrbitProps) {
  const { width, height } = useThree((state) => state.size);
  const orbit = useMemo(
    () => createOrbit({ width, height, contentHeight: content.current?.offsetHeight ?? 0 }),
    [width, height, content],
  );
  const turn = useRef(0);
  const speed = useRef(1);
  const held = useRef(false);
  const slowFrames = useRef(0);

  useFrame((_, elapsed) => {
    if (still) {
      return;
    }

    slowFrames.current = elapsed > SLOW_FRAME_SECONDS ? slowFrames.current + 1 : 0;

    if (slowFrames.current === SLOW_FRAMES_BEFORE_STILL) {
      onSlow();
    }

    const delta = Math.min(elapsed, 0.05);

    speed.current = MathUtils.damp(speed.current, held.current ? 0 : 1, 5, delta);
    turn.current += (delta * speed.current) / TURN_SECONDS;
  });

  const hold = (hovered: boolean) => {
    held.current = hovered;
  };

  return PIECES.map(({ name, at, size, drift, tilt }, index) => (
    <LootItem
      key={name}
      name={name}
      tilt={tilt}
      phase={index}
      still={still}
      place={() => {
        const wander = Math.sin(turn.current * WANDERS_PER_TURN * Math.PI * 2 + index) * WANDER;

        return orbit(at - turn.current, size, drift + wander);
      }}
      onHover={hold}
    />
  ));
}

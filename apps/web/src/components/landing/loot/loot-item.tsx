import { type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useMemo, useRef, useState } from "react";
import { DoubleSide, type Group, MathUtils, MeshBasicMaterial, MeshStandardMaterial, Vector2 } from "three";

import { DEPTHS } from "@/components/landing/loot/arrangement";
import { FINISHES, type Finish } from "@/components/landing/loot/finishes";
import { MODELS } from "@/components/landing/loot/models";
import type { Model } from "@/components/landing/loot/models/model";
import { FLOAT_REACH, type Place } from "@/components/landing/loot/scatter";

const FULL_TURN = Math.PI * 2;
const GOLDEN_RATIO = 0.618;
const ARRIVAL_SECONDS = 1.8;
const ARRIVAL_STEP = 0.035;
const ARRIVAL_ORIGIN = 0.75;
const ARRIVAL_TURN = Math.PI * 0.9;
const PUSH_REACH = 280;
const PUSH_SPEED = 420;
const SPRING = 12;
const DAMPING = 2 * Math.sqrt(SPRING);

export type Push = { x: number; y: number };

type LootItemProps = {
  place: Place;
  phase: number;
  still: boolean;
  push: RefObject<Push | null>;
};

export function LootItem({ place, phase, still, push }: LootItemProps) {
  const [hovered, setHovered] = useState(false);
  const materials = useMemo(
    () => ({
      body: createMaterial("body"),
      accent: createMaterial("accent"),
      shadow: new MeshBasicMaterial({ color: "#050506" }),
    }),
    [],
  );
  const root = useRef<Group>(null);
  const turntable = useRef<Group>(null);
  const time = useRef(phase);
  const age = useRef(0);
  const lift = useRef(0);
  const turns = useRef(0);
  const clicks = useRef(0);
  const offset = useRef(new Vector2());
  const velocity = useRef(new Vector2());
  const answered = useRef(push.current);
  const invalidate = useThree((state) => state.invalidate);
  const model: Model = MODELS[place.piece.name];
  const [pitch, yaw, roll] = model.rotation;
  const pace = 0.35 + ((phase * GOLDEN_RATIO) % 1) * 0.35;

  useEffect(() => {
    if (!hovered) {
      return;
    }

    document.body.style.cursor = "pointer";

    return () => {
      document.body.style.cursor = "";
    };
  }, [hovered]);

  useFrame(({ pointer }, elapsed) => {
    if (!root.current || !turntable.current) {
      return;
    }

    const { x, y, size } = place;
    const delta = Math.min(elapsed, 0.05);
    const finish = FINISHES[clicks.current % FINISHES.length] as Finish;
    const blend = still ? 1 : 1 - Math.exp(-delta * 5);

    applyFinish(materials.body, finish.body, blend);
    applyFinish(materials.accent, finish.accent, blend);

    if (push.current !== answered.current) {
      answered.current = push.current;

      if (push.current && !still) {
        const away = new Vector2(x, y).add(offset.current).sub(push.current);
        const nearness = Math.max(1 - away.length() / PUSH_REACH, 0);

        velocity.current.addScaledVector(away.normalize(), nearness * PUSH_SPEED * DEPTHS[place.piece.depth].give);
      }
    }

    if (still) {
      root.current.position.set(x, y, 0);
      root.current.scale.setScalar(size / 2);

      return;
    }

    age.current += delta;
    time.current += delta;
    turns.current = MathUtils.damp(turns.current, clicks.current, 3.5, delta);
    lift.current = MathUtils.damp(lift.current, hovered ? 1 : 0, 8, delta);
    velocity.current.addScaledVector(offset.current, -SPRING * delta).multiplyScalar(Math.exp(-DAMPING * delta));
    offset.current.addScaledVector(velocity.current, delta);

    const floatX = Math.sin(time.current * pace * 0.8 + phase * 2) * FLOAT_REACH * 0.6;
    const floatY = Math.sin(time.current * pace + phase) * FLOAT_REACH * 0.8;

    const arrival = arrivalAt(age.current - phase * ARRIVAL_STEP);
    const spread = MathUtils.lerp(ARRIVAL_ORIGIN, 1, arrival);

    turntable.current.rotation.y =
      yaw -
      (1 - arrival) * ARRIVAL_TURN +
      Math.sin(time.current * pace * 0.9) * 0.3 +
      pointer.x * 0.25 +
      turns.current * FULL_TURN;
    root.current.rotation.z = Math.sin(time.current * pace * 0.6 + phase) * 0.14;
    root.current.position.set(x * spread + offset.current.x + floatX, y * spread + offset.current.y + floatY, 0);
    root.current.scale.setScalar((size / 2) * arrival * (1 + lift.current * 0.08));
  });

  const interaction = {
    onClick: (event: ThreeEvent<MouseEvent>) => {
      event.stopPropagation();
      clicks.current += 1;
      invalidate();
    },
    onPointerOver: (event: ThreeEvent<PointerEvent>) => {
      event.stopPropagation();
      setHovered(event.pointerType === "mouse");
    },
    onPointerOut: () => setHovered(false),
  };

  return (
    <group ref={root} {...interaction}>
      <group rotation={[pitch, 0, roll + place.piece.tilt]} scale={model.scale}>
        <group ref={turntable} rotation={[0, yaw, 0]}>
          {model.parts.map(({ material, ...part }) => (
            <mesh key={`${part.geometry.uuid}:${part.position}`} {...part} material={materials[material]} />
          ))}
        </group>
      </group>
      <mesh visible={false}>
        <sphereGeometry args={[1, 8, 8]} />
      </mesh>
    </group>
  );
}

function arrivalAt(seconds: number): number {
  const progress = MathUtils.clamp(seconds / ARRIVAL_SECONDS, 0, 1);

  return 1 - (1 - progress) ** 4;
}

function createMaterial(part: keyof Finish): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide });

  applyFinish(material, (FINISHES[0] as Finish)[part], 1);

  return material;
}

function applyFinish(material: MeshStandardMaterial, surface: Finish["body"], blend: number) {
  material.color.lerp(surface.color, blend);
  material.metalness = MathUtils.lerp(material.metalness, surface.metalness, blend);
  material.roughness = MathUtils.lerp(material.roughness, surface.roughness, blend);
}

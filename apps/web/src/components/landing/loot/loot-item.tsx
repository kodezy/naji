import { type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Color,
  DoubleSide,
  type Group,
  MathUtils,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
} from "three";

import { FINISHES, type Finish } from "@/components/landing/loot/finishes";
import { MODELS, type Model, type ModelName } from "@/components/landing/loot/models";
import type { Place } from "@/components/landing/loot/orbit";

const FULL_TURN = Math.PI * 2;

const litColor = new Color();

type LootItemProps = {
  name: ModelName;
  tilt: number;
  phase: number;
  still: boolean;
  place: () => Place;
  onHover: (hovered: boolean) => void;
};

export function LootItem({ name, tilt, phase, still, place, onHover }: LootItemProps) {
  const [hovered, setHovered] = useState(false);
  const materials = useMemo(
    () => ({
      body: createMaterial("body"),
      accent: createMaterial("accent"),
      glass: createGlass(),
      shadow: new MeshBasicMaterial({ color: "#050506" }),
    }),
    [],
  );
  const root = useRef<Group>(null);
  const turntable = useRef<Group>(null);
  const time = useRef(phase);
  const lift = useRef(0);
  const turns = useRef(0);
  const clicks = useRef(0);
  const invalidate = useThree((state) => state.invalidate);
  const model: Model = MODELS[name];
  const [pitch, yaw, roll] = model.rotation;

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

    const { x, y, z, size: diameter, light } = place();
    const delta = Math.min(elapsed, 0.05);
    const finish = FINISHES[clicks.current % FINISHES.length] as Finish;
    const blend = still ? 1 : 1 - Math.exp(-delta * 5);

    applyFinish(materials.body, finish.body, blend, light);
    applyFinish(materials.accent, finish.accent, blend, light);

    if (!still) {
      time.current += delta;
      turns.current = MathUtils.damp(turns.current, clicks.current, 3.5, delta);
      lift.current = MathUtils.damp(lift.current, hovered ? 1 : 0, 8, delta);
      turntable.current.rotation.y =
        yaw + Math.sin(time.current * 0.45) * 0.25 + pointer.x * 0.25 + turns.current * FULL_TURN;
    }

    const float = still ? 0 : Math.sin(time.current * 0.7) * diameter * 0.03;

    root.current.position.set(x, y + float, z);
    root.current.scale.setScalar((diameter / 2) * (1 + lift.current * 0.08));
  });

  const hover = (next: boolean) => {
    setHovered(next);
    onHover(next);
  };

  const interaction = {
    onClick: (event: ThreeEvent<MouseEvent>) => {
      event.stopPropagation();
      clicks.current += 1;
      invalidate();
    },
    onPointerOver: (event: ThreeEvent<PointerEvent>) => {
      event.stopPropagation();
      hover(event.pointerType === "mouse");
    },
    onPointerOut: () => hover(false),
  };

  return (
    <group ref={root} {...interaction}>
      <group rotation={[pitch, 0, roll + tilt]} scale={model.scale}>
        <group ref={turntable} rotation={[0, yaw, 0]}>
          {model.parts.map(({ material, ...part }) => (
            <mesh
              key={`${part.geometry.uuid}:${part.position}`}
              {...part}
              material={materials[material]}
              renderOrder={material === "glass" ? 1 : 0}
            />
          ))}
        </group>
      </group>
      <mesh visible={false}>
        <sphereGeometry args={[1, 8, 8]} />
      </mesh>
    </group>
  );
}

function createMaterial(part: keyof Finish): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide });

  applyFinish(material, (FINISHES[0] as Finish)[part], 1, 1);

  return material;
}

function createGlass(): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({
    color: "#a1a1a6",
    transparent: true,
    opacity: 0.32,
    roughness: 0.04,
    depthWrite: false,
  });
}

function applyFinish(material: MeshStandardMaterial, surface: Finish["body"], blend: number, light: number) {
  material.color.lerp(litColor.copy(surface.color).multiplyScalar(light), blend);
  material.metalness = MathUtils.lerp(material.metalness, surface.metalness, blend);
  material.roughness = MathUtils.lerp(material.roughness, surface.roughness, blend);
}

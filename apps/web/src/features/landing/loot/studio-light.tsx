import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import {
  BackSide,
  BoxGeometry,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
} from "three";

const PANELS = [
  { position: [0, 6, 2], size: [8, 3], intensity: 9 },
  { position: [-6, 1, 3], size: [1.6, 8], intensity: 7 },
  { position: [6, 2, 1], size: [2.4, 7], intensity: 4 },
  { position: [-2.5, 1.5, 7], size: [4, 5], intensity: 1.6 },
] as const;

export function StudioLight() {
  const renderer = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    const studio = createStudio();
    const generator = new PMREMGenerator(renderer);
    const target = generator.fromScene(studio, 0.03);

    scene.environment = target.texture;
    generator.dispose();
    invalidate();

    return () => {
      scene.environment = null;
      target.dispose();
    };
  }, [renderer, scene, invalidate]);

  return <directionalLight position={[-3, 5, 6]} intensity={1.2} />;
}

function createStudio(): Scene {
  const studio = new Scene();
  const walls = new MeshBasicMaterial({ side: BackSide });

  walls.color.setScalar(0.3);
  studio.add(new Mesh(new BoxGeometry(20, 20, 20), walls));

  for (const { position, size, intensity } of PANELS) {
    const light = new MeshBasicMaterial({ side: DoubleSide });
    const panel = new Mesh(new PlaneGeometry(size[0], size[1]), light);

    light.color.setScalar(intensity);
    panel.position.set(position[0], position[1], position[2]);
    panel.lookAt(0, 0, 0);
    studio.add(panel);
  }

  return studio;
}

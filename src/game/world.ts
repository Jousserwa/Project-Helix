import { Color3 } from "@babylonjs/core/Maths/math.color";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Scene } from "@babylonjs/core/scene";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { getLoopingWorldZ } from "./worldMotion";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { getBlackoutGridEvent } from "./blackoutEvents";

function makeMaterial(scene: Scene, name: string, color: Color3, glow: Color3): StandardMaterial {
  const material = new StandardMaterial(name, scene);
  material.diffuseColor = color;
  material.emissiveColor = glow;
  return material;
}

function addBox(
  scene: Scene,
  name: string,
  dimensions: { width: number; height: number; depth: number },
  position: [number, number, number],
  material: StandardMaterial,
  rotationZ = 0
): Mesh {
  const mesh = MeshBuilder.CreateBox(name, dimensions, scene);
  mesh.position.set(...position);
  mesh.rotation.z = rotationZ;
  mesh.material = material;
  return mesh;
}

export function createBlackoutTrack(scene: Scene): (distance: number) => void {
  const floorMaterial = makeMaterial(scene, "blackout-track", new Color3(0.035, 0.055, 0.12), new Color3(0.015, 0.025, 0.08));
  const cyanMaterial = makeMaterial(scene, "blackout-cyan-lines", new Color3(0.02, 0.45, 0.62), new Color3(0.01, 0.3, 0.5));
  const structureMaterial = makeMaterial(scene, "blackout-structures", new Color3(0.025, 0.035, 0.09), new Color3(0.025, 0.04, 0.12));
  const transitMaterial = makeMaterial(scene, "blackout-transit-metal", new Color3(0.055, 0.07, 0.14), new Color3(0.025, 0.035, 0.09));
  const magentaMaterial = makeMaterial(scene, "blackout-warning-magenta", new Color3(0.55, 0.025, 0.24), new Color3(0.75, 0.015, 0.22));
  const eventGlowMaterial = makeMaterial(scene, "blackout-grid-event-glow", new Color3(0.08, 0.35, 0.65), new Color3(0.04, 0.2, 0.5));
  const scrollingMeshes: Array<{ mesh: Mesh; baseZ: number }> = [];
  const eventLamps: Mesh[] = [];
  const trackBox = (
    name: string,
    dimensions: { width: number; height: number; depth: number },
    position: [number, number, number],
    material: StandardMaterial,
    rotationZ = 0
  ): void => {
    const mesh = addBox(scene, name, dimensions, position, material, rotationZ);
    scrollingMeshes.push({ mesh, baseZ: position[2] });
  };

  const floor = MeshBuilder.CreateBox("blackout-runway", { width: 10, height: 0.15, depth: 240 }, scene);
  floor.position.set(0, -0.15, 110);
  floor.material = floorMaterial;

  for (const x of [-4.8, 4.8]) {
    addBox(scene, "neon-guard-rail", { width: 0.08, height: 0.08, depth: 240 }, [x, 0.04, 110], cyanMaterial);
  }

  for (let index = 0; index < 22; index += 1) {
    trackBox(`runway-marker-${index}`, { width: 8.7, height: 0.025, depth: 0.045 }, [0, -0.055, 4 + index * 10], cyanMaterial);
  }

  // Derelict city blocks establish the BLACKOUT skyline with a low mesh budget.
  for (let index = 0; index < 16; index += 1) {
    const z = 8 + index * 14;
    for (const side of [-1, 1]) {
      const x = side * (7.2 + (index % 2) * 1.1);
      const height = 3.5 + (index % 4) * 1.2;
      trackBox(`blackout-tower-${index}-${side}`, {
        width: 1.4 + (index % 3) * 0.35,
        height,
        depth: 2.2
      }, [x, 1.4, z], structureMaterial);
      trackBox(`blackout-beacon-${index}-${side}`, {
        width: 0.09, height: 0.09, depth: 1.5
      }, [x, 1.4 + height * 0.38, z], index % 4 === 0 ? magentaMaterial : cyanMaterial);
    }
  }

  // Broken elevated transit frames: the signature silhouette of the abandoned BLACKOUT line.
  // Each frame is deliberately split in the middle, leaving the runner's route visually open.
  for (let index = 0; index < 5; index += 1) {
    const z = 28 + index * 39;
    const top = 6.1 + (index % 2) * 0.35;
    for (const side of [-1, 1]) {
      const x = side * 5.9;
      trackBox(`transit-pylon-${index}-${side}`, {
        width: 0.42, height: top, depth: 0.7
      }, [x, top / 2, z], transitMaterial);
      trackBox(`transit-cyan-conduit-${index}-${side}`, {
        width: 0.075, height: 0.075, depth: 7.5
      }, [side * 5.9, top + 0.12, z], index % 2 === 0 ? cyanMaterial : magentaMaterial);
    }

    // Two separated overhead spans imply a collapsed central section.
    trackBox(`transit-span-left-${index}`, {
      width: 3.7, height: 0.34, depth: 0.65
    }, [-4.0, top, z], transitMaterial, index % 2 === 0 ? 0.025 : -0.035);
    trackBox(`transit-span-right-${index}`, {
      width: 3.7, height: 0.34, depth: 0.65
    }, [4.0, top - 0.12, z], transitMaterial, index % 2 === 0 ? -0.035 : 0.025);

    // Broken hanging cable ends and warning lamps make each landmark readable at distance.
    for (const side of [-1, 1]) {
      trackBox(`transit-hanging-cable-${index}-${side}`, {
        width: 0.07, height: 0.9 + (index % 2) * 0.35, depth: 0.07
      }, [side * 2.15, top - 0.48, z], index % 2 === 0 ? magentaMaterial : cyanMaterial);
      trackBox(`transit-warning-lamp-${index}-${side}`, {
        width: 0.18, height: 0.12, depth: 0.18
      }, [side * 5.9, top - 0.28, z - 0.42], magentaMaterial);
      const eventLamp = addBox(scene, `transit-grid-event-${index}-${side}`, {
        width: 0.24, height: 0.16, depth: 0.24
      }, [side * 5.9, top - 0.55, z + 0.18], eventGlowMaterial);
      eventLamps.push(eventLamp);
      scrollingMeshes.push({ mesh: eventLamp, baseZ: z + 0.18 });
    }
  }

  // A distant relay spine gives the route a destination and a strong horizon focal point.
  trackBox("blackout-relay-spine", { width: 1.25, height: 8.5, depth: 1.1 }, [0, 4.0, 207], transitMaterial);
  trackBox("blackout-relay-crown", { width: 8.5, height: 0.24, depth: 0.3 }, [0, 7.6, 207], magentaMaterial);
  trackBox("blackout-relay-core", { width: 0.32, height: 3.2, depth: 0.34 }, [0, 4.7, 206.35], cyanMaterial);

  const horizon = MeshBuilder.CreateBox("blackout-horizon", { width: 34, height: 0.3, depth: 0.3 }, scene);
  horizon.position.set(0, 5.2, 205);
  horizon.material = cyanMaterial;

  // Scenery scrolls in world-distance space and recycles beyond the far end of the 240m loop.
  return (distance: number): void => {
    for (const { mesh, baseZ } of scrollingMeshes) {
      mesh.position.z = getLoopingWorldZ(baseZ, distance, 240);
    }
    const event = getBlackoutGridEvent(distance);
    const glow = 0.12 + event.intensity * 1.25;
    eventGlowMaterial.emissiveColor = new Color3(0.02 * glow, 0.12 * glow, 0.28 * glow);
    eventGlowMaterial.diffuseColor = event.phase === "surge"
      ? new Color3(0.08, 0.42, 0.95)
      : new Color3(0.035, 0.18, 0.34);
    for (const lamp of eventLamps) lamp.visibility = event.phase === "stable" ? 0.35 : 1;
  };
}

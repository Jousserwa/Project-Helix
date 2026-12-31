import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Scene } from "@babylonjs/core/scene";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";

function makeMaterial(scene: Scene, name: string, color: Color3, glow: Color3): StandardMaterial {
  const material = new StandardMaterial(name, scene);
  material.diffuseColor = color;
  material.emissiveColor = glow;
  return material;
}

export function createBlackoutTrack(scene: Scene): void {
  const floorMaterial = makeMaterial(scene, "blackout-track", new Color3(0.035, 0.055, 0.12), new Color3(0.015, 0.025, 0.08));
  const cyanMaterial = makeMaterial(scene, "blackout-cyan-lines", new Color3(0.02, 0.45, 0.62), new Color3(0.01, 0.3, 0.5));
  const structureMaterial = makeMaterial(scene, "blackout-structures", new Color3(0.025, 0.035, 0.09), new Color3(0.025, 0.04, 0.12));

  const floor = MeshBuilder.CreateBox("blackout-runway", { width: 10, height: 0.15, depth: 240 }, scene);
  floor.position.set(0, -0.15, 110);
  floor.material = floorMaterial;

  for (const x of [-4.8, 4.8]) {
    const rail = MeshBuilder.CreateBox("neon-guard-rail", { width: 0.08, height: 0.08, depth: 240 }, scene);
    rail.position.set(x, 0.04, 110);
    rail.material = cyanMaterial;
  }

  for (let index = 0; index < 22; index += 1) {
    const marker = MeshBuilder.CreateBox(`runway-marker-${index}`, { width: 8.7, height: 0.025, depth: 0.045 }, scene);
    marker.position.set(0, -0.055, 4 + index * 10);
    marker.material = cyanMaterial;
  }

  // Repeated industrial silhouettes create scale and parallax without heavy geometry.
  for (let index = 0; index < 16; index += 1) {
    const z = 8 + index * 14;
    for (const side of [-1, 1]) {
      const tower = MeshBuilder.CreateBox(`blackout-tower-${index}-${side}`, {
        width: 1.4 + (index % 3) * 0.35,
        height: 3.5 + (index % 4) * 1.2,
        depth: 2.2
      }, scene);
      tower.position.set(side * (7.2 + (index % 2) * 1.1), 1.4, z);
      tower.material = structureMaterial;

      const beacon = MeshBuilder.CreateBox(`blackout-beacon-${index}-${side}`, {
        width: 0.09, height: 0.09, depth: 1.5
      }, scene);
      beacon.position.set(side * (7.2 + (index % 2) * 1.1), tower.position.y + 0.4, z);
      beacon.material = cyanMaterial;
    }
  }

  const horizon = MeshBuilder.CreateBox("blackout-horizon", { width: 34, height: 0.3, depth: 0.3 }, scene);
  horizon.position.set(0, 5.2, 205);
  horizon.material = cyanMaterial;
}

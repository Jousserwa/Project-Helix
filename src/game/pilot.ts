import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Scene } from "@babylonjs/core/scene";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";

export interface PilotRig {
  root: TransformNode;
  leftThruster: Mesh;
  rightThruster: Mesh;
  parts: Mesh[];
}

function createMaterial(
  scene: Scene,
  name: string,
  diffuse: Color3,
  emissive = Color3.Black()
): StandardMaterial {
  const material = new StandardMaterial(name, scene);
  material.diffuseColor = diffuse;
  material.emissiveColor = emissive;
  return material;
}

export function createPilotRig(scene: Scene): PilotRig {
  const root = new TransformNode("neon-rush-pilot", scene);
  root.position.set(0, 1.5, 0);

  const cyan = createMaterial(scene, "pilot-cyan", new Color3(0.05, 0.8, 1), new Color3(0.02, 0.45, 0.8));
  const dark = createMaterial(scene, "pilot-armor-shadow", new Color3(0.008, 0.012, 0.035));
  const visor = createMaterial(scene, "pilot-visor", new Color3(0.03, 0.1, 0.2), new Color3(0.01, 0.45, 0.8));
  const flame = createMaterial(scene, "pilot-thruster-glow", new Color3(0.02, 0.65, 1), new Color3(0.02, 0.55, 1));

  const parts: Mesh[] = [];
  const add = (name: string, mesh: Mesh, position: Vector3, material: StandardMaterial) => {
    mesh.name = name;
    mesh.parent = root;
    mesh.position.copyFrom(position);
    mesh.material = material;
    parts.push(mesh);
    return mesh;
  };

  add("pilot-body-shell", MeshBuilder.CreateCapsule("body-shell", { radius: 0.34, height: 1.18 }, scene), new Vector3(0, 0, 0), dark);
  add("pilot-chest-plate", MeshBuilder.CreateBox("chest-plate", { width: 0.52, height: 0.42, depth: 0.24 }, scene), new Vector3(0, 0.08, 0.16), cyan);
  add("pilot-helmet-shell", MeshBuilder.CreateSphere("helmet-shell", { diameter: 0.76, segments: 12 }, scene), new Vector3(0, 0.62, 0.02), dark);
  add("pilot-forward-visor", MeshBuilder.CreateBox("visor", { width: 0.52, height: 0.2, depth: 0.1 }, scene), new Vector3(0, 0.65, 0.34), visor);
  add("pilot-left-shoulder", MeshBuilder.CreateSphere("left-shoulder", { diameter: 0.38, segments: 10 }, scene), new Vector3(-0.39, 0.22, 0.04), cyan);
  add("pilot-right-shoulder", MeshBuilder.CreateSphere("right-shoulder", { diameter: 0.38, segments: 10 }, scene), new Vector3(0.39, 0.22, 0.04), cyan);
  add("pilot-backpack", MeshBuilder.CreateBox("backpack", { width: 0.48, height: 0.55, depth: 0.28 }, scene), new Vector3(0, 0.04, -0.3), dark);
  add("pilot-left-fin", MeshBuilder.CreateBox("left-fin", { width: 0.18, height: 0.68, depth: 0.42 }, scene), new Vector3(-0.42, -0.02, -0.24), cyan);
  add("pilot-right-fin", MeshBuilder.CreateBox("right-fin", { width: 0.18, height: 0.68, depth: 0.42 }, scene), new Vector3(0.42, -0.02, -0.24), cyan);

  const leftThruster = add("pilot-left-thruster", MeshBuilder.CreateCylinder("left-thruster", { height: 0.48, diameter: 0.2 }, scene), new Vector3(-0.16, -0.42, -0.3), visor);
  const rightThruster = add("pilot-right-thruster", MeshBuilder.CreateCylinder("right-thruster", { height: 0.48, diameter: 0.2 }, scene), new Vector3(0.16, -0.42, -0.3), visor);
  add("pilot-left-flame", MeshBuilder.CreateCylinder("left-flame", { height: 0.52, diameterTop: 0.025, diameterBottom: 0.16, tessellation: 8 }, scene), new Vector3(-0.16, -0.88, -0.3), flame);
  add("pilot-right-flame", MeshBuilder.CreateCylinder("right-flame", { height: 0.52, diameterTop: 0.025, diameterBottom: 0.16, tessellation: 8 }, scene), new Vector3(0.16, -0.88, -0.3), flame);

  return { root, leftThruster, rightThruster, parts };
}

export function animatePilot(rig: PilotRig, timeSeconds: number, boost: boolean): void {
  const pulse = 0.82 + Math.sin(timeSeconds * (boost ? 22 : 8)) * (boost ? 0.24 : 0.08);
  rig.leftThruster.scaling.y = pulse;
  rig.rightThruster.scaling.y = pulse;
  rig.root.position.y += 0; // Position is owned by the simulation.
}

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
  leftArmPivot: TransformNode;
  rightArmPivot: TransformNode;
  leftKneePivot: TransformNode;
  rightKneePivot: TransformNode;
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

  // Lightweight articulated flight silhouette: pivots animate while capsule
  // segments preserve a compact mesh count for mobile browsers.
  const makePivot = (name: string, position: Vector3): TransformNode => {
    const pivot = new TransformNode(name, scene);
    pivot.parent = root;
    pivot.position.copyFrom(position);
    return pivot;
  };
  const makeLimb = (
    name: string,
    parent: TransformNode,
    height: number,
    position: Vector3,
    material: StandardMaterial,
    radius = 0.115
  ): Mesh => {
    const segment = MeshBuilder.CreateCapsule(name, { height, radius, subdivisions: 1, tessellation: 8 }, scene);
    segment.parent = parent;
    segment.position.copyFrom(position);
    segment.material = material;
    parts.push(segment);
    return segment;
  };

  const leftArmPivot = makePivot("pilot-left-shoulder-joint", new Vector3(-0.36, 0.24, 0.02));
  const rightArmPivot = makePivot("pilot-right-shoulder-joint", new Vector3(0.36, 0.24, 0.02));
  const leftElbow = makePivot("pilot-left-elbow", new Vector3(-0.04, -0.34, -0.02));
  const rightElbow = makePivot("pilot-right-elbow", new Vector3(0.04, -0.34, -0.02));
  leftElbow.parent = leftArmPivot;
  rightElbow.parent = rightArmPivot;
  makeLimb("pilot-left-upper-arm", leftArmPivot, 0.48, new Vector3(-0.02, -0.16, 0), cyan);
  makeLimb("pilot-right-upper-arm", rightArmPivot, 0.48, new Vector3(0.02, -0.16, 0), cyan);
  makeLimb("pilot-left-forearm", leftElbow, 0.42, new Vector3(0, -0.17, 0.02), dark, 0.105);
  makeLimb("pilot-right-forearm", rightElbow, 0.42, new Vector3(0, -0.17, 0.02), dark, 0.105);
  makeLimb("pilot-left-glove", leftElbow, 0.2, new Vector3(0, -0.43, 0.06), cyan, 0.1);
  makeLimb("pilot-right-glove", rightElbow, 0.2, new Vector3(0, -0.43, 0.06), cyan, 0.1);

  const leftLegPivot = makePivot("pilot-left-hip-joint", new Vector3(-0.17, -0.43, -0.02));
  const rightLegPivot = makePivot("pilot-right-hip-joint", new Vector3(0.17, -0.43, -0.02));
  const leftKneePivot = makePivot("pilot-left-knee", new Vector3(0, -0.36, -0.02));
  const rightKneePivot = makePivot("pilot-right-knee", new Vector3(0, -0.36, -0.02));
  leftKneePivot.parent = leftLegPivot;
  rightKneePivot.parent = rightLegPivot;
  makeLimb("pilot-left-thigh", leftLegPivot, 0.5, new Vector3(0, -0.17, 0), dark, 0.14);
  makeLimb("pilot-right-thigh", rightLegPivot, 0.5, new Vector3(0, -0.17, 0), dark, 0.14);
  makeLimb("pilot-left-shin", leftKneePivot, 0.46, new Vector3(0, -0.16, -0.02), cyan, 0.12);
  makeLimb("pilot-right-shin", rightKneePivot, 0.46, new Vector3(0, -0.16, -0.02), cyan, 0.12);
  makeLimb("pilot-left-boot", leftKneePivot, 0.22, new Vector3(0, -0.39, 0.08), dark, 0.13);
  makeLimb("pilot-right-boot", rightKneePivot, 0.22, new Vector3(0, -0.39, 0.08), dark, 0.13);

  const leftThruster = add("pilot-left-thruster", MeshBuilder.CreateCylinder("left-thruster", { height: 0.48, diameter: 0.2 }, scene), new Vector3(-0.16, -0.42, -0.3), visor);
  const rightThruster = add("pilot-right-thruster", MeshBuilder.CreateCylinder("right-thruster", { height: 0.48, diameter: 0.2 }, scene), new Vector3(0.16, -0.42, -0.3), visor);
  add("pilot-left-flame", MeshBuilder.CreateCylinder("left-flame", { height: 0.52, diameterTop: 0.025, diameterBottom: 0.16, tessellation: 8 }, scene), new Vector3(-0.16, -0.88, -0.3), flame);
  add("pilot-right-flame", MeshBuilder.CreateCylinder("right-flame", { height: 0.52, diameterTop: 0.025, diameterBottom: 0.16, tessellation: 8 }, scene), new Vector3(0.16, -0.88, -0.3), flame);

  return { root, leftThruster, rightThruster, parts, leftArmPivot, rightArmPivot, leftKneePivot, rightKneePivot };
}

export function animatePilot(rig: PilotRig, timeSeconds: number, boost: boolean): void {
  const pulse = 0.82 + Math.sin(timeSeconds * (boost ? 22 : 8)) * (boost ? 0.24 : 0.08);
  rig.leftThruster.scaling.y = pulse;
  rig.rightThruster.scaling.y = pulse;
  const flightSway = Math.sin(timeSeconds * (boost ? 15 : 6));
  rig.leftArmPivot.rotation.z = -0.55 + flightSway * 0.08;
  rig.rightArmPivot.rotation.z = 0.55 - flightSway * 0.08;
  rig.leftArmPivot.rotation.x = boost ? -0.18 : 0.04;
  rig.rightArmPivot.rotation.x = boost ? -0.18 : 0.04;
  rig.leftKneePivot.rotation.x = -0.18 + flightSway * 0.12;
  rig.rightKneePivot.rotation.x = -0.18 - flightSway * 0.12;
}

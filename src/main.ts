import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Engine } from "@babylonjs/core/Engines/engine";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Scene } from "@babylonjs/core/scene";
import "./style.css";
import {
  createInitialState,
  generateObstacleCourse,
  stepSimulation,
  type InputState,
  type Obstacle,
  type SimulationState
} from "./game/simulation";

const canvas = document.querySelector<HTMLCanvasElement>("#game-canvas");
const scoreElement = document.querySelector<HTMLElement>("#score")!;
const messageElement = document.querySelector<HTMLElement>("#message")!;
if (!canvas) throw new Error("Game canvas is missing.");

const engine = new Engine(canvas, true, {
  preserveDrawingBuffer: false,
  stencil: true,
  antialias: false,
  adaptToDeviceRatio: false
});
// Cap effective render density on high-DPI phones to protect fill-rate.
engine.setHardwareScalingLevel(Math.max(1, window.devicePixelRatio / 1.5));
const scene = new Scene(engine);
scene.clearColor = new Color4(0.025, 0.035, 0.085, 1);

const camera = new ArcRotateCamera(
  "runner-camera",
  -Math.PI / 2,
  Math.PI / 2.35,
  15,
  new Vector3(0, 2.2, 0),
  scene
);
camera.attachControl(canvas, false);
camera.lowerRadiusLimit = 15;
camera.upperRadiusLimit = 15;
camera.inputs.clear();

new HemisphericLight("ambient", new Vector3(0, 1, 0), scene).intensity = 0.8;

function material(name: string, color: Color3, emissive = Color3.Black()): StandardMaterial {
  const result = new StandardMaterial(name, scene);
  result.diffuseColor = color;
  result.emissiveColor = emissive;
  return result;
}

const pilotMat = material("pilot-cyan", new Color3(0.05, 0.8, 1), new Color3(0.02, 0.45, 0.8));
const pilotDarkMat = material("pilot-outline", new Color3(0.008, 0.012, 0.035));
const visorMat = material("pilot-visor", new Color3(0.03, 0.1, 0.2), new Color3(0.01, 0.45, 0.8));
const magentaMat = material("hazard-magenta", new Color3(0.9, 0.05, 0.55), new Color3(0.55, 0.01, 0.22));
const floorMat = material("floor", new Color3(0.035, 0.055, 0.12), new Color3(0.015, 0.025, 0.08));
const railMat = material("rails", new Color3(0.02, 0.45, 0.62), new Color3(0.01, 0.3, 0.5));

const floor = MeshBuilder.CreateBox("track", { width: 10, height: 0.15, depth: 240 }, scene);
floor.position.set(0, -0.15, 110);
floor.material = floorMat;

for (const x of [-4.8, 4.8]) {
  const rail = MeshBuilder.CreateBox("neon-rail", { width: 0.08, height: 0.08, depth: 240 }, scene);
  rail.position.set(x, 0.04, 110);
  rail.material = railMat;
}

// Sparse runway markers add depth cues without expensive post-processing.
for (let index = 0; index < 22; index += 1) {
  const marker = MeshBuilder.CreateBox(`runway-marker-${index}`, {
    width: 8.7, height: 0.025, depth: 0.045
  }, scene);
  marker.position.set(0, -0.055, 4 + index * 10);
  marker.material = railMat;
}

const pilot = new TransformNode("neon-rush-pilot", scene);
pilot.position.set(0, 1.5, 0);

function pilotPart(name: string, mesh: Mesh, position: Vector3, material: StandardMaterial): Mesh {
  mesh.name = name;
  mesh.parent = pilot;
  mesh.position.copyFrom(position);
  mesh.material = material;
  return mesh;
}

// A procedural silhouette placeholder: dark armor shell, cyan plates and a forward-facing visor.
// This is intentionally modular so a production rigged model can replace it later.
pilotPart("pilot-body-shell",
  MeshBuilder.CreateCapsule("body-shell", { radius: 0.34, height: 1.18 }, scene),
  new Vector3(0, 0, 0), pilotDarkMat);
pilotPart("pilot-chest-plate",
  MeshBuilder.CreateBox("chest-plate", { width: 0.52, height: 0.42, depth: 0.24 }, scene),
  new Vector3(0, 0.08, 0.16), pilotMat);
pilotPart("pilot-helmet-shell",
  MeshBuilder.CreateSphere("helmet-shell", { diameter: 0.76, segments: 12 }, scene),
  new Vector3(0, 0.62, 0.02), pilotDarkMat);
pilotPart("pilot-visor",
  MeshBuilder.CreateBox("visor", { width: 0.52, height: 0.2, depth: 0.1 }, scene),
  new Vector3(0, 0.65, 0.34), visorMat);
pilotPart("pilot-left-shoulder",
  MeshBuilder.CreateSphere("left-shoulder", { diameter: 0.38, segments: 10 }, scene),
  new Vector3(-0.39, 0.22, 0.04), pilotMat);
pilotPart("pilot-right-shoulder",
  MeshBuilder.CreateSphere("right-shoulder", { diameter: 0.38, segments: 10 }, scene),
  new Vector3(0.39, 0.22, 0.04), pilotMat);
pilotPart("pilot-backpack",
  MeshBuilder.CreateBox("backpack", { width: 0.48, height: 0.55, depth: 0.28 }, scene),
  new Vector3(0, 0.04, -0.3), pilotDarkMat);
pilotPart("pilot-left-fin",
  MeshBuilder.CreateBox("left-fin", { width: 0.18, height: 0.68, depth: 0.42 }, scene),
  new Vector3(-0.42, -0.02, -0.24), pilotMat);
pilotPart("pilot-right-fin",
  MeshBuilder.CreateBox("right-fin", { width: 0.18, height: 0.68, depth: 0.42 }, scene),
  new Vector3(0.42, -0.02, -0.24), pilotMat);
pilotPart("pilot-left-thruster",
  MeshBuilder.CreateCylinder("left-thruster", { height: 0.48, diameter: 0.2 }, scene),
  new Vector3(-0.16, -0.42, -0.3), visorMat);
pilotPart("pilot-right-thruster",
  MeshBuilder.CreateCylinder("right-thruster", { height: 0.48, diameter: 0.2 }, scene),
  new Vector3(0.16, -0.42, -0.3), visorMat);

const obstacles: Obstacle[] = generateObstacleCourse(18, 0x4e454f);

const obstacleMeshes = new Map<string, Mesh>();
for (const obstacle of obstacles) {
  const mesh = MeshBuilder.CreateBox(obstacle.id, {
    width: obstacle.width,
    height: obstacle.height,
    depth: 0.9
  }, scene);
  mesh.position.set(obstacle.x, obstacle.y, obstacle.z);
  mesh.material = magentaMat;
  obstacleMeshes.set(obstacle.id, mesh);
}

const input: InputState = { left: false, right: false, boost: false };
let state: SimulationState = createInitialState(obstacles);
let lastFrame = performance.now();

function setKey(key: string, pressed: boolean): void {
  if (key === "ArrowLeft" || key.toLowerCase() === "a") input.left = pressed;
  if (key === "ArrowRight" || key.toLowerCase() === "d") input.right = pressed;
  if (key === " " || key === "ArrowUp" || key.toLowerCase() === "w") input.boost = pressed;
}
window.addEventListener("keydown", (event) => {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", " "].includes(event.key)) event.preventDefault();
  setKey(event.key, true);
  if (state.status === "crashed" && event.key === "Enter") restart();
});
window.addEventListener("keyup", (event) => setKey(event.key, false));
window.addEventListener("blur", () => {
  input.left = false; input.right = false; input.boost = false;
});

document.querySelectorAll<HTMLButtonElement>("[data-control]").forEach((button) => {
  const control = button.dataset.control;
  const set = (pressed: boolean) => {
    if (control === "left") input.left = pressed;
    if (control === "right") input.right = pressed;
    if (control === "boost") input.boost = pressed;
  };
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    if (state.status === "crashed") restart();
    button.setPointerCapture(event.pointerId);
    set(true);
  });
  for (const eventName of ["pointerup", "pointercancel", "lostpointercapture"]) {
    button.addEventListener(eventName, () => set(false));
  }
});

function restart(): void {
  state = createInitialState(obstacles);
  for (const obstacle of obstacles) {
    const mesh = obstacleMeshes.get(obstacle.id);
    if (mesh) {
      mesh.position.z = obstacle.z;
      mesh.setEnabled(true);
    }
  }
  messageElement.textContent = "TAP / SPACE TO BOOST · A/D OR ←/→ TO MOVE";
  lastFrame = performance.now();
}

function render(): void {
  const now = performance.now();
  const dt = (now - lastFrame) / 1000;
  lastFrame = now;

  if (state.status === "running") {
    state = stepSimulation(state, input, dt);
    pilot.position.x = state.x;
    pilot.position.y = state.y;
    pilot.rotation.z += ((input.left ? 0.16 : input.right ? -0.16 : 0) - pilot.rotation.z) * Math.min(1, dt * 9);
    const activeObstacleIds = new Set(state.obstacles.map((obstacle) => obstacle.id));
    for (const obstacle of state.obstacles) {
      const mesh = obstacleMeshes.get(obstacle.id);
      if (mesh) mesh.position.z = obstacle.z;
    }
    for (const [id, mesh] of obstacleMeshes) {
      if (!activeObstacleIds.has(id)) mesh.setEnabled(false);
    }
    scoreElement.textContent = String(state.score).padStart(5, "0");
    if (state.status === "crashed") {
      messageElement.textContent = "SIGNAL LOST · TAP A CONTROL OR PRESS ENTER";
    }
  }

  scene.render();
}

engine.runRenderLoop(render);
window.addEventListener("resize", () => engine.resize());


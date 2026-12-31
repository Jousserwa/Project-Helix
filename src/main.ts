import {
  ArcRotateCamera,
  Color3,
  Color4,
  Engine,
  HemisphericLight,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  Vector3
} from "@babylonjs/core";
import "./style.css";
import {
  createInitialState,
  stepSimulation,
  type InputState,
  type Obstacle,
  type SimulationState
} from "./game/simulation";

const canvas = document.querySelector<HTMLCanvasElement>("#game-canvas");
const scoreElement = document.querySelector<HTMLElement>("#score");
const messageElement = document.querySelector<HTMLElement>("#message");
if (!canvas || !scoreElement || !messageElement) throw new Error("Game UI elements are missing.");

const engine = new Engine(canvas, true, {
  preserveDrawingBuffer: false,
  stencil: true,
  antialias: true,
  adaptToDeviceRatio: true
});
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

function material(name: string, color: Color3, emissive = Color3.Black): StandardMaterial {
  const result = new StandardMaterial(name, scene);
  result.diffuseColor = color;
  result.emissiveColor = emissive;
  return result;
}

const pilotMat = material("pilot-cyan", new Color3(0.05, 0.8, 1), new Color3(0.02, 0.45, 0.8));
const magentaMat = material("hazard-magenta", new Color3(0.9, 0.05, 0.55), new Color3(0.55, 0.01, 0.22));
const floorMat = material("floor", new Color3(0.035, 0.055, 0.12), new Color3(0.015, 0.025, 0.08));
const railMat = material("rails", new Color3(0.02, 0.45, 0.62), new Color3(0.01, 0.3, 0.5));

const floor = MeshBuilder.CreateBox("track", { width: 10, height: 0.15, depth: 80 }, scene);
floor.position.set(0, -0.15, 25);
floor.material = floorMat;

for (const x of [-4.8, 4.8]) {
  const rail = MeshBuilder.CreateBox("neon-rail", { width: 0.08, height: 0.08, depth: 80 }, scene);
  rail.position.set(x, 0.04, 25);
  rail.material = railMat;
}

const pilot = MeshBuilder.CreateCapsule("pilot-proxy", { radius: 0.38, height: 1.35 }, scene);
pilot.position.set(0, 1.5, 0);
pilot.material = pilotMat;

const obstacles: Obstacle[] = [
  { id: "gate-a", x: -1.7, y: 1.45, width: 1.5, height: 2.2, z: 14 },
  { id: "gate-b", x: 1.7, y: 2.3, width: 1.5, height: 1.3, z: 25 },
  { id: "gate-c", x: 0, y: 1.4, width: 1.5, height: 2.2, z: 36 },
  { id: "gate-d", x: -2.7, y: 2.4, width: 1.2, height: 1.2, z: 47 }
];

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


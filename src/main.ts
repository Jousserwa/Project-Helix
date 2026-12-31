import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Engine } from "@babylonjs/core/Engines/engine";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Scene } from "@babylonjs/core/scene";
import { createPilotRig, animatePilot } from "./game/pilot";
import { loadCharacterGlb, playCharacterAnimation, type LoadedCharacter } from "./game/characterAssets";
import { createBlackoutTrack } from "./game/world";
import { getBlackoutGridEvent } from "./game/blackoutEvents";
import "./style.css";
import {
  createInitialState,
  generateObstacleCourse,
  getHazardGuidance,
  getUpcomingHazard,
  getHazardEtaSeconds,
  getCourseDifficulty,
  stepSimulation,
  type InputState,
  type Obstacle,
  type SimulationState
} from "./game/simulation";

const canvas = document.querySelector<HTMLCanvasElement>("#game-canvas");
const scoreElement = document.querySelector<HTMLElement>("#score")!;
const messageElement = document.querySelector<HTMLElement>("#message")!;
const boostFill = document.querySelector<HTMLElement>("#boost-fill")!;
const boostValue = document.querySelector<HTMLElement>("#boost-value")!;
const hazardWarning = document.querySelector<HTMLElement>("#hazard-warning")!;
const hazardName = document.querySelector<HTMLElement>("#hazard-name")!;
const hazardAction = document.querySelector<HTMLElement>("#hazard-action")!;
const hazardDistance = document.querySelector<HTMLElement>("#hazard-distance")!;
const courseThreat = document.querySelector<HTMLElement>("#course-threat")!;
const worldEvent = document.querySelector<HTMLElement>("#world-event")!;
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

const updateBlackoutTrack = createBlackoutTrack(scene);
const pilot = createPilotRig(scene);
let importedPilot: LoadedCharacter | null = null;
let importedPilotAnimation = "";
const pilotModelUrl = import.meta.env.VITE_PILOT_MODEL_URL;

if (pilotModelUrl) {
  void loadCharacterGlb(scene, pilotModelUrl).then((character) => {
    importedPilot = character;
    importedPilot.root.position.copyFrom(pilot.root.position);
    importedPilot.root.rotation.copyFrom(pilot.root.rotation);
    pilot.root.setEnabled(false);
    if (playCharacterAnimation(importedPilot, "fly")) importedPilotAnimation = "fly";
  }).catch((error: unknown) => {
    console.warn("Pilot GLB could not be loaded; keeping procedural fallback.", error);
  });
}

const obstacles: Obstacle[] = generateObstacleCourse(18, 0x4e454f);
const hazardMaterial = new StandardMaterial("hazard-magenta", scene);
hazardMaterial.diffuseColor = new Color3(0.9, 0.05, 0.55);
hazardMaterial.emissiveColor = new Color3(0.55, 0.01, 0.22);

const obstacleMeshes = new Map<string, Mesh>();
function createObstacleMesh(obstacle: Obstacle): Mesh {
  const mesh = obstacle.kind === "pillar"
    ? MeshBuilder.CreateCylinder(obstacle.id, {
        height: obstacle.height,
        diameter: obstacle.width,
        tessellation: 8
      }, scene)
    : MeshBuilder.CreateBox(obstacle.id, {
        width: obstacle.width,
        height: obstacle.height,
        depth: obstacle.kind === "beam" ? 1.25 : 0.9
      }, scene);
  mesh.position.set(obstacle.x, obstacle.y, obstacle.z);
  mesh.material = hazardMaterial;
  obstacleMeshes.set(obstacle.id, mesh);
  return mesh;
}
for (const obstacle of obstacles) createObstacleMesh(obstacle);

const input: InputState = { left: false, right: false, boost: false };
const COURSE_SEED = 0x4e454f;
let state: SimulationState = createInitialState(obstacles, COURSE_SEED);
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

// Prevent Android's long-press text-selection and context menus on game controls.
const touchControls = document.querySelector<HTMLElement>("#touch-controls");
touchControls?.addEventListener("contextmenu", (event) => event.preventDefault());
touchControls?.addEventListener("selectstart", (event) => event.preventDefault());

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
  state = createInitialState(obstacles, COURSE_SEED);
  for (const mesh of obstacleMeshes.values()) mesh.dispose();
  obstacleMeshes.clear();
  for (const obstacle of obstacles) createObstacleMesh(obstacle);
  messageElement.textContent = "BOOST TO CLIMB · RELEASE TO STAY LOW · A/D OR ←/→ MOVE";
  hazardWarning.hidden = true;
  lastFrame = performance.now();
}

function render(): void {
  const now = performance.now();
  const dt = (now - lastFrame) / 1000;
  lastFrame = now;

  if (state.status === "running") {
    state = stepSimulation(state, input, dt);
    updateBlackoutTrack(state.distance);
    const eventSpeed = getCourseDifficulty(state.distance).worldSpeed;
    const gridEvent = getBlackoutGridEvent(state.distance, eventSpeed);
    worldEvent.textContent = gridEvent.secondsUntilSurge === null
      ? gridEvent.label
      : `${gridEvent.label} · ${gridEvent.secondsUntilSurge.toFixed(1)}s`;
    worldEvent.dataset.phase = gridEvent.phase;
    const targetBank = input.left ? 0.16 : input.right ? -0.16 : 0;
    if (importedPilot) {
      importedPilot.root.position.x = state.x;
      importedPilot.root.position.y = state.y;
      importedPilot.root.rotation.z += (targetBank - importedPilot.root.rotation.z) * Math.min(1, dt * 9);
      const nextAnimation = input.boost ? "boost" : "fly";
      if (nextAnimation !== importedPilotAnimation && playCharacterAnimation(importedPilot, nextAnimation)) {
        importedPilotAnimation = nextAnimation;
      }
    } else {
      pilot.root.position.x = state.x;
      pilot.root.position.y = state.y;
      pilot.root.rotation.z += (targetBank - pilot.root.rotation.z) * Math.min(1, dt * 9);
      animatePilot(pilot, now / 1000, input.boost);
    }
    const activeObstacleIds = new Set(state.obstacles.map((obstacle) => obstacle.id));
    for (const obstacle of state.obstacles) {
      const mesh = obstacleMeshes.get(obstacle.id) ?? createObstacleMesh(obstacle);
      mesh.position.set(obstacle.x, obstacle.y, obstacle.z);
      mesh.setEnabled(true);
    }
    // Dispose passed hazards instead of retaining an ever-growing mesh cache.
    for (const [id, mesh] of obstacleMeshes) {
      if (!activeObstacleIds.has(id)) {
        mesh.dispose();
        obstacleMeshes.delete(id);
      }
    }
    const upcomingHazard = getUpcomingHazard(state.obstacles);
    if (upcomingHazard) {
      const guidance = getHazardGuidance(upcomingHazard);
      hazardWarning.hidden = false;
      hazardName.textContent = guidance.label;
      hazardAction.textContent = guidance.instruction;
      const currentDifficulty = getCourseDifficulty(state.distance);
      const eta = getHazardEtaSeconds(upcomingHazard, currentDifficulty.worldSpeed);
      hazardDistance.textContent = eta < 1 ? `IN ${eta.toFixed(1)}s · PREPARE` : `IN ${eta.toFixed(1)}s`;
    } else {
      hazardWarning.hidden = true;
    }
    const difficulty = getCourseDifficulty(state.distance);
    courseThreat.textContent = difficulty.distanceToNextTier === null
      ? `THREAT ${String(difficulty.level).padStart(2, "0")} · MAX THREAT`
      : `THREAT ${String(difficulty.level).padStart(2, "0")} · ${Math.ceil(difficulty.distanceToNextTier)}m TO SURGE`;
    scoreElement.textContent = String(state.score).padStart(5, "0");
    const energyPercent = Math.round(state.boostEnergy);
    boostFill.style.width = `${energyPercent}%`;
    boostFill.dataset.level = energyPercent <= 20 ? "low" : energyPercent <= 50 ? "mid" : "high";
    boostValue.textContent = `${energyPercent}%`;
    boostFill.setAttribute("aria-valuenow", String(energyPercent));
    if (state.status === "crashed") {
      hazardWarning.hidden = true;
      messageElement.textContent = "SIGNAL LOST · TAP A CONTROL OR PRESS ENTER";
    }
  }

  scene.render();
}

engine.runRenderLoop(render);
window.addEventListener("resize", () => engine.resize());

// Suspend simulation and rendering while the tab is backgrounded.
document.addEventListener("visibilitychange", () => {
  input.left = false;
  input.right = false;
  input.boost = false;

  if (document.hidden) {
    engine.stopRenderLoop(render);
    if (state.status === "running") messageElement.textContent = "PAUSED · RETURN TO RESUME";
    return;
  }

  lastFrame = performance.now();
  if (state.status === "running") {
    messageElement.textContent = "BOOST TO CLIMB · RELEASE TO STAY LOW · A/D OR ←/→ MOVE";
  }
  engine.runRenderLoop(render);
});

window.addEventListener("pagehide", () => {
  engine.stopRenderLoop(render);
  scene.dispose();
  engine.dispose();
}, { once: true });


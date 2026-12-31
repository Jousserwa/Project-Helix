export interface InputState {
  left: boolean;
  right: boolean;
  boost: boolean;
}

export interface Obstacle {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  z: number;
}

export interface SimulationConfig {
  gravity: number;
  horizontalSpeed: number;
  boostAcceleration: number;
  maxFallSpeed: number;
  worldSpeed: number;
  collisionDepth: number;
}

export interface SimulationState {
  x: number;
  y: number;
  velocityY: number;
  distance: number;
  score: number;
  status: "running" | "crashed";
  obstacles: Obstacle[];
}

export const DEFAULT_CONFIG: Readonly<SimulationConfig> = Object.freeze({
  gravity: 18,
  horizontalSpeed: 7,
  boostAcceleration: 30,
  maxFallSpeed: 14,
  worldSpeed: 10,
  collisionDepth: 1.15
});

export function createInitialState(obstacles: Obstacle[] = []): SimulationState {
  return {
    x: 0,
    y: 1.5,
    velocityY: 0,
    distance: 0,
    score: 0,
    status: "running",
    obstacles: obstacles.map((obstacle) => ({ ...obstacle }))
  };
}

export function stepSimulation(
  previous: SimulationState,
  input: InputState,
  deltaSeconds: number,
  config: Readonly<SimulationConfig> = DEFAULT_CONFIG
): SimulationState {
  if (previous.status === "crashed" || deltaSeconds <= 0) return previous;

  // Clamp large frame gaps so tab switching cannot produce giant physics steps.
  const dt = Math.min(deltaSeconds, 1 / 20);
  const direction = Number(input.right) - Number(input.left);
  const x = Math.max(-4.2, Math.min(4.2, previous.x + direction * config.horizontalSpeed * dt));

  let velocityY = previous.velocityY - config.gravity * dt;
  if (input.boost) velocityY += config.boostAcceleration * dt;
  velocityY = Math.max(-config.maxFallSpeed, Math.min(9, velocityY));
  const y = Math.max(0.35, previous.y + velocityY * dt);
  if (y === 0.35 && velocityY < 0) velocityY = 0;

  const distance = previous.distance + config.worldSpeed * dt;
  const obstacles = previous.obstacles.map((obstacle) => ({
    ...obstacle,
    z: obstacle.z - config.worldSpeed * dt
  }));

  const pilot = { halfWidth: 0.42, halfHeight: 0.48 };
  const crashed = obstacles.some((obstacle) => {
    const overlapsDepth = Math.abs(obstacle.z) <= config.collisionDepth;
    const overlapsX = Math.abs(x - obstacle.x) < pilot.halfWidth + obstacle.width / 2;
    const overlapsY = Math.abs(y - obstacle.y) < pilot.halfHeight + obstacle.height / 2;
    return overlapsDepth && overlapsX && overlapsY;
  });

  return {
    x,
    y,
    velocityY,
    distance,
    score: Math.floor(distance * 10),
    status: crashed ? "crashed" : "running",
    obstacles: obstacles.filter((obstacle) => obstacle.z > -3)
  };
}
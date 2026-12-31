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
  kind?: "block" | "pillar" | "beam";
}

export interface SimulationConfig {
  gravity: number;
  horizontalSpeed: number;
  boostAcceleration: number;
  maxFallSpeed: number;
  worldSpeed: number;
  collisionDepth: number;
  boostDrainPerSecond: number;
  boostRechargePerSecond: number;
}

export interface SimulationState {
  x: number;
  y: number;
  velocityY: number;
  distance: number;
  score: number;
  status: "running" | "crashed";
  obstacles: Obstacle[];
  nextObstacleIndex: number;
  courseSeed?: number;
  boostEnergy: number;
  boostLocked: boolean;
}

export const DEFAULT_CONFIG: Readonly<SimulationConfig> = Object.freeze({
  gravity: 18,
  horizontalSpeed: 7,
  boostAcceleration: 30,
  maxFallSpeed: 14,
  worldSpeed: 10,
  collisionDepth: 1.15,
  boostDrainPerSecond: 38,
  boostRechargePerSecond: 24
});

export interface CourseDifficulty {
  tier: number;
  level: number;
  worldSpeed: number;
  distanceToNextTier: number | null;
}

export function getCourseDifficulty(distance: number, baseWorldSpeed = DEFAULT_CONFIG.worldSpeed): CourseDifficulty {
  const tier = Math.min(5, Math.floor(Math.max(0, distance) / 250));
  const nextThreshold = (tier + 1) * 250;
  return {
    tier,
    level: tier + 1,
    worldSpeed: baseWorldSpeed + tier * 0.8,
    distanceToNextTier: tier === 5 ? null : Math.max(0, nextThreshold - Math.max(0, distance))
  };
}

export function generateObstacleCourse(count = 18, seed = 0x4e454f): Obstacle[] {
  // Small seeded PRNG keeps courses reproducible in tests and replay data.
  let value = seed >>> 0;
  const random = () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
  const lanes = [-2.8, 0, 2.8];
  const course: Obstacle[] = [];
  let previousLane = -1;
  for (let index = 0; index < count; index += 1) {
    let lane = Math.floor(random() * lanes.length);
    if (lane === previousLane) lane = (lane + 1 + Math.floor(random() * 2)) % lanes.length;
    previousLane = lane;
    // A seeded hazard mix adds distinct silhouettes without sacrificing replayability.
    const roll = random();
    const kind: Obstacle["kind"] = roll < 0.48 ? "block" : roll < 0.76 ? "pillar" : "beam";
    const shape = kind === "pillar"
      ? { y: 1.75, width: 0.95, height: 3.2 }
      : kind === "beam"
        ? { y: 2.55, width: 2.25, height: 0.72 }
        : { y: 1.35, width: 1.65, height: 2.5 };
    course.push({
      id: `course-gate-${index + 1}`,
      x: lanes[lane],
      ...shape,
      z: 15 + index * 11,
      kind
    });
  }
  return course;
}

export interface HazardGuidance {
  label: string;
  instruction: string;
}

export function getHazardGuidance(obstacle: Obstacle): HazardGuidance {
  switch (obstacle.kind) {
    case "block": return { label: "GROUND BLOCK", instruction: "CLIMB" };
    case "beam": return { label: "OVERHEAD BEAM", instruction: "RELEASE BOOST" };
    case "pillar": return { label: "ENERGY PILLAR", instruction: "SHIFT LANE" };
    default: return { label: "UNKNOWN HAZARD", instruction: "AVOID" };
  }
}

export function getUpcomingHazard(
  obstacles: readonly Obstacle[],
  collisionDepth = DEFAULT_CONFIG.collisionDepth,
  warningDistance = 55
): Obstacle | undefined {
  return obstacles
    .filter((obstacle) => obstacle.z > collisionDepth && obstacle.z <= warningDistance)
    .reduce<Obstacle | undefined>(
      (nearest, obstacle) => !nearest || obstacle.z < nearest.z ? obstacle : nearest,
      undefined
    );
}

export function getHazardEtaSeconds(
  obstacle: Obstacle,
  worldSpeed: number,
  collisionDepth = DEFAULT_CONFIG.collisionDepth
): number {
  if (!Number.isFinite(worldSpeed) || worldSpeed <= 0) {
    throw new RangeError("Hazard ETA requires a finite, positive world speed.");
  }
  if (!Number.isFinite(collisionDepth) || collisionDepth < 0) {
    throw new RangeError("Collision depth must be finite and non-negative.");
  }
  return Math.max(0, (obstacle.z - collisionDepth) / worldSpeed);
}

export function createInitialState(obstacles: Obstacle[] = [], courseSeed?: number): SimulationState {
  return {
    x: 0,
    y: 1.5,
    velocityY: 0,
    distance: 0,
    score: 0,
    status: "running",
    obstacles: obstacles.map((obstacle) => ({ ...obstacle })),
    nextObstacleIndex: obstacles.length,
    courseSeed,
    boostEnergy: 100,
    boostLocked: false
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

  const boostLocked = previous.boostLocked && input.boost;
  const boostActive = input.boost && previous.boostEnergy > 0 && !previous.boostLocked;
  const boostEnergy = Math.max(0, Math.min(100,
    previous.boostEnergy + (boostActive ? -config.boostDrainPerSecond : config.boostRechargePerSecond) * dt
  ));
  const nextBoostLocked = boostActive && boostEnergy <= 0 ? true : boostLocked;

  let velocityY = previous.velocityY - config.gravity * dt;
  if (boostActive) velocityY += config.boostAcceleration * dt;
  velocityY = Math.max(-config.maxFallSpeed, Math.min(9, velocityY));
  const y = Math.max(0.35, previous.y + velocityY * dt);
  if (y === 0.35 && velocityY < 0) velocityY = 0;

  const difficulty = getCourseDifficulty(previous.distance, config.worldSpeed);
  const worldSpeed = difficulty.worldSpeed;
  const distance = previous.distance + worldSpeed * dt;
  const obstacles = previous.obstacles.map((obstacle) => ({
    ...obstacle,
    z: obstacle.z - worldSpeed * dt
  }));

  const pilot = { halfWidth: 0.42, halfHeight: 0.48 };
  const crashed = obstacles.some((obstacle) => {
    const overlapsDepth = Math.abs(obstacle.z) <= config.collisionDepth;
    const overlapsX = Math.abs(x - obstacle.x) < pilot.halfWidth + obstacle.width / 2;
    const overlapsY = Math.abs(y - obstacle.y) < pilot.halfHeight + obstacle.height / 2;
    return overlapsDepth && overlapsX && overlapsY;
  });

  const remainingObstacles = obstacles.filter((obstacle) => obstacle.z > -3);
  let nextObstacleIndex = previous.nextObstacleIndex;

  // Keep a reserve of upcoming gates so the course never runs out.
  if (previous.courseSeed !== undefined) {
    const furthestObstacle = remainingObstacles.reduce((furthest, obstacle) => Math.max(furthest, obstacle.z), -Infinity);
    if (furthestObstacle < 160) {
      const batchSize = 8;
      const nextBatch = generateObstacleCourse(nextObstacleIndex + batchSize, previous.courseSeed)
        .slice(nextObstacleIndex)
        .map((obstacle) => ({ ...obstacle, z: obstacle.z - distance }));
      remainingObstacles.push(...nextBatch);
      nextObstacleIndex += batchSize;
    }
  }

  return {
    x,
    y,
    velocityY,
    distance,
    score: Math.floor(distance * 10),
    status: crashed ? "crashed" : "running",
    obstacles: remainingObstacles,
    nextObstacleIndex,
    courseSeed: previous.courseSeed,
    boostEnergy,
    boostLocked: nextBoostLocked
  };
}
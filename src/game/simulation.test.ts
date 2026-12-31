import { describe, expect, it } from "vitest";
import {
  createInitialState,
  generateObstacleCourse,
  getHazardGuidance,
  getUpcomingHazard,
  getHazardEtaSeconds,
  getCourseDifficulty,
  stepSimulation,
  type InputState,
  type Obstacle
} from "./simulation";

const neutral: InputState = { left: false, right: false, boost: false };

describe("runner simulation", () => {
  it("moves horizontally and respects lane bounds", () => {
    const start = createInitialState();
    const moved = stepSimulation(start, { ...neutral, right: true }, 0.05);
    expect(moved.x).toBeGreaterThan(start.x);

    const farRight = { ...start, x: 4.19 };
    expect(stepSimulation(farRight, { ...neutral, right: true }, 0.05).x).toBeLessThanOrEqual(4.2);
  });

  it("boosts upward against gravity", () => {
    const start = createInitialState();
    const boosted = stepSimulation(start, { ...neutral, boost: true }, 0.05);
    const falling = stepSimulation(start, neutral, 0.05);
    expect(boosted.y).toBeGreaterThan(falling.y);
  });

  it("drains boost energy while boosting and recharges when released", () => {
    const start = createInitialState();
    const boosted = stepSimulation(start, { ...neutral, boost: true }, 0.05);
    const released = stepSimulation(boosted, neutral, 0.05);
    expect(boosted.boostEnergy).toBeLessThan(start.boostEnergy);
    expect(released.boostEnergy).toBeGreaterThan(boosted.boostEnergy);
  });

  it("locks boost after depletion until the player releases the control", () => {
    let state = createInitialState();
    const heldBoost = { ...neutral, boost: true };
    for (let frame = 0; frame < 60 && !state.boostLocked; frame += 1) {
      state = stepSimulation(state, heldBoost, 0.05);
    }
    expect(state.boostEnergy).toBe(0);
    expect(state.boostLocked).toBe(true);
    const heldAfterDepletion = stepSimulation(state, heldBoost, 0.05);
    expect(heldAfterDepletion.boostEnergy).toBeGreaterThan(state.boostEnergy);
    expect(heldAfterDepletion.boostLocked).toBe(true);
    const released = stepSimulation(heldAfterDepletion, neutral, 0.05);
    expect(released.boostLocked).toBe(false);
  });

  it("advances distance and score deterministically", () => {
    const next = stepSimulation(createInitialState(), neutral, 0.05);
    expect(next.distance).toBeCloseTo(0.5);
    expect(next.score).toBe(5);
  });

  it("crashes when the pilot intersects an obstacle", () => {
    const obstacle: Obstacle = {
      id: "test-wall", x: 0, y: 1.5, width: 1, height: 1, z: 0.2
    };
    const next = stepSimulation(createInitialState([obstacle]), neutral, 0.01);
    expect(next.status).toBe("crashed");
  });

  it("requires the correct flight response for each hazard archetype", () => {
    const block: Obstacle = {
      id: "ground-block", x: 0, y: 1.35, width: 1.65, height: 2.5, z: 0.2, kind: "block"
    };
    const beam: Obstacle = {
      id: "overhead-beam", x: 0, y: 2.55, width: 2.25, height: 0.72, z: 0.2, kind: "beam"
    };
    const pillar: Obstacle = {
      id: "vertical-pillar", x: 0, y: 1.75, width: 0.95, height: 3.2, z: 0.2, kind: "pillar"
    };

    // Ground blocks demand a high jump; overhead beams reward staying low.
    expect(stepSimulation(createInitialState([block]), neutral, 0.01).status).toBe("crashed");
    expect(stepSimulation({ ...createInitialState([block]), y: 3.2 }, neutral, 0.01).status).toBe("running");
    expect(stepSimulation(createInitialState([beam]), neutral, 0.01).status).toBe("running");
    expect(stepSimulation({ ...createInitialState([beam]), y: 2.1 }, neutral, 0.01).status).toBe("crashed");

    // Pillars occupy the flight column, so the player must change lanes.
    expect(stepSimulation(createInitialState([pillar]), neutral, 0.01).status).toBe("crashed");
    expect(stepSimulation({ ...createInitialState([pillar]), x: 1.5 }, neutral, 0.01).status).toBe("running");
  });

  it("provides an unambiguous maneuver for every hazard archetype", () => {
    expect(getHazardGuidance({ id: "b", x: 0, y: 1, width: 1, height: 1, z: 10, kind: "block" }))
      .toEqual({ label: "GROUND BLOCK", instruction: "CLIMB" });
    expect(getHazardGuidance({ id: "o", x: 0, y: 2, width: 1, height: 1, z: 10, kind: "beam" }))
      .toEqual({ label: "OVERHEAD BEAM", instruction: "RELEASE BOOST" });
    expect(getHazardGuidance({ id: "p", x: 0, y: 1, width: 1, height: 1, z: 10, kind: "pillar" }))
      .toEqual({ label: "ENERGY PILLAR", instruction: "SHIFT LANE" });
    expect(getHazardGuidance({ id: "u", x: 0, y: 1, width: 1, height: 1, z: 10 }))
      .toEqual({ label: "UNKNOWN HAZARD", instruction: "AVOID" });
  });

  it("selects the nearest hazard before the collision boundary", () => {
    const far: Obstacle = { id: "far", x: 0, y: 1, width: 1, height: 1, z: 30 };
    const near: Obstacle = { id: "near", x: 0, y: 1, width: 1, height: 1, z: 6.35 };
    const alreadyAtCollision: Obstacle = { id: "passed", x: 0, y: 1, width: 1, height: 1, z: 1.1 };
    expect(getUpcomingHazard([far, alreadyAtCollision, near])?.id).toBe("near");
    expect(getUpcomingHazard([alreadyAtCollision])).toBeUndefined();
  });

  it("counts hazard ETA down to the actual collision-depth boundary", () => {
    const beam: Obstacle = { id: "beam", x: 0, y: 2.5, width: 2, height: 0.7, z: 6.35, kind: "beam" };
    expect(getHazardEtaSeconds(beam, 13)).toBeCloseTo(0.4);
    expect(getHazardEtaSeconds({ ...beam, z: 1 }, 13)).toBe(0);
    expect(() => getHazardEtaSeconds(beam, 0)).toThrow(RangeError);
  });

  it("raises course speed in six controlled tiers and then caps it", () => {
    expect(getCourseDifficulty(0)).toEqual({
      tier: 0, level: 1, worldSpeed: 10, distanceToNextTier: 250
    });
    expect(getCourseDifficulty(249.9).level).toBe(1);
    expect(getCourseDifficulty(250)).toEqual({
      tier: 1, level: 2, worldSpeed: 10.8, distanceToNextTier: 250
    });
    expect(getCourseDifficulty(1250)).toEqual({
      tier: 5, level: 6, worldSpeed: 14, distanceToNextTier: null
    });
    expect(getCourseDifficulty(-10).level).toBe(1);
  });

  it("uses the current difficulty speed for both distance and obstacle movement", () => {
    const obstacle: Obstacle = {
      id: "speed-check", x: 4.2, y: 1.5, width: 0.5, height: 0.5, z: 20
    };
    const start = { ...createInitialState([obstacle]), distance: 250, x: 4.2 };
    const next = stepSimulation(start, neutral, 0.05);
    expect(next.distance - start.distance).toBeCloseTo(0.54);
    expect(next.obstacles[0].z).toBeCloseTo(19.46);
  });

  it("generates repeatable obstacle courses from a seed", () => {
    expect(generateObstacleCourse(12, 1234)).toEqual(generateObstacleCourse(12, 1234));
    expect(generateObstacleCourse(12, 1234)).not.toEqual(generateObstacleCourse(12, 4321));
  });

  it("keeps generated gates inside the three playable lanes", () => {
    const course = generateObstacleCourse(30, 99);
    expect(course).toHaveLength(30);
    expect(course.every((gate) => [-2.8, 0, 2.8].includes(gate.x))).toBe(true);
    expect(course.every((gate, index) => gate.z === 15 + index * 11)).toBe(true);
  });

  it("mixes distinct hazard silhouettes deterministically with valid collision bounds", () => {
    const course = generateObstacleCourse(60, 2026);
    expect(new Set(course.map((hazard) => hazard.kind)).size).toBe(3);
    expect(course).toEqual(generateObstacleCourse(60, 2026));
    expect(course.every((hazard) => hazard.width > 0 && hazard.height > 0)).toBe(true);
    expect(course.filter((hazard) => hazard.kind === "pillar").every((hazard) => hazard.height > 2.5)).toBe(true);
    expect(course.filter((hazard) => hazard.kind === "beam").every((hazard) => hazard.width > 2)).toBe(true);
  });

  it("streams deterministic new obstacle waves before the course runs out", () => {
    const seed = 0x4e454f;
    const initialCourse = generateObstacleCourse(18, seed);
    let state = { ...createInitialState(initialCourse, seed), x: 4.2 };
    for (let frame = 0; frame < 110; frame += 1) state = stepSimulation(state, neutral, 0.05);

    expect(state.nextObstacleIndex).toBeGreaterThan(initialCourse.length);
    expect(state.obstacles.some((obstacle) => obstacle.z > 200)).toBe(true);
    expect(state.obstacles.every((obstacle) => obstacle.z > -3)).toBe(true);
  });

  it("does not advance a crashed simulation", () => {
    const crashed = { ...createInitialState(), status: "crashed" as const };
    expect(stepSimulation(crashed, neutral, 0.05)).toBe(crashed);
  });
});
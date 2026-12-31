import { describe, expect, it } from "vitest";
import {
  createInitialState,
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

  it("does not advance a crashed simulation", () => {
    const crashed = { ...createInitialState(), status: "crashed" as const };
    expect(stepSimulation(crashed, neutral, 0.05)).toBe(crashed);
  });
});
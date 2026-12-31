import { describe, expect, it } from "vitest";
import { getBlackoutGridEvent } from "./blackoutEvents";

describe("BLACKOUT transit grid events", () => {
  it("starts in a stable state and counts down to the warning window", () => {
    expect(getBlackoutGridEvent(0)).toEqual({
      phase: "stable", label: "GRID NOMINAL", intensity: 0.18, secondsUntilSurge: 12
    });
    expect(getBlackoutGridEvent(99).secondsUntilSurge).toBeCloseTo(2.1);
  });

  it("warns before the surge and never labels the warning as an active surge", () => {
    expect(getBlackoutGridEvent(100)).toEqual({
      phase: "warning", label: "GRID SURGE WARNING", intensity: 0.42, secondsUntilSurge: null
    });
    expect(getBlackoutGridEvent(119).phase).toBe("warning");
  });

  it("moves through surge and recovery phases", () => {
    expect(getBlackoutGridEvent(120)).toEqual({
      phase: "surge", label: "TRANSIT GRID SURGE", intensity: 1, secondsUntilSurge: null
    });
    expect(getBlackoutGridEvent(140).phase).toBe("recovery");
    expect(getBlackoutGridEvent(160).phase).toBe("stable");
  });

  it("uses the current course speed for the countdown", () => {
    expect(getBlackoutGridEvent(0, 10.8).secondsUntilSurge).toBeCloseTo(120 / 10.8);
    expect(getBlackoutGridEvent(0, 14).secondsUntilSurge).toBeCloseTo(120 / 14);
  });

  it("rejects invalid speed as well as invalid distance", () => {
    expect(() => getBlackoutGridEvent(0, 0)).toThrow(RangeError);
    expect(() => getBlackoutGridEvent(0, Number.NaN)).toThrow(RangeError);
    expect(() => getBlackoutGridEvent(-1)).toThrow(RangeError);
  });

  it("repeats predictably", () => {
    expect(getBlackoutGridEvent(180)).toEqual(getBlackoutGridEvent(0));
    expect(getBlackoutGridEvent(300)).toEqual(getBlackoutGridEvent(120));
    expect(() => getBlackoutGridEvent(-1)).toThrow(RangeError);
  });
});

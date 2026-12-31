import { describe, expect, it } from "vitest";
import { getLoopingWorldZ } from "./worldMotion";

describe("looping world scenery", () => {
  it("keeps the original landmark positions at the start of a run", () => {
    expect(getLoopingWorldZ(28, 0, 240)).toBe(28);
    expect(getLoopingWorldZ(207, 0, 240)).toBe(207);
  });

  it("moves landmarks toward the player as course distance increases", () => {
    expect(getLoopingWorldZ(28, 10, 240)).toBe(18);
    expect(getLoopingWorldZ(28, 27, 240)).toBe(1);
  });

  it("recycles landmarks at the far end without changing their loop phase", () => {
    expect(getLoopingWorldZ(28, 28, 240)).toBe(0);
    expect(getLoopingWorldZ(28, 29, 240)).toBe(239);
    expect(getLoopingWorldZ(28, 240, 240)).toBe(28);
    expect(getLoopingWorldZ(28, 268, 240)).toBe(0);
  });

  it("normalizes negative distance and rejects invalid loop lengths", () => {
    expect(getLoopingWorldZ(28, -10, 240)).toBe(38);
    expect(() => getLoopingWorldZ(28, 10, 0)).toThrow(RangeError);
  });
});

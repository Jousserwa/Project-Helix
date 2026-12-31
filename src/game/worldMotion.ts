export function getLoopingWorldZ(baseZ: number, distance: number, cycleLength: number): number {
  if (!Number.isFinite(baseZ) || !Number.isFinite(distance) || !Number.isFinite(cycleLength) || cycleLength <= 0) {
    throw new RangeError("World loop coordinates must be finite and cycle length must be positive.");
  }

  const offset = ((distance % cycleLength) + cycleLength) % cycleLength;
  return ((baseZ - offset) % cycleLength + cycleLength) % cycleLength;
}

export type BlackoutGridPhase = "stable" | "warning" | "surge" | "recovery";

export interface BlackoutGridEvent {
  phase: BlackoutGridPhase;
  label: string;
  intensity: number;
  secondsUntilSurge: number | null;
}

const GRID_EVENT_CYCLE = 180;
const PHASES: ReadonlyArray<{ start: number; end: number; phase: BlackoutGridPhase; label: string; intensity: number }> = [
  { start: 0, end: 100, phase: "stable", label: "GRID NOMINAL", intensity: 0.18 },
  { start: 100, end: 120, phase: "warning", label: "GRID SURGE WARNING", intensity: 0.42 },
  { start: 120, end: 140, phase: "surge", label: "TRANSIT GRID SURGE", intensity: 1 },
  { start: 140, end: 160, phase: "recovery", label: "GRID RECOVERING", intensity: 0.55 },
  { start: 160, end: 180, phase: "stable", label: "GRID NOMINAL", intensity: 0.18 }
];

export function getBlackoutGridEvent(distance: number, worldSpeed = 10): BlackoutGridEvent {
  if (!Number.isFinite(distance) || distance < 0) {
    throw new RangeError("Blackout event distance must be a finite non-negative number.");
  }
  if (!Number.isFinite(worldSpeed) || worldSpeed <= 0) {
    throw new RangeError("Blackout event world speed must be finite and positive.");
  }

  const cyclePosition = distance % GRID_EVENT_CYCLE;
  const current = PHASES.find((phase) => cyclePosition >= phase.start && cyclePosition < phase.end)!;
  const surgeStart = cyclePosition < 120 ? 120 : GRID_EVENT_CYCLE + 120;
  return {
    phase: current.phase,
    label: current.label,
    intensity: current.intensity,
    secondsUntilSurge: current.phase === "warning" || current.phase === "surge"
      ? null
      : (surgeStart - cyclePosition) / worldSpeed
  };
}

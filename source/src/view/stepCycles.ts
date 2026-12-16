// Board distance for a complete two-step loop and the middle of each
// contact interval in the source take. Turn is in the rig's local frame.
type StepCycle = {
  distance: number
  left: number
  right: number
  hold: number
  free: number
  x: number
  z: number
  turn: number
}
function step(
  distance: number,
  left: number,
  right: number,
  hold: number,
  free: number,
  x = 0,
  z = 1,
  turn = 0,
): StepCycle {
  return { distance, left, right, hold, free, x, z, turn }
}
const run = step(1.55, 4 / 24, 16 / 24, 0.092, 0.209)
const rush = step(1.385, 5 / 24, 17 / 24, 0.105, 0.227)
const walk = step(0.682, 6.5 / 32, 22.5 / 32, 0.187, 0.302)
const back = step(0.946, 26.5 / 32, 10.5 / 32, 0.134, 0.279)
const left = step(1.43, 3.5 / 24, 16 / 24, 0.079, 0.193, 1, 0, 0.519)
const right = step(1.43, 4 / 24, 15.5 / 24, 0.079, 0.193, -1, 0, -0.519)
export const cycles = {
  run,
  longRun: run,
  rangerRun: run,
  rush,
  runBow: rush,
  walk,
  longWalk: walk,
  march: step(0.626, 8 / 48, 32 / 48, 0.188, 0.303),
  retreat: back,
  longBack: back,
  sidestepL: left,
  sidestepR: right,
  longStrafeL: left,
  longStrafeR: right,
}
export type StepClip = keyof typeof cycles

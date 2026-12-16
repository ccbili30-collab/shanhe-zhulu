import type { V } from './sculpt'

// Game-space markers for the courser. Source bones run from the back of
// the body toward the muzzle (+Z). Its left side is on local +X.
export const seat: V = [0, 0.86, 0]
// Positions of the stylised legs on the saddle, relative to the mount.
// Used both for the seated geometry and the first frame after separation.
export function seatedJoints(sign: number) {
  const hip: V = [sign * 0.094, 0.837, 0]
  const knee: V = [sign * 0.264, 0.683, 0.063]
  const ankle: V = [sign * 0.264, 0.497, 0.001]
  return { hip, knee, ankle }
}
export const poll: V = [0, 1.023, 0.566]
export const rootNeck: V = [0, 0.646, 0.255]
export const locks: V[] = [
  [0, 0.773, -0.547],
  [0, 0.64, -0.708],
  [0, 0.34, -0.766],
  [0, 0.18, -0.87],
]
export const legs = ['foreLeft', 'foreRight', 'hindLeft', 'hindRight'] as const
export const links = ['shoulder', 'upper', 'lower', 'pastern', 'hoof'] as const
export const mountBones = [
  'barrel',
  'neck',
  'poll',
  'tail',
  'brush',
  'tip',
  ...legs.flatMap((k) => links.map((l) => k + '-' + l)),
]
export const segmentLengths = [
  [0.169, 0.158, 0.19, Math.hypot(0.077, 0.03)],
  [0.205, 0.266, 0.19, Math.hypot(0.077, 0.03)],
] as const
export const firstLeg = 6
export const footBone = (i: number) => firstLeg + links.length * i + 4
// The stance window is expressed in turns of a full stride. The right
// sequence follows the asymmetrical footfalls in Quaternius's Gallop track.
export const beats = {
  gallop: { distance: 1.86, centers: [0.064, 0.907, 0.675, 0.515], width: [0.092, 0.101, 0.109, 0.101] },
  walk: { distance: 0.88, centers: [0.682, 0.182, 0.494, 0.994], width: [0.241, 0.241, 0.23, 0.23] },
}
export type Pace = keyof typeof beats
export type MountClip = Pace | 'breathe' | 'watch' | 'flinchLeft' | 'flinchRight'
export const horseTracks: Record<MountClip, string> = {
  breathe: 'Idle',
  watch: 'Idle_2',
  walk: 'Walk',
  gallop: 'Gallop',
  flinchLeft: 'Idle_HitReact_Left',
  flinchRight: 'Idle_HitReact_Right',
}

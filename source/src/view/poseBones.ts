/** Bind points of the game's own miniature, in board units. The figure faces
 * local +Z. Hand equipment is authored in its own attachment coordinate frame. */
export const pivots = {
  hips: [0, 0.42, 0],
  chest: [0, 0.56, 0],
  head: [0, 0.706, 0],
  rightThigh: [-0.098, 0.397, 0],
  rightKnee: [-0.098, 0.218, 0.017],
  rightFoot: [-0.098, 0.055, -0.005],
  leftThigh: [0.098, 0.397, 0],
  leftKnee: [0.098, 0.218, 0.017],
  leftFoot: [0.098, 0.055, -0.005],
  rightArm: [-0.173, 0.648, 0.002],
  rightElbow: [-0.332, 0.648, -0.006],
  rightGrip: [-0.529, 0.648, 0.002],
  leftArm: [0.173, 0.648, 0.002],
  leftElbow: [0.332, 0.648, -0.006],
  leftGrip: [0.529, 0.648, 0.002],
  nock: [0.647, 0.648, 0.002],
} as const
export const waist = 0.46
// Length of the stylised prop in the game's own coordinate system.
export const arrowLength = 0.55
// The low four bits index the rig. Higher ranges distinguish cloth and
// the two orientations in which a second hand follows a rigid prop.
// 16 + rightGrip marks the long prop alone. The grip and both
// sleeves stay on the original bones when the prop slides in the hands.
export const slidingGrip = 27
export const gripSpan = 0.238
export const rangerSpan = 0.188
export const longSleeve = 32
export const rangerSleeve = 48
export type Limb = keyof typeof pivots
export const limbs = Object.keys(pivots) as Limb[]
export const boneId = (name: Limb) => limbs.indexOf(name)

// A logical pose stays contiguous in CPU memory. Pack whole poses next to
// one another on a physical line when a single column would be too tall.
// The power-of-two factor gives the GPU a shift and a mask for lookup.
export function poseLayout(poses: number, joints: number, reserve = 0) {
  const limit = 2048
  if (
    !Number.isSafeInteger(poses) ||
    poses < 1 ||
    !Number.isSafeInteger(joints) ||
    joints < 1 ||
    !Number.isSafeInteger(reserve) ||
    reserve < 0
  )
    throw new RangeError('Invalid pose dimensions')
  const rows = poses + reserve,
    texels = joints * 2
  let across = 1
  while (rows > limit * across) across *= 2
  const width = texels * across,
    height = Math.ceil(rows / across)
  if (width > limit) throw new RangeError('Pose atlas exceeds the texture budget')
  return { width, height, across, texels, rows, bakedRows: poses }
}

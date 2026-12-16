import { Quaternion, Vector3, type DataTexture } from 'three'
import { waist, boneId, pivots, type Limb } from './poseBones'
import { seat, seatedJoints } from './mountBones'
import { samples, stride } from './poseTexture'
import { gaitSamples, gaitStride } from './gait'
import type { PosePair } from './footwork'
import type { PoseMix } from './melee'

/** Collapse an interpolated animation to a single row. Only runs once on
 * leaving the simulation, never for the other members of a formation.
 * Match the hemisphere and normalized interpolation used by the shader. */
function mixRow(out: Float32Array, o: number, data: Float32Array, s: number, n: number, t: number) {
  for (let j = 0; j < n; j += 8) {
    for (let k = 0; k < 4; k++) out[o + j + k] += (data[s + j + k] - out[o + j + k]) * t
    const a = o + j + 4,
      b = s + j + 4
    let dot = 0
    for (let k = 0; k < 4; k++) dot += out[a + k] * data[b + k]
    const f = dot < 0 ? -t : t
    let length = 0
    for (let k = 0; k < 4; k++) {
      const v = out[a + k] * (1 - t) + data[b + k] * f
      out[a + k] = v
      length += v * v
    }
    const norm = 1 / Math.sqrt(length)
    for (let k = 0; k < 4; k++) out[a + k] *= norm
  }
}
function sampleRow(data: Float32Array, n: number, row: number, out: Float32Array) {
  row = Math.fround(row)
  const i = Math.floor(row),
    offset = i * n
  out.set(data.subarray(offset, offset + n))
  if (i < row) mixRow(out, 0, data, offset + n, n, row - i)
}
const tmp = new Float32Array(Math.max(stride, gaitStride))
function resolve(data: Float32Array, n: number, m: PosePair, out: Float32Array) {
  sampleRow(data, n, m.first, out)
  if (m.weight > 0.0001) {
    sampleRow(data, n, m.second, tmp)
    mixRow(out, 0, tmp, 0, n, Math.fround(m.weight))
  }
}
const under = new Float32Array(stride)
const right = boneId('rightThigh') * 8,
  left = boneId('leftThigh') * 8
function offset(body: Float32Array, dx: number, dy: number, dz: number, legs: boolean) {
  for (let j = 0; j < stride; j += 8) {
    if (legs && ((j >= right && j < right + 24) || (j >= left && j < left + 24))) continue
    body[j] += dx
    body[j + 1] += dy
    body[j + 2] += dz
  }
}
const up = new Vector3(0, 1, 0)
function seatLegs(body: Float32Array, horse: Float32Array, angle: number) {
  const rotation = new Quaternion().fromArray(horse, 4).premultiply(new Quaternion().setFromAxisAngle(up, angle))
  const centre = new Vector3(...seat)
  const at = (p: [number, number, number]) => {
    const v = new Vector3(...p).sub(centre).applyQuaternion(rotation)
    v.y += 0.42
    return v
  }
  for (const side of ['right', 'left'] as const) {
    const { hip, knee, ankle } = seatedJoints(side === 'left' ? 1 : -1)
    const thigh: Limb = `${side}Thigh`,
      shin: Limb = `${side}Knee`,
      foot: Limb = `${side}Foot`
    const h = at(hip),
      k = at(knee),
      a = at(ankle)
    const place = (bone: Limb, v: Vector3, rot: Quaternion) => {
      const i = boneId(bone) * 8
      v.toArray(body, i)
      rot.toArray(body, i + 4)
    }
    const align = (from: Limb, to: Limb, v: Vector3) => {
      const bind = new Vector3(...pivots[to]).sub(new Vector3(...pivots[from])).normalize()
      return new Quaternion().setFromUnitVectors(bind, v.normalize())
    }
    place(thigh, h, align(thigh, shin, k.clone().sub(h)))
    place(shin, k, align(shin, foot, a.clone().sub(k)))
    place(foot, a, rotation)
  }
}
function incline(body: Float32Array, pitch?: number) {
  if (!pitch) return
  const tilt = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), pitch)
  const p = new Vector3(),
    q = new Quaternion()
  for (let i = 8; i < stride; i += 8) {
    if (i >= right && i < left + 24) continue
    p.fromArray(body, i).y -= waist
    p.applyQuaternion(tilt).y += waist
    p.toArray(body, i)
    q.fromArray(body, i + 4)
      .premultiply(tilt)
      .toArray(body, i + 4)
  }
}
export function snapshotPose(m: PoseMix, steed?: PosePair, turn = 0) {
  const body = new Float32Array(stride)
  resolve(samples, stride, m, body)
  if (m.overlay) {
    resolve(samples, stride, m.overlay, under)
    mixRow(body, 0, under, 0, stride, Math.fround(m.overlay.strength))
  }
  if (steed) {
    const horse = new Float32Array(gaitStride)
    resolve(gaitSamples, gaitStride, steed, horse)
    offset(body, -body[0], 0.42 - body[1], -body[2], false)
    seatLegs(body, horse, turn)
    incline(body, m.pitch)
    return { body, horse }
  }
  if (m.legs) {
    resolve(samples, stride, m.legs, under)
    const w = Math.fround(m.legs.strength)
    for (const i of [right, left]) mixRow(body, i, under, i, 24, w)
    offset(body, (under[0] - body[0]) * w, (under[1] - body[1]) * w, (under[2] - body[2]) * w, true)
  }
  incline(body, m.pitch)
  return { body, horse: undefined }
}
export function installRow(tex: DataTexture, data: Float32Array, slot: number) {
  const n = tex.userData.texels * 4
  const row = tex.userData.bakedRows + slot
  if (!Number.isSafeInteger(slot) || n !== data.length || slot < 0 || row >= tex.userData.rows)
    throw Error('Invalid cached pose')
  const pixels = tex.image.data as Float32Array
  pixels.set(data, row * n)
  // First upload must include the original atlas. Subsequent updates only
  // transfer the new row (512 bytes for a person, 832 for a mount).
  if (tex.userData.uploaded) tex.addUpdateRange(row * n, n)
  tex.needsUpdate = true
  return row
}

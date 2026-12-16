import { Quaternion, Vector3 } from 'three'
import { samples, stride } from './poseTexture'
import { boneId, waist } from './poseBones'
import type { PoseMix } from './melee'
const lean = new Quaternion(),
  xAxis = new Vector3(1, 0, 0)
const palm = boneId('rightGrip') * 8
const p0 = new Vector3(),
  p1 = new Vector3(),
  h0 = new Vector3(),
  h1 = new Vector3()
const q0 = new Quaternion(),
  q1 = new Quaternion(),
  q2 = new Quaternion(),
  p2 = new Vector3(),
  overlayRoot = new Vector3(),
  temp = new Quaternion()
const fraction = (v: number) => v - Math.floor(v)

function interpolate(a: Quaternion, b: Quaternion, f: number) {
  const w = a.dot(b) < 0 ? -f : f
  return a
    .set(a.x * (1 - f) + b.x * w, a.y * (1 - f) + b.y * w, a.z * (1 - f) + b.z * w, a.w * (1 - f) + b.w * w)
    .normalize()
}
function sample(row: number, ride: boolean, v: Vector3, rot: Quaternion) {
  row = Math.fround(row)
  const offset = Math.floor(row) * stride,
    next = Math.min(offset + stride, samples.length - stride)
  const t = fraction(row)
  v.fromArray(samples, offset + palm).lerp(p1.fromArray(samples, next + palm), t)
  if (ride) {
    v.sub(h0.fromArray(samples, offset).lerp(h1.fromArray(samples, next), t))
    v.y += 0.42
  }
  interpolate(rot.fromArray(samples, offset + palm + 4), temp.fromArray(samples, next + palm + 4), t)
}
const restHip = new Vector3(),
  stepHip = new Vector3()
function hips(row: number, out: Vector3) {
  row = Math.fround(row)
  const offset = Math.floor(row) * stride
  return out
    .fromArray(samples, offset)
    .lerp(h0.fromArray(samples, Math.min(offset + stride, samples.length - stride)), fraction(row))
}
function blendedHip(q: PoseMix, out: Vector3) {
  hips(q.first, out)
  const weight = Math.fround(q.weight)
  if (weight > 0.0001) out.lerp(hips(q.second, h1), weight)
  return out
}
function pelvisShift(mix: PoseMix) {
  blendedHip(mix, restHip)
  if (mix.overlay) restHip.lerp(blendedHip(mix.overlay, overlayRoot), Math.fround(mix.overlay.strength))
  return blendedHip(mix.legs!, stepHip).sub(restHip)
}
// A moving pelvis changes contact height after the torso has pitched.
// Correct by the derivative of height with respect to the tilt angle.
export function stepTilt(pose: PoseMix, angle: number, span: number) {
  if (!pose.legs || span < 0.41) return 0
  const d = pelvisShift(pose)
  const shift = (d.y * Math.cos(angle) - d.z * Math.sin(angle)) * pose.legs.strength
  return Math.max(-0.094, Math.min(0.094, shift / span))
}
// Return two positions of the prop in local board coordinates. The CPU and
// the vertex shader read the same quantized rows and use the same nlerp.
// Match the Float32 attributes before splitting a row into index and time.
export function trace(mix: PoseMix, ride: boolean, length: number, near: Vector3, far: Vector3) {
  sample(mix.first, ride, near, q0)
  const weight = Math.fround(mix.weight)
  if (weight > 0.0001) {
    sample(mix.second, ride, p0, q1)
    interpolate(q0, q1, weight)
    near.lerp(p0, weight)
  }
  const layer = mix.overlay
  if (layer && layer.strength > 0.0001) {
    sample(layer.first, ride, p2, q2)
    const blend = Math.fround(layer.weight)
    if (blend > 0.0001) {
      sample(layer.second, ride, p0, q1)
      interpolate(q2, q1, blend)
      p2.lerp(p0, blend)
    }
    interpolate(q0, q2, Math.fround(layer.strength))
    near.lerp(p2, Math.fround(layer.strength))
  }
  if (mix.legs && mix.legs.strength > 0.0001) {
    near.addScaledVector(pelvisShift(mix), Math.fround(mix.legs.strength))
  }
  far
    .set(0, length - Math.fround(mix.slide ?? 0), 0)
    .applyQuaternion(q0)
    .add(near)
  if (mix.pitch) {
    lean.setFromAxisAngle(xAxis, mix.pitch)
    near.y -= waist
    far.y -= waist
    near.applyQuaternion(lean).y += waist
    far.applyQuaternion(lean).y += waist
  }
  near.lerp(far, 0.34)
}

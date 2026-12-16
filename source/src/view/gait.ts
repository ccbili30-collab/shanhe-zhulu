import { riding, type Entity, type World } from '../game/world'
import { TICK } from '../game/time'
import { clamp, dist2 } from '../game/land'
import { archer, spec } from '../game/catalog'
import { mountBones, beats, type MountClip, seat } from './mountBones'
import { unpack, anatomy } from './poseTexture'
import type { PoseMix } from './melee'
import bank from './gaitBank.json'

export const gaitRows = bank.clips
export const gaitSamples = unpack(bank, mountBones)
export const gaitStride = mountBones.length * 8
export const gaits = (reserve = 0) => anatomy(gaitSamples, mountBones.length, reserve)
const mod1 = (x: number) => x - Math.floor(x)
const ease = (x: number) => {
  const t = clamp(x, 0, 1)
  return t * t * (3 - 2 * t)
}
export function horseFrame(k: MountClip, u: number) {
  const c = gaitRows[k]
  return c.first + clamp(u, 0, 1) * c.length
}
// Bring the mount alongside the opponent. The torso looks straight at
// the target, while the neck turns away from the working arm.
export function passAngle(w: World, e: Entity) {
  const order = e.orders[0]
  const lock = e.id === w.manual?.id ? w.manual.lock : 0
  const id = lock || e.aim || (order?.act === 'fight' ? order.target : 0)
  const target = id ? w.all.get(id) : undefined
  if (target && target.side !== e.side && w.visible(target, e.side)) {
    const d = Math.sqrt(dist2(e, target))
    if (archer(e.kind)) return 1.04 * ease((spec[e.kind].range + 1.42 - d) / 1.42)
    const turn = riding(target) || spec[target.kind].size ? 0.76 : 1.122
    return turn * ease((2.64 - d) / 1.43)
  }
  return !e.walking && e.cool > 0 ? (archer(e.kind) ? 1.04 : 0.67) : 0
}
export function runningFrame(step: number, id: number, scale: number) {
  return horseFrame('gallop', mod1(step / (beats.gallop.distance * scale) + id * 0.17249))
}
type MotionState = { yaw: number; time: number; source: number; start: number; clip: MountClip; target: number }
// Visual memory is local to this render stage. It is discarded when a new
// entity is loaded or the film jumps. Never advance gait from wall-clock dt.
export class Horses {
  private seen = new WeakMap<Entity, MotionState>()
  pose(
    e: Entity,
    time: number,
    alpha: number,
    advance: number,
    scale: number,
    angle = 0,
  ): PoseMix & { yaw: number } {
    const now = time + alpha
    const distance = e.step - advance * (1 - alpha)
    const speed = (advance * TICK) / scale
    let state = this.seen.get(e)
    if (state && (now < state.time || now - state.time > 4)) state = undefined
    let clip: MountClip
    let u: number
    if (e.walking && speed > 0.13) {
      clip = speed > (state?.clip === 'gallop' ? 1.53 : 1.94) ? 'gallop' : 'walk'
      u = mod1(distance / (beats[clip].distance * scale) + e.id * 0.17249)
    } else {
      clip = e.id % 3 ? 'breathe' : 'watch'
      u = mod1((now / TICK + e.id * 1.247) / gaitRows[clip].seconds)
    }
    const target = horseFrame(clip, u)
    if (!state) {
      state = { yaw: angle, time: now, source: target, start: now - 4, clip, target }
      this.seen.set(e, state)
    } else if (state.clip !== clip) {
      state.source = state.target
      state.start = now
      state.clip = clip
    }
    state.yaw += clamp(angle - state.yaw, -0.373 * (now - state.time), 0.373 * (now - state.time))
    const yaw = state.yaw
    state.time = now
    state.target = target
    const since = now - e.hit
    if (since >= 0 && since < 6.6) {
      const recoil = horseFrame((e.hit + e.id) % 2 ? 'flinchLeft' : 'flinchRight', since / 6.6)
      const weight = ease(since / 0.93) * ease((6.6 - since) / 2.9) * (e.walking ? 0.236 : 0.89)
      if (weight > 0.01) return { yaw, first: target, second: recoil, weight }
    }
    const weight = ease((now - state.start) / (e.walking ? 1.38 : 1.91))
    if (weight < 0.999) return { yaw, first: state.source, second: target, weight }
    return { yaw, first: target, second: target, weight: 0 }
  }
}
function track(f: number, i: number) {
  const j = Math.floor(f),
    idx = j * gaitStride + i
  const t = f - j
  if (!t) return gaitSamples[idx]
  return gaitSamples[idx] + (gaitSamples[idx + gaitStride] - gaitSamples[idx]) * t
}
export function marker(pose: PoseMix, bone: number, d: number) {
  const i = bone * 8 + d
  const a = track(pose.first, i)
  return pose.weight ? a + (track(pose.second, i) - a) * pose.weight : a
}
/** The rider's root is exactly at the moving saddle, not a separate bob.
 * Matrix yaw and local axes agree with Batch.add and the mesh vertex stage. */
export function saddleOffset(pose: PoseMix, yaw: number, scale: number) {
  const x = marker(pose, 0, 0) - seat[0],
    z = marker(pose, 0, 2) - seat[2]
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw)
  return { x: scale * (x * cos + z * sin), y: scale * (marker(pose, 0, 1) - 0.42), z: scale * (z * cos - x * sin) }
}

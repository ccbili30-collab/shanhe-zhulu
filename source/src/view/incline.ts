import { Vector3 } from 'three'
import { archer, isBoat, isHero, mobile, spec, type Unit } from '../game/catalog'
import { clamp, mix } from '../game/land'
import { TICK } from '../game/time'
import { riding, type Entity, type World } from '../game/world'
import type { FootPose } from './footwork'
import { reachOf, twoHands } from './kit'
import { chooseClip, contact, swing, tucked, raised, type ActionClip } from './melee'
import { frame } from './poseTexture'
import { trace } from './trace'
import { waist } from './poseBones'
import { seat } from './mountBones'
import { modelElevation } from './elevation'

const seatHeight = seat[1] - 0.42
const points = new Map<string, { tip: Vector3; axis: Vector3; fold: Vector3; high: Vector3 }>()
const character = (e: Entity) => mobile(e.kind) && !isBoat(e.kind) && e.kind !== 'engine' && e.kind !== 'trader'
const modelScale = (e: Entity) => (isHero(e.kind) ? 1.116 : 1)

// Remap an authored local trajectory by measuring its contact frame once.
// Models sharing an animation may have different props or ride at a different
// height. This transformation is visual only. It never extends combat range.
function endpoint(kind: Unit, clip: ActionClip, ride: boolean) {
  const key = clip + ':' + reachOf(kind) + ':' + ride
  let v = points.get(key)
  if (!v) {
    const row = frame(clip, swing(clip, contact).u)
    const tip = new Vector3(),
      near = new Vector3()
    trace({ first: row, second: row, weight: 0 }, ride, reachOf(kind), near, tip)
    const tight = tucked[clip],
      fold = new Vector3()
    if (tight) {
      const short = frame(tight, swing(clip, contact).u)
      trace({ first: short, second: short, weight: 0 }, ride, reachOf(kind), new Vector3(), fold)
      fold.sub(tip)
    }
    const over = raised[clip],
      high = new Vector3()
    if (over) {
      const up = frame(over, swing(clip, contact).u)
      trace({ first: up, second: up, weight: 0 }, ride, reachOf(kind), new Vector3(), high)
      high.sub(tip)
    }
    v = { tip, axis: near.sub(tip).normalize(), fold, high }
    points.set(key, v)
  }
  return v
}
const v = new Vector3()
const upper = -0.53,
  lower = 0.51
// At the pitch limit a shorter arc may no longer reach the intended
// height. Solve the linear bound there before choosing the final pitch.
function fitHeight(tip: Vector3, change: Vector3, want: number, amount: number) {
  if (!amount) return 0
  for (const limit of [upper, lower]) {
    const s = Math.sin(limit),
      c = Math.cos(limit)
    const height = waist + (tip.y - waist) * c - tip.z * s
    const delta = change.y * c - change.z * s
    if ((limit === upper && delta < 0) || (limit === lower && delta > 0))
      amount = Math.min(amount, Math.max(0, (want - height) / delta))
  }
  return amount
}
// Solve for the blend of the two authored reaches in the vertical
// plane. The endpoint is linear before tilt, except for a small
// correction of the wrist angle in the raised horizontal sweep.
function overhead(tip: Vector3, high: Vector3, height: number, target: number) {
  const y = tip.y - waist,
    z = tip.z,
    h = height - waist
  const a = high.y ** 2 + high.z ** 2,
    b = y * high.y + z * high.z
  const d = h * h + target * target - y * y - z * z
  const radius = d > 0 && a > 1e-7 ? (Math.sqrt(b * b + a * d) - b) / a : 0
  const s = Math.sin(upper),
    c = Math.cos(upper)
  const min = (h - y * c + z * s) / Math.max(0.01, high.y * c - high.z * s)
  return clamp(Math.max(radius, min), 0, 1)
}
export function arcIncline(
  kind: Unit,
  clip: ActionClip,
  ride: boolean,
  height: number,
  slide = 0,
  compact = 0,
  lift = 0,
) {
  const { tip, axis, fold, high } = endpoint(kind, clip, ride)
  v.copy(tip).addScaledVector(axis, slide).addScaledVector(fold, compact).addScaledVector(high, lift)
  const radius = Math.hypot(v.z, v.y - waist)
  const goal = Math.asin(clamp((height - waist) / Math.max(0.01, radius), -0.92, 0.92))
  return clamp(Math.atan2(v.y - waist, v.z) - goal, upper, lower)
}

type Intent = {
  take?: FootPose['take']
  start: number
  tilt: number
  slide: number
  compact: number
  lift: number
  span?: number
  other?: number
  angle?: number
  bias?: number
}
function ease(t: number) {
  const f = clamp(t, 0, 1)
  return f * f * (3 - 2 * f)
}
// The sim can already be turning toward a new opponent on the contact
// tick. Carry this action through the last visible point. Allow a dodge
// to slip past and never rotate a player steering a unit directly.
function applyStroke(w: World, e: Entity, intent: Intent, elapsed: number, alpha: number, drive?: FootPose) {
  if (!drive) return intent.tilt
  drive.take = intent.take
  drive.slide = intent.slide
  drive.compact = intent.compact
  drive.lift = intent.lift
  drive.span = intent.span
  if (intent.other !== undefined) {
    let to = intent.angle
    if (elapsed < contact) {
      const b = w.all.get(intent.other)
      if (b && !b.host && b.hp > 0 && (b.side === 1 || w.visible(b))) {
        if ((b.rhythm?.evade ?? -1) >= w.tick) {
          intent.other = undefined
          return intent.tilt
        }
        const dx = b.x - e.x,
          dz = b.z - e.z
        if (dx * dx + dz * dz < 6.25) {
          intent.angle = Math.atan2(dx, dz)
          const x = mix(b.previous.x - e.previous.x, dx, alpha),
            z = mix(b.previous.z - e.previous.z, dz, alpha)
          if (x * x + z * z > 0.13) to = Math.atan2(x, z)
        }
      }
    }
    if (to !== undefined) {
      const t = elapsed + alpha
      const weight = ease(t / contact) * ease((contact + 2.84 - t) / 2.43)
      const delta = to + (intent.bias ?? 0) - drive.yaw
      drive.yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * weight
    }
  }
  return intent.tilt
}
// Reserve broad movements for isolated infantry, only with a visible
// opponent. Crowd checks must never disclose a concealed unit.
function flourish(w: World, e: Entity, b: Entity, kind: Unit, start: number, distance: number): FootPose['take'] {
  if (
    (kind !== 'guard' && kind !== 'pike') ||
    (e.id + start) % 5 !== 3 ||
    distance < 0.946 ||
    distance > 1.21 ||
    w.controlled(e.id) ||
    (b.rhythm?.protect ?? -1) >= w.tick ||
    (b.rhythm?.evade ?? -1) >= w.tick
  )
    return
  let clear = true
  w.nearby(e, 2.04, (other, d2) => {
    if (d2 < 1.52 ** 2 && other !== e && other !== b && (other.side === 1 || w.visible(other))) clear = false
  })
  if (clear) return kind === 'guard' ? 'vault' : 'wheel'
}
/** Keep the same reference over one stroke, including the recovery after a
 * target leaves the world. A missing or hidden target uses the source pose.
 * The map of pending contacts is built lazily, once at most per visible tick. */
export class Inclines {
  private actors = new WeakMap<Entity, Intent>()
  private pending = new Map<number, number>()
  private world?: World
  private tick = -1
  private target(w: World, e: Entity) {
    if (w !== this.world || this.tick !== w.tick) {
      this.pending.clear()
      this.world = w
      this.tick = w.tick
      for (const a of w.exchanges) if (!a.flight && !a.heal) this.pending.set(a.actor, a.target)
    }
    const order = e.orders[0]
    const manual = w.manual?.id === e.id ? w.manual : w.partner?.id === e.id ? w.partner : undefined
    const id = this.pending.get(e.id) || manual?.lock || e.aim || (order?.act === 'fight' ? order.target : 0)
    return id ? w.all.get(id) : undefined
  }
  stroke(w: World, e: Entity, kind: Unit, drive?: FootPose, alpha = 0) {
    if (!e.cool || !spec[kind].power || spec[kind].range > 2 || archer(kind)) return 0
    const elapsed = Math.round(spec[kind].interval * TICK) - e.cool
    if (elapsed < 0 || elapsed > 9) return 0
    const start = w.tick - elapsed
    const held = this.actors.get(e)
    if (elapsed > 6 && !held?.take) return 0
    if (held?.start === start) return applyStroke(w, e, held, elapsed, alpha, drive)
    let take: FootPose['take']
    const b = this.target(w, e)
    let other: number | undefined, angle: number | undefined, bias: number | undefined, span: number | undefined
    let tilt = 0,
      slide = 0,
      compact = 0,
      lift = 0
    if (b && b.side !== e.side && !b.host && b.hp > 0 && character(b) && (b.side === 1 || w.visible(b))) {
      const height = modelElevation(w.geo)
      const dy = height(b.x, b.z) - height(e.x, e.z)
      const ride = riding(e),
        targetRide = riding(b)
      const distance = Math.hypot(b.x - e.x, b.z - e.z)
      if (!ride && !targetRide && elapsed === 0 && Math.abs(dy) < 0.12)
        take = flourish(w, e, b, kind, start, distance)
      const clip = take ?? chooseClip(kind, e.id, start)
      const aim = dy + (0.607 + (targetRide ? seatHeight : 0)) * modelScale(b)
      const local = aim / modelScale(e) - (ride ? seatHeight : 0)
      const pitched = ride !== targetRide || Math.abs(dy) > 0.127
      // Take up excess reach in crowded ranks. Keep the authored height on
      // level ground. Otherwise adjust the pitch against the shorter arm.
      const { tip, axis, fold, high } = endpoint(kind, clip, ride)
      const offset = (b.rhythm?.protect ?? -1) >= w.tick ? 0.412 : 0.057
      const target = (distance - offset * modelScale(b)) / modelScale(e)
      const mixed = pitched ? arcIncline(kind, clip, ride, local) : 0
      const cos = Math.cos(mixed),
        sin = Math.sin(mixed)
      const excess = tip.z * cos + (tip.y - waist) * sin - target
      if (excess > 0) {
        if (twoHands(kind)) slide = clamp(excess / Math.max(0.35, -axis.z * cos - axis.y * sin), 0, 0.477)
        else if (tucked[clip]) compact = clamp(excess / Math.max(0.11, -fold.z * cos - fold.y * sin), 0, 1)
      }
      if (pitched) {
        slide = fitHeight(tip, axis, local, slide)
        compact = fitHeight(tip, fold, local, compact)
        if (!compact && raised[clip] && local > 0.84) lift = overhead(tip, high, local, target)
        tilt = arcIncline(kind, clip, ride, local, slide, compact, lift)
      }
      if (pitched || elapsed < contact) {
        v.copy(tip).addScaledVector(axis, slide).addScaledVector(fold, compact).addScaledVector(high, lift)
        span = v.z * Math.cos(tilt) + (v.y - waist) * Math.sin(tilt)
      }
      if (span !== undefined && elapsed < contact && !w.controlled(e.id) && (b.rhythm?.evade ?? -1) < w.tick) {
        other = b.id
        angle = Math.atan2(b.x - e.x, b.z - e.z)
        bias = clamp(-Math.atan2(v.x, span) * 0.81, -0.187, 0.187)
      }
    }
    const action = { start, take, tilt, slide, compact, lift, span, other, angle, bias }
    this.actors.set(e, action)
    return applyStroke(w, e, action, elapsed, alpha, drive)
  }
}

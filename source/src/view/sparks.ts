import { Vector3 } from 'three'
import { N, clamp, type Point } from '../game/land'
import { TICK } from '../game/time'
import { spec, archer, type Unit } from '../game/catalog'
import { type Entity, type Fx, type Side, type World } from '../game/world'
import { contact, motion } from './melee'
import { reachOf } from './kit'
import { trace } from './trace'
import { saddleOffset } from './gait'
import type { MountPose } from './lastPose'
import type { FootPose, Jolt } from './footwork'
import { modelElevation } from './elevation'

const near = new Vector3(),
  far = new Vector3(),
  delta = new Vector3()
const key = (p: Point, s: Side) => s * N * N + p.x * N + p.z
type Match = { event: Fx; at?: Vector3 }
type Bucket = Map<number, Match | null>

/** Contact sparks are born once and stay in the world, even as the camera or
 * either actor moves on. Render-only records are matched by time, side and
 * both endpoints. Ambiguity, a missing previous pose or a large miss leaves
 * the ordinary event marker in place. No IDs, orders or poses enter the feed. */
export class SparkContacts {
  private recent: Bucket[] = Array.from({ length: 4 }, () => new Map())
  private tick = -1
  private world?: World
  private hits?: Bucket
  private parries = new WeakMap<Entity, number>()
  private lastParry = -10
  private incoming = new Map<number, Fx | null>()
  private reactions = new WeakMap<Entity, { time: number; jolt?: Jolt }>()
  reset() {
    this.world = undefined
    this.tick = -1
    this.hits = undefined
    this.parries = new WeakMap()
    this.lastParry = -10
    this.incoming.clear()
    this.reactions = new WeakMap()
    for (const b of this.recent) b.clear()
  }
  begin(w: World) {
    if (w === this.world && this.tick === w.tick) return
    if (w !== this.world || this.tick > w.tick || w.tick > this.tick + 3) this.reset()
    this.world = w
    this.tick = w.tick
    const hits = this.recent[w.tick & 3]
    hits.clear()
    const incoming = this.incoming
    incoming.clear()
    for (const f of w.effects) {
      if (f.type !== 'blow' || f.arrow || f.start !== w.tick || f.extent || (f.x === f.to.x && f.z === f.to.z))
        continue
      if (f.parry) this.lastParry = f.start
      else {
        const dest = key(f.to, f.side === 1 ? 2 : 1)
        incoming.set(dest, incoming.has(dest) ? null : f)
      }
      const id = key(f, f.side)
      hits.set(id, hits.has(id) ? null : { event: f })
    }
    this.hits = hits.size ? hits : undefined
  }
  // Resolve a direction only for a single visible melee impact. Preserve
  // the first pose's local side while the unit turns away. Projectiles
  // deliberately mask the launch point and keep their ordinary response.
  reaction(w: World, e: Entity, yaw: number): Jolt | undefined {
    if (w !== this.world || this.tick !== w.tick || e.hit > this.tick || this.tick - e.hit > 5) return
    const known = this.reactions.get(e)
    if (known?.time === e.hit) return known.jolt
    if (e.hit !== this.tick || !this.incoming.size) return
    const p = e.previous
    const f = this.incoming.get(key(p, e.side))
    if (!f || f.side === e.side || p.x !== f.to.x || p.z !== f.to.z || !w.visible(f) || !w.visible(p)) return
    const dx = p.x - f.x,
      dz = p.z - f.z,
      d = Math.hypot(dx, dz)
    if (d < 0.05 || d > 2.2) return
    const x = dx * Math.cos(yaw) - dz * Math.sin(yaw)
    const z = dz * Math.cos(yaw) + dx * Math.sin(yaw)
    const jolt: Jolt = Math.abs(x) > d * 0.578 ? (x > 0 ? 'Left' : 'Right') : z > 0 ? 'Forward' : 'Back'
    // Let a few ordinary frontal exchanges keep the softer KayKit pose.
    const selected = jolt === 'Back' && !f.bonus && (e.hit + e.id) % 3 === 1 ? undefined : jolt
    this.reactions.set(e, { time: e.hit, jolt: selected })
    return selected
  }
  // A perfect block is a confirmed visual event. Never infer it from a
  // pending exchange or by reading an unseen defender's guard. Reuse the
  // same side, position and timing as the contact flash. An intervening
  // attack on the same unit cannot inherit this response.
  response(w: World, e: Entity, k: Unit) {
    if (w.tick - this.lastParry > 6 || !e.cool || archer(k) || spec[k].range > 2) return false
    const at = w.tick - (Math.round(spec[k].interval * TICK) - e.cool) + contact
    if (at < w.tick) return at === this.parries.get(e)
    if (at !== w.tick || this.lastParry !== at) return false
    const f = this.hits?.get(key(e.previous, e.side))?.event
    if (!f?.parry || f.side !== e.side || f.x !== e.previous.x || f.z !== e.previous.z) return false
    const d = Math.hypot(f.to.x - f.x, f.to.z - f.z)
    if (d < 0.05 || d > 2.2) return false
    this.parries.set(e, at)
    return true
  }
  attach(w: World, e: Entity, k: Unit, phase: number, scale: number, drive: FootPose, mount?: MountPose) {
    if (!this.hits || !e.cool || Math.round(spec[k].interval * TICK) - e.cool !== contact || archer(k)) return
    const m = this.hits.get(key(e.previous, e.side))
    if (!m || m.at) return
    const f = m.event
    if (f.x !== e.previous.x || f.z !== e.previous.z || f.side !== e.side) return
    const dx = f.to.x - f.x,
      dz = f.to.z - f.z,
      d = Math.hypot(dx, dz)
    if (d < 0.05 || d > 2.2) return
    const h = modelElevation(w.geo)
    const q = motion(e, k, w.tick, 0, phase, !!mount, drive)
    trace(q, !!mount, reachOf(k), near, far)
    const seat = mount ? saddleOffset(mount, drive.yaw + mount.yaw, scale) : undefined
    const x = f.x + (seat?.x ?? 0),
      z = f.z + (seat?.z ?? 0),
      y = h(f.x, f.z) + (seat?.y ?? 0)
    const c = Math.cos(drive.yaw) * scale,
      s = Math.sin(drive.yaw) * scale
    const place = (v: Vector3) => v.set(x + c * v.x + s * v.z, y + scale * v.y, z - s * v.x + c * v.z)
    place(near)
    place(far)
    // Project the facing surface of the destination onto the articulated
    // segment. The shield uses its forward surface instead of the torso.
    const offset = f.parry ? Math.min(0.461 / d, 0.49) : Math.min(0.2 / d, 0.235)
    const wanted = new Vector3(
      f.to.x - dx * offset,
      h(f.to.x, f.to.z) + (f.destination ?? 0.58),
      f.to.z - dz * offset,
    )
    delta.subVectors(far, near)
    const t = clamp(far.subVectors(wanted, near).dot(delta) / Math.max(1e-6, delta.lengthSq()), 0, 1)
    near.addScaledVector(delta, t)
    if (near.distanceToSquared(wanted) <= 0.38 * 0.38) m.at = near.clone()
  }
  point(f: Fx) {
    const m = this.recent[f.start & 3].get(key(f, f.side))
    if (!m?.at) return
    const a = m.event
    if (
      a.start === f.start &&
      a.x === f.x &&
      a.z === f.z &&
      a.side === f.side &&
      a.to.x === f.to.x &&
      a.to.z === f.to.z
    )
      return m.at
  }
}

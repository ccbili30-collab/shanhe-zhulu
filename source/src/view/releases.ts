import { Quaternion, Vector3 } from 'three'
import { archer, spec, type Unit } from '../game/catalog'
import { N, mix, type Point } from '../game/land'
import { TICK, windup } from '../game/time'
import { type World, type Entity, type Fx, type Side } from '../game/world'
import type { FootPose, Footwork } from './footwork'
import { motion, type PoseMix } from './melee'
import { saddleOffset, passAngle, type Horses } from './gait'
import type { MountPose } from './lastPose'
import { modelElevation } from './elevation'
import { snapshotPose } from './poseSnapshot'
import { arrowLength, boneId } from './poseBones'
import type { Release } from './arrow'

const up = new Vector3(0, 1, 0)
const pin = boneId('nock') * 8
const key = (p: Point, side: Side) => side * N * N + p.x * N + p.z
type Stored = { event: Fx; release?: Release; through: number; previous?: Point }
type Slot = Map<number, Stored | null>
type Take = { start: number; loft: boolean }

// Sample the held prop once when it becomes airborne. This is also the
// pose used to skin it an instant before release. A later turn, loss of the
// shooter or movement of the destination must not drag its origin around.
export function departing(pose: PoseMix, at: Point, ground: number, yaw: number, mount?: MountPose): Release {
  const { body } = snapshotPose(pose, mount, mount?.yaw)
  const axis = new Vector3(-1, 0, 0)
    .applyQuaternion(new Quaternion().fromArray(body, pin + 4).normalize())
    .applyAxisAngle(up, yaw)
  const first = new Vector3().fromArray(body, pin).applyAxisAngle(up, yaw)
  const seat = mount ? saddleOffset(mount, yaw + mount.yaw, 1) : undefined
  first.x += at.x + (seat?.x ?? 0)
  first.y += ground + (seat?.y ?? 0)
  first.z += at.z + (seat?.z ?? 0)
  first.addScaledVector(axis, arrowLength)
  return { first, axis }
}
export class Releases {
  private tick = -1
  private at = { x: 0, z: 0 }
  private world?: World
  private recent: Slot[] = Array.from({ length: 8 }, () => new Map())
  private starts?: Slot
  private motions = new WeakMap<Entity, Take>()
  private pending = new Map<number, number>()
  reset() {
    this.world = undefined
    this.tick = -1
    this.starts = undefined
    this.motions = new WeakMap()
    this.pending.clear()
    for (const m of this.recent) m.clear()
  }
  begin(w: World) {
    if (w === this.world && this.tick === w.tick) return
    if (w !== this.world || w.tick < this.tick || w.tick > this.tick + 7) this.reset()
    this.world = w
    this.tick = w.tick
    this.pending.clear()
    const fresh = this.recent[w.tick & 7]
    fresh.clear()
    for (const e of w.exchanges) if (!e.flight && !e.heal && archer(e.kind)) this.pending.set(e.actor, e.target)
    for (const f of w.effects) {
      if (!f.arrow || f.type !== 'flight') continue
      if (f.start === w.tick && w.visible(f)) {
        const id = key(f, f.side)
        fresh.set(id, fresh.has(id) ? null : { event: f, through: w.tick })
      } else if (f.start < w.tick) {
        const row = this.stored(f)
        if (!row) continue
        row.previous =
          row.through === w.tick - 1 && w.visible(f.to) && w.visible(row.event.to) ? row.event.to : undefined
        row.through = w.tick
        row.event = f
      }
    }
    this.starts = fresh.size ? fresh : undefined
  }
  // Keep the chosen take through recovery. Use the launch event if the
  // first visible frame was already at release, and never aim at hidden
  // information from a queued order or an authoritative simulation.
  prepare(w: World, e: Entity, k: Unit, drive: FootPose) {
    if (k === 'ranger' || !e.cool) return
    const elapsed = Math.round(spec[k].interval * TICK) - e.cool
    const start = w.tick - elapsed
    let take = this.motions.get(e)
    if (!take || take.start !== start) {
      const first = elapsed === windup ? this.starts?.get(key(e.previous, e.side))?.event : undefined
      const order = e.orders[0]
      const target = w.all.get(
        this.pending.get(e.id) || e.aim || (order?.act === 'fight' ? (order.target ?? 0) : 0),
      )
      const to = first?.to ?? (target && target.side !== e.side && !target.host ? target : undefined)
      let loft = false
      if (to && w.visible(to)) {
        const from = first ?? e
        const distance = Math.hypot(to.x - from.x, to.z - from.z)
        const h = modelElevation(w.geo)
        loft = distance >= 3.48 || (distance >= 2.67 && h(to.x, to.z) > h(from.x, from.z) + 0.29)
      }
      take = { start, loft }
      this.motions.set(e, take)
    }
    drive.loft = take.loft
  }
  private open(e: Entity, k: Unit) {
    if (!this.starts || Math.round(spec[k].interval * TICK) - e.cool !== windup) return
    const m = this.starts.get(key(e.previous, e.side))
    if (!m || m.release) return
    const f = m.event
    if (
      f.x === e.previous.x &&
      f.z === e.previous.z &&
      f.side === e.side &&
      (k === 'ranger') === (f.arrow === 'bolt')
    )
      return m
  }
  // The display clock might not land on the exact release. Sample the
  // missing boundary once, before the normal gait sample can advance it.
  bridge(w: World, e: Entity, k: Unit, feet: Footwork, horses: Horses, advance: number, ride: boolean) {
    const m = this.open(e, k)
    if (!m) return
    const drive = feet.sample(e, k, w.tick, 0, advance, 1, ride, w.controlled(e.id))
    this.prepare(w, e, k, drive)
    const step = (e.step - advance) * (ride ? 3.55 : 5.52) + e.id * 0.46
    const row = motion(e, k, w.tick, 0, step, ride, drive)
    const horse = ride ? horses.pose(e, w.tick, 0, advance, 1, passAngle(w, e)) : undefined
    m.release = departing(row, m.event, modelElevation(w.geo)(m.event.x, m.event.z), drive.yaw, horse)
  }
  capture(w: World, e: Entity, k: Unit, drive: FootPose, pose: PoseMix, mount?: MountPose) {
    const m = this.open(e, k)
    if (m) m.release = departing(pose, m.event, modelElevation(w.geo)(m.event.x, m.event.z), drive.yaw, mount)
  }
  private stored(f: Fx) {
    if (f.type !== 'flight' || !f.arrow || f.start > this.tick || this.tick - f.start > 6) return
    const m = this.recent[f.start & 7].get(key(f, f.side))
    if (!m) return
    const a = m.event
    if (a.start === f.start && a.side === f.side && a.x === f.x && a.z === f.z && a.arrow === f.arrow) return m
  }
  find(f: Fx) {
    return this.stored(f)?.release
  }
  // Animate the moving end between consecutive visible event samples.
  // Without this an airborne prop steps sideways at every simulation tick.
  destination(f: Fx, alpha: number) {
    const m = this.stored(f)
    if (!m?.previous || m.through !== this.tick) return f.to
    this.at.x = mix(m.previous.x, f.to.x, alpha)
    this.at.z = mix(m.previous.z, f.to.z, alpha)
    return this.at
  }
}

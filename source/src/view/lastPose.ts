import type { Entity, Fx, World } from '../game/world'
import type { Unit } from '../game/catalog'
import type { PoseMix } from './melee'
import type { PosePair } from './footwork'
import type { PaintBox } from './paint'
import { snapshotPose, installRow } from './poseSnapshot'

export type MountPose = PosePair & { yaw: number }
type Sample = {
  id: number
  kind: Unit
  side: number
  x: number
  y: number
  z: number
  endX: number
  endZ: number
  yaw: number
  time: number
  step: number
  body: PoseMix
  horse?: MountPose
  frozen?: ReturnType<typeof snapshotPose>
}

/** Last articulated models seen by this camera. A matching already-visible
 * collapse can inherit one. Do not send new IDs or bones across the network,
 * and do not retain or resurrect any entity in World. */
export class LastPoses {
  private current = new Map<number, Sample>()
  private removed: Sample[] = []
  private slots: Sample[] = []
  private now = -100
  private tick = -1
  private world?: World
  private cursor = 0
  constructor(private readonly paint: Pick<PaintBox, 'atlas' | 'herd'>) {}
  begin(w: World, t: number) {
    this.cursor = 0
    if (this.world !== w || this.now > t || t - this.now > 4) {
      this.reset()
      this.world = w
    }
    this.now = t
    if (this.tick === w.tick) return
    this.tick = w.tick
    let n = 0
    for (const sample of this.removed) if (t - sample.time < 24) this.removed[n++] = sample
    this.removed.length = n
    for (const [id, sample] of this.current) {
      if (w.tick - sample.time > 1.51) this.current.delete(id)
      else if (!w.all.has(id)) {
        this.current.delete(id)
        if (this.removed.length < 384) this.removed.push(sample)
      }
    }
  }
  reset() {
    this.tick = -1
    this.world = undefined
    this.current.clear()
    this.removed.length = this.slots.length = 0
  }
  record(e: Entity, x: number, y: number, z: number, yaw: number, step: number, body: PoseMix, horse?: MountPose) {
    let f = this.current.get(e.id)
    if (!f) {
      if (this.current.size >= 640) return
      f = {
        id: e.id,
        kind: e.kind as Unit,
        side: e.side,
        x,
        y,
        z,
        yaw,
        endX: e.x,
        endZ: e.z,
        time: this.now,
        step,
        body,
        horse,
      }
      this.current.set(e.id, f)
      return
    }
    f.x = x
    f.y = y
    f.z = z
    f.endX = e.x
    f.endZ = e.z
    f.yaw = yaw
    f.kind = e.kind as Unit
    f.side = e.side
    f.step = step
    f.body = body
    f.horse = horse
    f.time = this.now
  }
  previous(f: Fx) {
    const dead = f.fallen
    if (!dead || !this.world?.visible(f)) return
    // Death follows the preceding movement tick. A match requires the
    // actual endpoint, never merely the nearest surviving unit in a crowd.
    return this.removed.find(
      (p) =>
        p.side === f.side &&
        p.kind === dead.kind &&
        !!p.horse === dead.horse &&
        p.id % 7 === dead.variant &&
        p.endX === f.x &&
        p.endZ === f.z &&
        f.start - p.time >= -0.00001 &&
        f.start - p.time <= 1.51,
    )
  }
  reserve(p: Sample) {
    const slot = this.cursor++
    if (this.slots[slot] !== p) {
      const fresh = (p.frozen ??= snapshotPose(p.body, p.horse, p.horse?.yaw ?? 0))
      installRow(this.paint.atlas, fresh.body, slot)
      if (fresh.horse) installRow(this.paint.herd, fresh.horse, slot)
      this.slots[slot] = p
    }
    return slot
  }
}

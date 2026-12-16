import { Vector3, Quaternion } from 'three'
import type { Entity, World } from '../game/world'
import { atWork, type Occupation, type Labour } from './occupation'
import { boneId } from './poseBones'
import { samples, stride, clips } from './poseTexture'

export type WorkBeat = { job: Labour; x: number; y: number; z: number; seed: number; start: number }
type Track = { time: number; cycle: number; job: Labour }
const markers = (job: Labour, at: number[], x: number, y: number) =>
  at.map((row) => {
    const clip = clips[job]
    const i = (clip.first + row) * stride + boneId('rightGrip') * 8
    const point = new Vector3(x, y, 0)
      .applyQuaternion(new Quaternion().fromArray(samples, i + 4))
      .add(new Vector3().fromArray(samples, i))
    return { phase: row / clip.length, point }
  })
// Sample once at the actual contact pose in each authored work cycle.
// These local points are shared by the chips and the spatial sound.
export const workMarks = {
  timber: markers('timber', [15], 0.118, 0.621),
  quarry: markers('quarry', [8, 36], 0.165, 0.664),
  repair: markers('repair', [7, 27], 0.107, 0.54),
  farming: markers('farming', [10], 0, 0.565),
  pick: markers('pick', [14], 0, 0),
}

export class WorkBeats {
  active: WorkBeat[] = []
  struck: WorkBeat[] = []
  now = 0
  private w?: World
  private tracks = new WeakMap<Entity, Track>()
  reset() {
    this.w = undefined
    this.active.length = this.struck.length = 0
    this.tracks = new WeakMap()
  }
  begin(w: World, t: number) {
    if (this.w !== w || t < this.now || t > this.now + 5) this.reset()
    this.w = w
    this.now = t
    this.struck.length = 0
    let n = 0
    for (const a of this.active) if (t - a.start < 4.38 && w.visible(a)) this.active[n++] = a
    this.active.length = n
  }
  sample(e: Entity, job: Occupation, x: number, y: number, z: number, yaw: number) {
    if (!this.w || !atWork(job.item) || job.cycle === undefined || !job.pace) return
    const t = this.now,
      kind = job.item,
      cycle = job.cycle
    let old = this.tracks.get(e)
    if (!old || old.job !== kind || t - old.time > 1.75 || old.cycle > cycle) {
      this.tracks.set(e, { job: kind, time: t, cycle })
      return
    }
    if (t === old.time) return
    const before = old.cycle
    old.time = t
    old.cycle = cycle
    if (e.walking || job.weight < 0.92 || t - e.hit < 4 || this.active.length >= 64 || !this.w.visible(e)) return
    for (const { phase, point } of workMarks[kind]) {
      const at = Math.floor(cycle - phase) + phase
      if (at <= before) continue
      const s = Math.sin(yaw),
        c = Math.cos(yaw)
      const beat = {
        job: kind,
        start: t - (cycle - at) / job.pace,
        x: x + c * point.x + s * point.z,
        y: y + point.y,
        z: z - s * point.x + c * point.z,
        seed: e.id * 107 + Math.floor(at * 16),
      }
      this.active.push(beat)
      this.struck.push(beat)
    }
  }
}

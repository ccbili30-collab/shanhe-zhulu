import type { LastPoses } from './lastPose'
import type { Lens } from './camera'
import { descent, detailedFalls, impactSite } from './grounding'
import { TICK } from '../game/time'
import { clamp, hash, index, N, dist2 } from '../game/land'
import { type Entity, type World } from '../game/world'
import { marker } from './gait'
import type { PoseMix } from './melee'
import { boneId } from './poseBones'
import { samples, stride } from './poseTexture'
import { footBone } from './mountBones'
type Track = { time: number; air: number; boot: boolean }
const ankles = [boneId('rightFoot') * 8, boneId('leftFoot') * 8]
function row(f: number, i: number) {
  const k = Math.floor(f)
  const a = samples[k * stride + i],
    t = f - k
  return t ? a + (samples[(k + 1) * stride + i] - a) * t : a
}
function value(m: PoseMix, i: number) {
  const a = row(m.first, i)
  return m.weight > 0.0001 ? a + (row(m.second, i) - a) * m.weight : a
}
// Match the independent leg layer even when the upper body is reacting
// or turning. Sample the ankle centre rather than relying on a step timer.
function bootPoint(m: PoseMix, foot: number, axis: number) {
  const i = foot + axis
  if (m.legs && m.legs.strength >= 1) return value(m.legs, i)
  let a = value(m, i)
  if (m.overlay) a += (value(m.overlay, i) - a) * m.overlay.strength
  return m.legs ? a + (value(m.legs, i) - a) * m.legs.strength : a
}
export type Footfall = {
  x: number
  y: number
  z: number
  start: number
  dx: number
  dz: number
  side: number
  strength: number
  seed: number
  bridge: boolean
  owner: number
  boot: boolean
  leap?: boolean
  fall?: boolean
}

/** Detect contact on the interpolated pose, including transitions between
 * walk and gallop. A lifted foot has to cross the lower threshold once
 * before it can leave another mark. Particle, grit and audio share the event. */
export class Tracks {
  private world?: World
  private legs = new WeakMap<Entity, Track>()
  private previous = -Infinity
  private riders = 0
  private walkers = 0
  now = 0
  active: Footfall[] = []
  landed: Footfall[] = []
  reset() {
    this.world = undefined
    this.active.length = this.landed.length = 0
    this.legs = new WeakMap()
  }
  begin(w: World, t: number) {
    this.riders = 0
    this.walkers = 0
    this.landed.length = 0
    this.previous = this.now
    if (this.world !== w || this.now > t || t - this.now > 6) {
      this.previous = t
      this.world = w
      this.active.length = 0
      this.legs = new WeakMap()
    }
    this.now = t
    let n = 0
    for (const f of this.active) if (t - f.start < 5.6 && w.visible(f)) this.active[n++] = f
    this.active.length = n
  }
  // Check the interval crossed since the previous frame, including at
  // low refresh rates. A paused redraw cannot replay the same landing.
  landings(l: Pick<Lens, 'third' | 'size' | 'x' | 'z'>, seen: Pick<LastPoses, 'previous'>) {
    const w = this.world
    if (!w || this.previous === this.now || !detailedFalls(l)) return
    let count = 0
    for (let i = w.effects.length - 1; i >= 0; i--) {
      const f = w.effects[i]
      if (!f.fallen) continue
      const plan = descent(f.fallen)
      const start = f.start + TICK * plan.at
      if (
        start > this.now ||
        start <= this.previous ||
        this.now - start >= 5.6 ||
        !w.visible(f) ||
        dist2(f, l) > (l.third ? 361 : 1521)
      )
        continue
      const last = seen.previous(f)
      const at = impactSite(f, f.fallen, last)
      if (!w.visible(at) || at.x < 0.5 || at.z < 0.5 || at.x > N - 1.5 || at.z > N - 1.5) continue
      const hit: Footfall = {
        ...at,
        y: w.geo.height(at.x, at.z) + 0.023,
        start,
        side: f.side,
        fall: true,
        boot: false,
        strength: f.fallen.horse ? 1.4 : plan.clip === 'sink' ? 1.06 : 1.26,
        seed: Math.floor(10000 * hash(f.x + f.z * 17, f.start)),
        bridge: !!w.geo.bridge[index(at.x, at.z)],
        owner: last?.id ?? -1,
      }
      this.record(hit)
      if (++count >= 12) return
    }
  }
  private record(f: Footfall) {
    this.landed.push(f)
    if (this.active.length >= 84) this.active.shift()
    this.active.push(f)
  }
  track(
    e: Entity,
    pose: PoseMix,
    x: number,
    z: number,
    bearing: number,
    scale: number,
    advance: number,
    boot = false,
    leap = false,
  ) {
    const w = this.world
    if (!w) return
    const count = boot ? this.walkers++ : this.riders++
    if (count >= 96 && !w.controlled(e.id)) return
    let prior = this.legs.get(e)
    const now = this.now
    if (!prior || prior.boot !== boot) {
      prior = { time: now - 10, air: 0, boot }
      this.legs.set(e, prior)
    }
    if (prior.time === now) return
    if (now - prior.time > 1.51) prior.air = 0
    prior.time = now
    const point = boot ? bootPoint : marker
    for (let i = 0; i < (boot ? 2 : 4); i++) {
      const foot = boot ? ankles[i] : footBone(i)
      const h = point(pose, foot, 1),
        bit = 1 << i
      if (h > (leap ? 0.122 : boot ? 0.089 : 0.082)) prior.air |= bit
      if (h > (boot ? 0.061 : 0.046) || !(prior.air & bit)) continue
      prior.air &= ~bit
      if ((!leap && advance < 0.048) || (this.landed.length >= 18 && !w.controlled(e.id))) continue
      const a = point(pose, foot, 0) * scale,
        b = point(pose, foot, 2) * scale
      const dx = Math.sin(bearing),
        dz = Math.cos(bearing)
      const px = clamp(x + a * dz + b * dx, 0.5, N - 1.5),
        pz = clamp(z - a * dx + b * dz, 0.5, N - 1.5)
      // A side step throws particles against the travel direction while
      // the local soles are transformed by the facing of the character.
      const vx = e.x - e.previous.x,
        vz = e.z - e.previous.z
      const distance = boot ? Math.hypot(vx, vz) : 0
      if (!w.visible({ x: px, z: pz })) continue
      const f = {
        x: px,
        y: w.geo.height(px, pz) + 0.025,
        z: pz,
        start: now,
        dx: distance > 0.001 ? vx / distance : dx,
        dz: distance > 0.001 ? vz / distance : dz,
        boot,
        leap,
        side: i,
        strength: leap
          ? 1.26
          : boot
            ? clamp(advance / (0.285 * scale), 0.29, 1.03)
            : clamp(advance / 0.34, 0.34, 1.19),
        seed: Math.floor(10000 * hash(e.id * 17 + i, Math.floor(now))),
        bridge: !!w.geo.bridge[index(px, pz)],
        owner: e.id,
      }
      this.record(f)
    }
  }
}

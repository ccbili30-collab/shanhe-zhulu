import { isHero } from '../game/catalog'
import type { Fallen } from '../game/world'
import { clamp, type Point } from '../game/land'
import type { Lens } from './camera'
import type { LastPoses } from './lastPose'
import { clips, frame, samples, stride } from './poseTexture'

export const detailedFalls = (l: Pick<Lens, 'third' | 'size'>) => l.third || l.size <= 46

type Last = ReturnType<LastPoses['previous']>
type Take = 'fall' | 'sink' | 'topple'
const ease = (t: number) => {
  const s = clamp(t, 0, 1)
  return s * s * (3 - 2 * s)
}
// Locate the first bottom of the pelvis after release. The slower forward
// collapse can still be upright when a backward fall has already landed.
// Use the same transforms that go into the GPU atlas, including retargeting.
function contact(clip: Take) {
  const { first, length } = clips[clip]
  let low = Infinity
  for (let j = 0; j <= length; j++) low = Math.min(low, samples[(first + j) * stride + 1])
  for (let j = 1; j <= length; j++) {
    const p = (first + j) * stride
    if (samples[p + 1] <= low + 0.016) return { x: samples[p], z: samples[p + 2], u: j / length }
  }
  throw Error('Missing ground contact in ' + clip)
}
const touchdowns = { fall: contact('fall'), topple: contact('topple'), sink: contact('sink') }
function action(clip: Take, seconds: number, offset = 0) {
  const touch = touchdowns[clip]
  return { clip, at: (touch.u - offset) * seconds, touch, row: (t: number) => frame(clip, offset + t / seconds) }
}
const turnOver = action('topple', 0.97, 0.088)
const forward = action('sink', 1.26)
const rider = action('fall', 0.81)
const ordinary = Array.from({ length: 7 }, (_, i) => action('fall', 0.724 + i * 0.018))
export function descent(f: Fallen) {
  if (f.horse) return rider
  if (f.kind === 'guard' && f.variant % 3 === 1) return turnOver
  if (f.variant % 3 === 2) return forward
  return ordinary[f.variant] ?? ordinary[0]
}

// Match the yaw and lateral drift of the rider against the departing
// mount. By touchdown the seat and initial interpolation are both gone.
export function retreat(p: Point, f: Fallen, t: number, last?: Last) {
  const facing = last?.yaw ?? f.angle
  const offset = last?.horse?.yaw ?? 0
  const start = facing + offset
  const sign = offset > 0.22 ? -1 : f.variant % 2 ? 1 : -1
  const shift = f.horse ? 0.519 * sign * ease(t / 0.385) : 0
  const back = descent(f).clip === 'topple' ? 0.273 * ease(t / 0.321) : 0
  const x = p.x + Math.cos(start) * shift - Math.sin(facing) * back
  const z = p.z - Math.sin(start) * shift - Math.cos(facing) * back
  return { x, z, start, sign, facing }
}
export function impactSite(p: Point, f: Fallen, last?: Last) {
  const plan = descent(f)
  const anchor = retreat(p, f, plan.at, last)
  const scale = isHero(f.kind) ? 1.116 : 1
  const sx = Math.sin(anchor.facing),
    sz = Math.cos(anchor.facing)
  const direction = plan.clip === 'sink' ? -1 : 1
  const { x, z } = plan.touch
  return {
    x: anchor.x + (sz * x + sx * z) * scale,
    z: anchor.z + (sz * z - sx * x) * scale,
    dx: sx * direction,
    dz: sz * direction,
  }
}

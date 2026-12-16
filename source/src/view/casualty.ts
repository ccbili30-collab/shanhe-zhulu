import { clamp, dist2, mix } from '../game/land'
import { isHero } from '../game/catalog'
import type { World, Side } from '../game/world'
import type { Batches } from './paint'
import type { Lens } from './camera'
import type { LastPoses } from './lastPose'
import { fighter, steed } from './actors'
import { runningFrame, horseFrame, saddleOffset } from './gait'
import { TICK } from '../game/time'
import { descent, detailedFalls, retreat } from './grounding'
import { exitCapacity } from './poseTexture'
import { modelElevation } from './elevation'

const ease = (v: number) => {
  const f = clamp(v, 0, 1)
  return f * f * (3 - 2 * f)
}

/** An arc followed by a tangent. March in fixed distance increments so the
 * last clear point by a wall does not drift as the desired length grows. */
export function freeHorse(
  w: { nav: Pick<World['nav'], 'clear'> },
  side: Side,
  x: number,
  z: number,
  angle: number,
  sign: number,
  distance: number,
) {
  const radius = 1.23
  let hx = x,
    hz = z,
    yaw = angle,
    d = 0
  const unit = 0.12
  function advance(v: number) {
    const arc = Math.min(radius * 1.13, v),
      a = angle - (sign * arc) / radius
    const nx = x + radius * sign * (Math.cos(a) - Math.cos(angle)) + Math.sin(a) * (v - arc)
    const nz = z + radius * sign * (Math.sin(angle) - Math.sin(a)) + Math.cos(a) * (v - arc)
    if (!w.nav.clear(nx, nz, side)) return false
    hx = nx
    hz = nz
    yaw = a
    d = v
    return true
  }
  for (let i = 1; d < distance; i++) {
    if (advance(Math.min(i * unit, distance))) continue
    // A partial interval may have been visible on the previous frame.
    // Refine the same fixed interval, even as the desired length grows.
    let high = i * unit
    for (let j = 0; j < 12; j++) {
      const mid = Math.min(distance, (d + high) * 0.5)
      if (!advance(mid)) high = mid
    }
    break
  }
  return { x: hx, z: hz, yaw, d }
}

/** A unit leaves collision, selection, and AI immediately at zero hp. Only a
 * short, non-interactive shell remains visible at the same location. */
export function casualties(w: World, b: Batches, l: Lens, alpha: number, seen: LastPoses) {
  if (!detailedFalls(l)) return
  const height = modelElevation(w.geo)
  let remaining = w.units.length > 800 ? 24 : exitCapacity
  for (let i = w.effects.length - 1; i >= 0 && remaining; i--) {
    const f = w.effects[i]
    if (!f.fallen || !w.visible(f) || dist2(l, f) > (l.third ? 361 : 1521)) continue
    const { kind: k, horse, elite } = f.fallen
    const t = (w.tick + alpha - f.start) / TICK
    const { x, z, side } = f,
      y = height(x, z)
    if (!l.inView(x, y + 0.45, z, 2.15) || t < 0 || t >= 2.05) continue
    remaining--
    const scale = isHero(k) ? 1.116 : 1
    const plan = descent(f.fallen)
    const row = plan.row(t)
    const fade = ease((t - 1.47) / 0.58)
    const last = seen.previous(f)
    const carry = last ? 1 - ease(t / (horse ? 0.226 : plan.clip === 'topple' ? 0.139 : 0.174)) : 0
    const slot = last && carry > 0 ? seen.reserve(last) : -1
    const body = slot >= 0 ? b.paint.atlas.userData.bakedRows + slot : row
    const { facing, start, sign, x: px, z: pz } = retreat(f, f.fallen, t, last)
    const moved = 1 - ease(t / 0.13)
    let ax = px,
      az = pz
    if (last) {
      ax += moved * (last.x - x)
      az += moved * (last.z - z)
    }
    let ay = height(ax, az)
    if (horse) {
      const seat = last?.horse ? saddleOffset(last.horse, start, scale) : { x: 0, y: 0.44 * scale, z: 0 }
      const u = clamp(t / 0.49, 0, 1)
      ax += seat.x * (1 - ease(u))
      az += seat.z * (1 - ease(u))
      ay = mix((last?.y ?? y) + seat.y, ay, u * u * (1.75 - 0.75 * u)) + 0.048 * Math.sin(Math.PI * u)
    } else if (last) ay = mix(ay, last.y, moved)
    b.add(
      'unit' + k + side + false + elite,
      () => fighter(k, side, false, elite),
      ax,
      ay - 0.11 * fade,
      az,
      facing,
      scale,
      scale,
      scale,
      b.paint.humans,
      true,
      row,
      body,
      carry,
      -fade,
      undefined,
      undefined,
      undefined,
      (last?.body.slide ?? 0) * carry,
      b.paint.clearance.departure(l, last?.id ?? 0, ax, ay, az, scale, false, t),
    )
    if (!horse || t >= 1.46) continue
    const desired = 2.97 * (t - 0.097 * (1 - Math.exp(-t / 0.097)))
    const path = freeHorse(w, side, x, z, start, sign, desired)
    const hx = path.x + (last ? moved * (last.x - x) : 0),
      hz = path.z + (last ? moved * (last.z - z) : 0)
    if (!w.visible({ x: hx, z: hz })) continue
    const run = runningFrame(path.d + (last?.step ?? 0), last?.id ?? f.fallen.variant, scale)
    const now = slot >= 0 ? b.paint.herd.userData.bakedRows + slot : horseFrame('watch', t / 2)
    const progress = ease(t / 0.22) * (1 - ease((desired - path.d - 0.03) / 0.46) * ease((t - 0.225) / 0.24))
    const dissolve = ease((t - 0.78) / 0.68)
    b.add(
      'empty-horse' + k + side + elite,
      () => steed(k, side, elite, false),
      hx,
      height(hx, hz),
      hz,
      path.yaw,
      scale,
      scale,
      scale,
      b.paint.steeds,
      true,
      now,
      run,
      progress,
      -dissolve,
      undefined,
      undefined,
      undefined,
      0,
      b.paint.clearance.departure(l, last?.id ?? 0, hx, height(hx, hz), hz, scale, true, t),
    )
  }
}

import type { Entity, World } from '../game/world'
import type { Lens } from './camera'
import { isBoat, mounted, spec } from '../game/catalog'
import { mix } from '../game/land'

export type Viewpoint = Pick<Lens, 'x' | 'z' | 'goal' | 'tilt' | 'yaw'> & { lead: number }

/** Never centre the camera on the fogged end of an order. The rider's own
 * target is only an optional compositional hint for a close, visible pair. */
export function partner(w: World, lead: Entity, preferred = 0) {
  const order = lead.orders[0]
  const manual = w.manual?.id === lead.id ? w.manual : w.partner?.id === lead.id ? w.partner : undefined
  const pending = lead.cool ? w.exchanges.find((f) => f.actor === lead.id && !f.flight && !f.heal) : undefined
  const id = preferred || pending?.target || manual?.lock || lead.aim || (order?.act === 'fight' ? order.target : 0)
  const e = id ? w.all.get(id) : undefined
  if (!e || e.side === lead.side || spec[e.kind].size || e.hp <= 0 || e.host || (e.side !== 1 && !w.visible(e)))
    return
  const dx = e.x - lead.x,
    dz = e.z - lead.z
  if (dx * dx + dz * dz > 8) return
  return e
}

// Evaluate a few static three-quarter views when entering. Only the set of
// obstacles that this client can actually see participates in the score.
function clearSide(l: Lens, w: World, e: Entity, heading: number) {
  const obstacles: { dx: number; dz: number; radius: number; top: number }[] = []
  const base = w.geo.ground(e.x, e.z)
  const add = (x: number, z: number, radius: number, top: number) => {
    const dx = x - e.x,
      dz = z - e.z
    if (dx * dx + dz * dz > (7.4 + radius) ** 2) return
    obstacles.push({ dx, dz, radius, top: top + w.geo.ground(x, z) - base })
  }
  for (const n of w.landscape()) {
    if (!w.visible(n)) continue
    if (n.kind === 'tree') add(n.x, n.z, 0.9, 3.7)
    if (n.kind === 'fruit' || n.kind === 'rock' || n.kind === 'ore')
      add(n.x, n.z, 0.83, n.kind === 'fruit' ? 0.81 : 1.12)
  }
  for (const h of w.landmarks()) {
    if (h.kind !== 'field' && w.visible(h)) add(h.x, h.z, spec[h.kind].size * 0.62, spec[h.kind].height * h.build)
  }
  w.nearby(e, 5, (a) => {
    if (a !== e && !spec[a.kind].size && (a.side === 1 || w.visible(a)))
      add(a.x, a.z, mounted(a.kind) ? 0.53 : 0.31, mounted(a.kind) ? 1.73 : 1.1)
  })
  let best = Infinity,
    turn = 0
  for (const angle of [1.29, -1.29, 1.68, -1.68, 0.96, -0.96, 2.03, -2.03]) {
    const yaw = heading + angle,
      sin = Math.sin(yaw),
      cos = Math.cos(yaw)
    const delta = Math.atan2(Math.sin(yaw - l.yaw), Math.cos(yaw - l.yaw))
    let score = Math.abs(delta) * 0.1 + Math.abs(Math.abs(angle) - 1.29) * 0.51
    for (const { dx, dz, radius, top } of obstacles) {
      const along = sin * dx + cos * dz
      if (along < 0.1 || along > 6.18 + radius || top < 0.12 + Math.max(0, along - radius) * 0.39) continue
      const away = Math.abs(dx * cos - dz * sin)
      const band = radius + 0.52 - 0.06 * along
      score += Math.max(0, 1 - away / band) * (along < 1.6 ? 3 : 1.2)
    }
    if (score < best) {
      best = score
      turn = delta
    }
  }
  return turn
}

export function approach(l: Lens, w: World, e: Entity) {
  const b = partner(w, e)
  // A fixed three-quarter view keeps both combatants in shot. Don't orbit
  // automatically as opponents change, or fight the player's own rotation.
  const heading = b ? Math.atan2(b.x - e.x, b.z - e.z) : e.angle
  l.yaw += clearSide(l, w, e, heading)
  l.tilt = 0.372
  l.goal = isBoat(e.kind) ? 6.2 : 4
  l.jump(e)
}

export function accompany(l: Lens, w: World, e: Entity, close: boolean, dt: number, alpha: number) {
  const b = close && partner(w, e)
  const x = mix(e.previous.x, e.x, alpha),
    z = mix(e.previous.z, e.z, alpha)
  const f = 1 - Math.exp(-dt * (close ? 21 : 9))
  // Use the same interpolated positions as the renderer and preserve the
  // centre through a pause. Limit the lead to avoid a jump on losing sight.
  let toX = x,
    toZ = z
  if (b) {
    const dx = mix(b.previous.x, b.x, alpha) - x,
      dz = mix(b.previous.z, b.z, alpha) - z
    const amount = Math.min(0.46, 0.88 / Math.max(0.1, Math.hypot(dx, dz)))
    toX += dx * amount
    toZ += dz * amount
  }
  l.x = mix(l.x, toX, f)
  l.z = mix(l.z, toZ, f)
}

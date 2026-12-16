import { mobile } from '../game/catalog'
import { clamp, mix } from '../game/land'
import type { Entity, World } from '../game/world'
import { frame } from './poseTexture'

type State = { time: number; strength: number }
const ease = (x: number) => {
  x = clamp(x, 0, 1)
  return x * x * (3 - 2 * x)
}

// Only lean into an existing visible engagement. Approaching a friendly
// unit, turning away, or moving to a map point keeps ordinary locomotion.
// The lower body always comes from the distance-matched step cycle.
export class Advances {
  private actors = new WeakMap<Entity, State>()
  sample(w: World, e: Entity, alpha: number, advance: number) {
    if (e.kind !== 'guard' || w.controlled(e.id)) return
    let state = this.actors.get(e)
    const t = w.tick + alpha
    if (state && (state.time > t || t - state.time > 2.5)) state = undefined
    let target = 0
    if (e.walking && advance > 0.025 && e.cool < 4) {
      const order = e.orders[0]
      const id = e.aim || (order?.act === 'fight' && order.target)
      const b = id ? w.all.get(id) : undefined
      if (b && b.side !== e.side && !b.host && b.hp > 0 && mobile(b.kind) && (b.side === 1 || w.visible(b))) {
        const dx = mix(b.previous.x - e.previous.x, b.x - e.x, alpha)
        const dz = mix(b.previous.z - e.previous.z, b.z - e.z, alpha)
        const d = Math.hypot(dx, dz)
        if (d > 0.34 && d < 5.28) {
          const cosine = (dx * (e.x - e.previous.x) + dz * (e.z - e.previous.z)) / (d * advance)
          target = ease((cosine - 0.35) / 0.54) * ease((5.28 - d) / 2.42) * ease(advance / 0.143)
        }
      }
    }
    if (!state) {
      if (!target) return
      this.actors.set(e, (state = { time: t, strength: 0 }))
    }
    const dt = t - state.time
    state.time = t
    state.strength += clamp(target - state.strength, -dt * 0.67, dt * 0.705)
    if (state.strength < 0.001) return
    const step = e.step - (1 - alpha) * advance
    const phase = 0.278 + 0.142 * Math.sin(step * 4.1 + e.id)
    return { row: frame('shieldRun', phase), weight: ease(state.strength) }
  }
}

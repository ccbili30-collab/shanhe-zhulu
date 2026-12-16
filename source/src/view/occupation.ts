import type { Entity, World } from '../game/world'
import { spec, type Res } from '../game/catalog'
import { TICK } from '../game/time'
import { clamp, dist2 } from '../game/land'
import { frame, clips } from './poseTexture'

export type Labour = 'timber' | 'repair' | 'quarry' | 'farming' | 'pick'
export type Baggage = Res | 'seal'
export type Job = Labour | Baggage | 'defend'
export type Occupation = { item?: Job; row?: number; weight: number; cycle?: number; pace?: number }
export const atWork = (name?: Job): name is Labour =>
  name === 'timber' || name === 'repair' || name === 'quarry' || name === 'farming' || name === 'pick'

/** Use only work and cargo already visible to this client. A masked unit in a
 * network game supplies neither orders nor inventory. Never infer either. */
export function assignment(w: World, e: Entity): Job | undefined {
  if (e.kind !== 'worker' && e.kind !== 'sapper') return
  const o = e.orders[0]
  const citizen = e.kind === 'worker'
  if (e.cool > 0 && Math.round(spec[e.kind].interval * TICK) - e.cool < 8) return citizen ? 'defend' : undefined
  // Co-workers can displace each other slightly for one tick. Keep the
  // current equipment through a short adjustment at the same site. Only
  // a real return trip should show a bundle in this cycle.
  const adjust = o?.act === 'work' && e.load > 0 && e.bag === o.resource && dist2(e, o.to) < 2.56
  if (o && (e.working || adjust)) {
    if (o.act === 'build' || o.act === 'repair') return 'repair'
    if (o.act === 'work' && citizen) {
      const site = w.item(o.target)
      switch (site?.kind) {
        case 'tree':
          return 'timber'
        case 'ore':
        case 'rock':
          return 'quarry'
        case 'field':
          return 'farming'
        case 'fruit':
        case 'deer':
          return 'pick'
      }
    }
  }
  if (!citizen) return
  if (e.aim || o?.act === 'fight' || o?.act === 'march') return 'defend'
  if (e.relic) return 'seal'
  if (e.load > 0.0001) return e.bag
}
const smooth = (x: number) => {
  const t = clamp(x, 0, 1)
  return t * t * (3 - 2 * t)
}
type Entry = { item?: Job; since: number; time: number; leaving?: number; last?: number }
/** Fade between a walking or standing body and a work loop. The visual
 * clock is the same fixed simulation time as combat. Once an order changes
 * the prop is switched immediately, the previous stance eases out. */
export class Occupations {
  private history = new WeakMap<Entity, Entry>()
  sample(w: World, e: Entity, alpha: number): Occupation | undefined {
    const t = w.tick + alpha,
      item = assignment(w, e)
    let a = this.history.get(e)
    if (!a || a.time > t || a.time < t - 4) {
      a = { item, since: t - 4, time: t }
      this.history.set(e, a)
    } else if (a.item !== item) {
      a.leaving = a.last
      a.item = item
      a.since = t
    }
    a.time = t
    if (atWork(item)) {
      // Stagger workers without randomness. These rates never change the
      // amount collected, deposited or built by a simulation tick.
      const pace = (0.93 + ((e.id * 37) % 17) * 0.009) / (clips[item].seconds * TICK)
      const cycle = t * pace + ((e.id * 0.61803399) % 1)
      const row = frame(item, cycle - Math.floor(cycle))
      a.last = row
      return { item, row, weight: smooth((t - a.since) / 1.59), cycle, pace }
    }
    a.last = undefined
    const remain = 1 - smooth((t - a.since) / 1.36)
    if (a.leaving !== undefined && remain > 0) return { item, row: a.leaving, weight: remain }
    return item ? { item, weight: 0 } : undefined
  }
}

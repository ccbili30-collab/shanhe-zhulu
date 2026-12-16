import { Game } from './game'
import { type Unit, spec } from './catalog'
import { type Entity, type Side } from './world'
import { pos } from './land'
export const grounds = { foot: '阵前步战', saddle: '轻骑遭遇', volley: '弓骑合射', field: '百人会战' }
export type Ground = keyof typeof grounds
export const drillMode = (k: unknown): k is Ground => typeof k === 'string' && Object.hasOwn(grounds, k)
export type Drill = { mode: Ground; lead: number; opponent: number; allies: number[]; rivals: number[] }

/** Set up an independent encounter on the Chengdu terrain. From tick zero
 * everything, including the opponent, follows normal battle and replay rules. */
export function muster(mode: Ground) {
  const w = new Game({ mode: 'free', reveal: true, difficulty: 'learn', seed: 214 })
  const start = w.snapshot()
  start.people = start.people.filter((e) => spec[e.kind].size || e.kind === 'liubei' || e.kind === 'worker')
  w.restore(start)
  const lead = w.units.find((e) => e.kind === 'liubei')!
  const field = mode === 'field',
    volley = mode === 'volley',
    foot = mode === 'foot'
  const x = field ? 97 : 59,
    z = field ? 74 : 51
  const roster: Record<Side, Entity[]> = { 1: [], 2: [] }
  function place(side: Side, k: Unit, depth: number, lane: number, existing?: Entity) {
    const point = { x: x + (side === 1 ? -depth : depth), z: z + lane }
    if (!w.nav.clear(point.x, point.z, side)) throw Error('试阵地点不可通行')
    const e = existing ?? w.spawn(side, k, point)
    Object.assign(e, point, {
      angle: side === 1 ? Math.PI / 2 : -Math.PI / 2,
      previous: pos(point),
      orders: [],
      aim: 0,
      step: 0,
      stance: 'free',
    })
    if (e === lead && foot) e.foot = true
    roster[side].push(e)
    return e
  }
  const spacing = foot ? 1.06 : volley ? 1.26 : field ? 3.04 : 2.46
  place(1, 'liubei', spacing, 0, lead)
  const opponent = place(2, foot ? 'guard' : 'rider', spacing, 0)
  if (!foot)
    for (const side of [1, 2] as const) {
      if (field) {
        for (let row = 0; row < 5; row++)
          for (let column = 0; column < 10; column++) {
            if (!row && column === 5) continue
            const k: Unit =
              column === 0 || column === 9 ? 'rider' : row > 2 ? 'archer' : row === 1 ? 'pike' : 'guard'
            const lane = column - 4.5
            place(side, k, spacing + row * 1.06 + 0.075 * ((column + row) % 3), !row && column === 4 ? -0.98 : lane)
          }
      } else if (volley) {
        place(side, 'guard', 1.01, -1.37)
        place(side, 'guard', 1.01, 1.37)
        place(side, 'archer', 2.51, 0)
        place(side, 'ranger', 2.27, -1.52)
        place(side, 'horsebow', 2.46, 1.61)
      } else {
        for (const s of [-1, 1]) {
          place(side, 'rider', spacing + 0.91, s * 1.5)
          place(side, 'scout', spacing + 1.81, s * 2.95)
        }
      }
    }
  for (const side of [1, 2] as const) {
    const enemies = roster[side === 1 ? 2 : 1]
    for (const [i, e] of roster[side].entries()) {
      const target = enemies[volley ? i % 3 : i]
      if (e === lead && !field && !volley) continue
      if (field) e.orders.push({ act: 'march', to: { x: target.x, z: target.z } })
      else e.orders.push({ act: 'fight', target: target.id, to: pos(target) })
    }
  }
  w.reindex()
  w.recount()
  w.reveal()
  const ids = (e: Entity) => e.id
  const drill: Drill = {
    mode,
    lead: lead.id,
    opponent: opponent.id,
    allies: roster[1].map(ids),
    rivals: roster[2].map(ids),
  }
  return { game: w, drill }
}

import { aidBonus, impact } from './maneuver'
import { direction } from './numeric'
import { windup, TICK } from './time'
import { award } from './service'
import { archer, isBoat, isStructure, mobile, spec } from './catalog'
import { boxDistance, dist2, pos } from './land'
import { riding, type Entity, type World, type ExchangeEvent } from './world'

export const canReach = (e: Entity, b: Entity) =>
  spec[e.kind].range > 2 || !isBoat(b.kind) || isBoat(e.kind) || b.kind === 'ferry'
function damage(w: World, e: Entity, b: Entity) {
  let power = w.power(e)
  if (e.kind === 'engine' && isStructure(b.kind)) power += 135
  if (e.kind === 'pike' && riding(b)) power += 22
  if (e.kind === 'guard' && (isStructure(b.kind) || b.kind === 'pike')) power += 6
  if (e.kind === 'rider' && archer(b.kind)) power += 9
  if (archer(e.kind) && ['guard', 'pike', 'farmer', 'escort', 'sapper'].includes(b.kind)) power += 4
  if (e.kind === 'ranger' && w.geo.ground(e.x, e.z) - w.geo.ground(b.x, b.z) >= 0.35) power += 5
  if (e.kind === 'clipper' && isBoat(b.kind)) power += 7
  if (isStructure(b.kind) && archer(e.kind)) power *= 0.42
  return Math.max(1, power - w.armor(b))
}

function start(w: World, e: Entity, b: Entity, heal: boolean) {
  if ((!heal && w.armistice) || e.cool > 0 || e.hp <= 0 || b.hp <= 0 || (e.side === b.side) !== heal) return false
  e.cool = Math.round(spec[e.kind].interval * TICK)
  e.working = true
  return true
}

function help(w: World, e: Entity, b: Entity) {
  if (b.hp < w.max(b.side, b.kind)) award(w, e, 7)
  b.hp = Math.min(w.max(b.side, b.kind), b.hp + (w.tech(e.side, 'court') ? 24 : 16) + aidBonus(w, e))
  w.fx('heal', e, b, e.side)
}
function land(w: World, attack: ExchangeEvent, b: Entity, base: number, owner?: Entity, legacy = false) {
  const { side, kind, flight } = attack
  const source = owner ?? attack
  const resolved = owner?.rhythm || b.rhythm ? impact(w, source, b, base) : undefined
  const d = resolved?.amount ?? base
  // A projectile already travelled to the contact point. Hide the original
  // location on the impact event, even if the source has moved out of sight.
  const from = flight ? b : owner!
  if (!d) {
    const fx = w.fx('blow', from, b, side)
    if (fx) fx.parry = true
    return
  }
  b.hp -= d
  b.hit = w.tick
  if (owner) award(w, owner, b.hp <= 0 ? 18 : isStructure(b.kind) ? 6 : 9)
  if (
    (b.side === 1 || w.options.table === 'duel') &&
    w.tick % 4 === 0 &&
    !w.notesFor(b.side).some((n) => n.type === 'danger' && w.tick - n.tick < 140 && dist2(n, b) < 324)
  )
    w.tell(b.side, isStructure(b.kind) ? '城内告急' : '我军遇袭', b, 'danger')
  const effect = w.fx(legacy && owner && w.range(owner) > 2 ? 'cast' : 'blow', from, b, side, '−' + Math.round(d))
  if (effect && resolved?.bonus) effect.bonus = resolved.bonus
  if (effect && flight && archer(kind)) effect.arrow = kind === 'ranger' ? 'bolt' : true
  if (kind === 'zhang')
    w.nearby(b, 1.65, (a) => {
      if (a.side !== side && mobile(a.kind) && a !== b) a.cool = Math.max(a.cool, 6)
    })
  if (b.hp <= 0) w.teams[side].stats.kills++
  else if (
    owner &&
    b.stance !== 'peace' &&
    !b.aim &&
    spec[b.kind].power &&
    mobile(b.kind) &&
    !b.orders[0] &&
    canReach(b, owner)
  )
    b.aim = owner.id
}
function accept(w: World, e: Entity, b: Entity, heal: boolean): ExchangeEvent {
  return { actor: e.id, kind: e.kind, side: e.side, target: b.id, due: w.tick + windup, heal }
}
/** Immediate resolution for tapes recorded before timed combat, and for
 * isolated combat-rule tests. New matches always go through engage(). */
export function strike(w: World, e: Entity, b: Entity, heal = false) {
  if (!start(w, e, b, heal)) return
  if (heal) help(w, e, b)
  else land(w, accept(w, e, b, false), b, damage(w, e, b), e, true)
}
function launch(w: World, a: ExchangeEvent, e: Entity, b: Entity) {
  const duration = Math.min(5, Math.max(2, Math.round(1.04 + Math.sqrt(dist2(e, b)) * 0.35)))
  a.flight = {
    from: pos(e),
    launched: w.tick,
    amount: damage(w, e, b),
    source: spec[e.kind].height * 0.81 + (riding(e) ? 0.46 : 0),
  }
  a.due = w.tick + duration
}
export function engage(w: World, e: Entity, b: Entity, heal = false) {
  if (!w.options.timedCombat) return strike(w, e, b, heal)
  if (!start(w, e, b, heal)) return
  const event = accept(w, e, b, heal)
  if (isStructure(e.kind) || isBoat(e.kind)) launch(w, event, e, b)
  w.exchanges.push(event)
}
/** Exchanges are tied to the simulation clock. Resolve them in launch order
 * before any new actions. A released missile remains in flight after the
 * caster dies. A wind-up can be evaded by moving clear or taking shelter. */
export function contacts(w: World) {
  let next = 0
  for (const a of w.exchanges) {
    const b = w.all.get(a.target)
    if (!b || b.hp <= 0 || b.host || (a.side === b.side) !== a.heal || (!a.heal && w.armistice)) continue
    const e = w.all.get(a.actor)
    const available = e && e.side === a.side && e.hp > 0 && e.kind === a.kind && !e.host ? e : undefined
    if (!a.flight && !available) continue
    if (w.tick < a.due) {
      w.exchanges[next++] = a
      continue
    }
    if (a.flight) {
      land(w, a, b, a.flight.amount, available)
      continue
    }
    if (!available || (!a.heal && !w.visible(b, a.side))) continue
    const range = w.range(available)
    if (boxDistance(available, b, spec[b.kind].size) > range + 0.08) continue
    available.angle = direction(b.x - available.x, b.z - available.z)
    if (a.heal) {
      if (b.hp < w.max(b.side, b.kind)) help(w, available, b)
    } else if (range > 2) {
      launch(w, a, available, b)
      w.exchanges[next++] = a
    } else land(w, a, b, damage(w, available, b), available)
  }
  w.exchanges.length = next
}
export function showFlights(w: World) {
  for (const a of w.exchanges) {
    if (!a.flight) continue
    const b = w.all.get(a.target)
    if (!b || b.host || !w.visible(b, a.side)) continue
    const f = w.fx('flight', a.flight.from, b, a.side)
    if (f) {
      f.start = a.flight.launched
      f.duration = a.due - f.start
      f.source = a.flight.source
      if (archer(a.kind)) f.arrow = a.kind === 'ranger' ? 'bolt' : true
    }
  }
}

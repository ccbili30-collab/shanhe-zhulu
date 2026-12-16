import { dist2, pos } from './land'
import type { Drill } from './drill'
import { exercises, resumeExercise, subframes, type Exercise, type Rehearsal } from './rehearsal'
import type { Entity, Side } from './world'

export type Take = {
  scene: Exercise
  frame: number
  actor: number
  target: number
  focus?: number
  zoom: number
  azimuth: number
  elevation: number
}

function nearest(units: Entity[], side: Side, from: Entity) {
  let result: Entity | undefined
  let d = Infinity
  for (const e of units) {
    if (e.side !== side || e.hp <= 0 || e.host) continue
    const n = dist2(e, from)
    if (n < d) {
      d = n
      result = e
    }
  }
  return result
}

/** In an enemy close-up let the player take their nearest ally. If the
 * watched soldier has retired, offer a surviving pair from the same side. */
export function choosePair(tape: Rehearsal, frame: number, focus?: number) {
  const list = tape.frames[Math.floor(frame / subframes)]?.units
  if (!list?.length) return
  const watched = focus && list.find((e) => e.id === focus)
  const anchor = watched || list.find((e) => e.id === tape.lead) || list[0]
  const actor = anchor.side === 1 ? anchor : nearest(list, 1, anchor)
  if (!actor) return
  const target = anchor.side === 2 ? anchor : nearest(list, 2, actor)
  if (!target) return
  return { actor: actor.id, kind: actor.kind, target: target.id }
}

export function takeOver(at: Take) {
  if (!Number.isInteger(at.frame) || at.frame < 0 || at.frame >= exercises[at.scene].ticks * subframes) return
  const game = resumeExercise(at.scene, at.frame)
  const lead = game.all.get(at.actor),
    opponent = game.all.get(at.target)
  if (
    !lead ||
    lead.side !== 1 ||
    !opponent ||
    opponent.side !== 2 ||
    !game.units.includes(lead) ||
    !game.units.includes(opponent)
  )
    return
  const allies: number[] = [],
    rivals: number[] = []
  for (const e of game.units) {
    const ally = e.side === 1
    ;(ally ? allies : rivals).push(e.id)
    // Future stage directions are over. A waiting actor can now respond
    // freely. Existing pending contacts and active orders stay intact.
    if (e.stance === 'peace') e.stance = 'free'
    if (!e.orders.length && !e.aim && e !== lead) {
      const b = nearest(game.units, ally ? 2 : 1, e)
      if (b) e.orders.push({ act: 'fight', target: b.id, to: pos(b) })
    }
  }
  const drill: Drill = { mode: exercises[at.scene].ground, lead: lead.id, opponent: opponent.id, allies, rivals }
  return { game, drill, lead, opponent }
}

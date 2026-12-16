import { archer, type Unit } from '../game/catalog'
import { clamp, mix } from '../game/land'
import { subframes, describeCue, type Cue, type Rehearsal } from '../game/rehearsal'
import { riding, type Entity } from '../game/world'
import type { Lens } from './camera'

type Recording = Rehearsal['frames'][number]
type Mark = { x: number; z: number; fill: number; foe: number; angle: number; paired: boolean; active: boolean }
export type Framing = {
  x: number
  z: number
  yaw: number
  pitch: number
  height: number
  width: number
  lift?: number
  foe?: number
}
export type Spotlight = { id: number; side: number; kind: Unit; path: Framing[]; exit: number; cues: Cue[] }

function pending(s: Recording, id: number) {
  return s.exchanges.find((f) => f.actor === id && !f.flight && !f.heal)?.target
}
// Recommendations use only the fixed, staged recording. Rank complete
// movements, with a preference for the mixed foot and mounted encounters.
export function recommend(t: Rehearsal, frame: number) {
  const s = t.frames[Math.floor(frame / subframes)]
  if (!s) return 0
  if (s.units.length <= 2 && s.units.some((e) => e.id === t.lead)) return t.lead
  const scores = new Map<number, number>()
  for (const e of s.units) scores.set(e.id, e.id === t.lead ? 0.26 : 0)
  for (let i = 0; i < t.frames.length; i++) {
    const sheet = t.frames[i]
    for (const f of sheet.exchanges) {
      const id = f.actor
      if (!scores.has(id) || f.flight || f.heal) continue
      const a = sheet.units.find((e) => e.id === id),
        b = sheet.units.find((e) => e.id === f.target)
      if (!a || !b || archer(a.kind)) continue
      const near = 1 / (1 + Math.abs(i * subframes - frame) * 0.008)
      const score = (riding(a) === riding(b) ? 1 : 2.7) * near * (a.side === 1 ? 1.5 : 1)
      scores.set(id, scores.get(id)! + score)
    }
  }
  let highest = -1,
    winner = 0
  for (const [id, score] of scores)
    if (score > highest) {
      highest = score
      winner = id
    }
  return winner
}

function mark(s: Recording, a: Entity, tick: number, old = 0): Mark {
  const order = a.orders[0]
  const manual = s.manual?.id === a.id ? s.manual.lock : 0
  const at = s.effects.find(
    (f) =>
      f.start === tick &&
      f.type === 'blow' &&
      !f.arrow &&
      f.side === a.side &&
      f.x === a.previous.x &&
      f.z === a.previous.z,
  )
  const hit = at && s.units.find((u) => u.side !== a.side && u.previous.x === at.to.x && u.previous.z === at.to.z)
  const opponent =
    pending(s, a.id) || hit?.id || manual || a.aim || (order?.act === 'fight' ? order.target : 0) || old
  const b = s.units.find((e) => e.id === opponent && e.side !== a.side)
  let x = a.previous.x,
    z = a.previous.z,
    foe = 0,
    angle = a.angle,
    fill = riding(a) ? 1 : 0
  if (b && !archer(a.kind)) {
    const dx = b.previous.x - x,
      dz = b.previous.z - z
    const d = Math.hypot(dx, dz)
    if (d < 2.72 && d > 0.15) {
      const factor = 0.46 * clamp((2.72 - d) / 0.86, 0, 1)
      x += dx * factor
      z += dz * factor
      if (riding(b)) fill = 1
      angle = Math.atan2(dx, dz)
      foe = b.id
    }
  }
  return { x, z, foe, fill, angle, paired: !!foe, active: true }
}

// Keep a fixed side of the line throughout the shot. A change of opponent
// must not spin the entire army around the viewer. Averages of the doubled
// angle preserve the line even when the recorded unit turns around.
function heading(marks: Mark[]) {
  let x = 0,
    z = 0
  for (const m of marks) {
    if (!m.active) continue
    const w = m.paired ? 1 : 0.19
    x += Math.sin(m.angle * 2) * w
    z += Math.cos(m.angle * 2) * w
  }
  const base = 0.5 * Math.atan2(x, z) + Math.PI / 2
  return Math.atan2(Math.sin(2 * base), Math.cos(2 * base)) * 0.5 + 0.174
}
export function followActor(t: Rehearsal, id: number): Spotlight | undefined {
  const who = t.frames[0].units.find((e) => e.id === id)
  if (!who) return
  const marks: Mark[] = [],
    cues: Cue[] = []
  const note = (cue: Cue) => {
    const prev = cues.at(-1)
    if (prev && cue.frame === prev.frame) {
      if (prev.priority < cue.priority) Object.assign(prev, cue)
    } else cues.push(cue)
  }
  let exit = t.last + 1
  let last: Entity = who
  for (const shot of t.frames) {
    const a = shot.units.find((e) => e.id === id)
    const tick = marks.length + 1,
      frame = (tick - 1) * subframes
    if (frame <= exit) {
      const p = a?.previous ?? last
      if (t.mode === 'side' && id === t.lead && frame === 4 * subframes) note({ label: '疾步', priority: 6, frame })
      for (const f of shot.effects) {
        if (f.start !== tick) continue
        const from = f.side === who.side && f.x === p.x && f.z === p.z
        const to = f.type === 'blow' && f.side !== who.side && f.to.x === p.x && f.to.z === p.z
        if (!from && !to) continue
        const cue = describeCue(f)
        if (cue) note({ ...cue, frame })
      }
    }
    if (!a) {
      exit = Math.min(exit, marks.length * subframes)
      marks.push({ ...marks.at(-1)!, x: last.x, z: last.z, foe: 0, active: false })
    } else {
      marks.push(mark(shot, a, tick, marks.at(-1)?.foe))
      last = a
    }
  }
  marks.push({ ...marks.at(-1)! })
  const yaw = heading(marks)
  // Symmetric filtering is possible in an isolated recording. Rebuilding
  // the same frame after a reverse seek gives exactly the same lens.
  const smooth = marks.map((_, i) => {
    let x = 0,
      z = 0,
      fill = 0
    for (let j = -3; j <= 3; j++) {
      const p = marks[clamp(i + j, 0, marks.length - 1)]
      const w = (4 - Math.abs(j)) / 16
      x += p.x * w
      z += p.z * w
      fill += p.fill * w
    }
    return { x, z, fill }
  })
  const path: Framing[] = []
  for (let f = 0; f <= t.last; f++) {
    // A cubic B-spline keeps velocity and acceleration continuous at
    // the 10 Hz sample boundaries, including the end of a gallop.
    const i = Math.floor(f / subframes),
      t = (f % subframes) / subframes
    const weights = [(1 - t) ** 3, 4 - 6 * t * t + 3 * t ** 3, 1 + 3 * t + 3 * t * t - 3 * t ** 3, t ** 3]
    let x = 0,
      z = 0,
      fill = 0
    for (let j = 0; j < 4; j++) {
      const k = weights[j] / 6,
        p = smooth[clamp(i + j - 1, 0, smooth.length - 1)]
      x += p.x * k
      z += p.z * k
      fill += p.fill * k
    }
    path.push({
      x,
      z,
      foe: marks[i].foe,
      yaw,
      pitch: 0.353 + 0.093 * fill,
      height: 2.73 + 0.63 * fill,
      width: 3.25 + 0.58 * fill,
      lift: 0.52 + 0.193 * fill,
    })
  }
  return { id, kind: who.kind as Unit, side: who.side, path, exit, cues }
}

// Pick from the interpolated positions. On small screens give
// the finger a minimum radius, but prefer the closest body under the tap.
export function pickActor(
  t: Rehearsal,
  l: Lens,
  frame: number,
  x: number,
  y: number,
  skip?: (id: number) => boolean,
) {
  if (frame < 0 || frame > t.last) return 0
  const alpha = (frame % subframes) / subframes,
    s = t.frames[Math.floor(frame / subframes)]
  let best = 1,
    id = 0
  for (const e of s.units) {
    if (skip?.(e.id)) continue
    const p = { x: mix(e.previous.x, e.x, alpha), z: mix(e.previous.z, e.z, alpha) }
    const horse = riding(e),
      v = l.project(p, horse ? 0.82 : 0.51)
    if (v.d < -1 || v.d > 1) continue
    const pixels = l.pixels(v.d)
    const width = Math.max(14, (horse ? 0.57 : 0.363) * pixels)
    const height = Math.max(15, (horse ? 0.78 : 0.51) * pixels)
    const score = ((v.x - x) / width) ** 2 + ((v.y - y) / height) ** 2
    if (score < best) {
      best = score
      id = e.id
    }
  }
  return id
}

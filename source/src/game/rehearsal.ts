import { bonusNames } from './maneuver'
import { Game } from './game'
import { spec, type Unit } from './catalog'
import type { Ground } from './drill'
import { clamp, pos } from './land'
import type { Manual } from './ride'
import { type Entity, type Side, type Fx, type ExchangeEvent } from './world'
import { TICK } from './time'

/** Short, isolated demonstrations of ordinary units. Orders, choreography
 * and a few starting HP values are staged. Everything on the time ruler
 * comes from actual simulated events. The player's world is never advanced. */
export const exercises = {
  foot: { name: '步战', title: '横移守势', note: '横移中举盾，守正后回击', ticks: 34, ground: 'foot' },
  side: { name: '疾步', title: '疾步回身', note: '侧闪、转身与继续交战', ticks: 33, ground: 'foot' },
  saddle: { name: '轻骑', title: '轻骑遭遇', note: '迎面交错，落马后空鞍离场', ticks: 42, ground: 'saddle' },
  bow: { name: '弓弩', title: '弓弩对阵', note: '观察离手、飞行与收势', ticks: 36, ground: 'volley' },
  volley: { name: '合射', title: '弓骑合射', note: '两军各六人，步骑协同', ticks: 42, ground: 'volley' },
  field: { name: '会战', title: '百人会战', note: '五列相接，前军与后阵配合', ticks: 64, ground: 'field' },
  clash: { name: '腾跃', title: '回身腾跃', note: '长戟卫转身收势，步卒腾跃还击', ticks: 37, ground: 'foot' },
  brace: { name: '盾进', title: '持盾疾进', note: '前冲、交锋与向后跌落', ticks: 29, ground: 'foot' },
  flank: {
    name: '夹击',
    title: '两侧夹击',
    note: '两翼先后接战，观察中间步卒的重心变化',
    ticks: 35,
    ground: 'foot',
  },
} as const satisfies Record<string, { name: string; title: string; note: string; ticks: number; ground: Ground }>
export type Exercise = keyof typeof exercises
export const exerciseKeys = Object.keys(exercises) as Exercise[]
export const isExercise = (s: unknown): s is Exercise => typeof s === 'string' && Object.hasOwn(exercises, s)
export const fps = 60
export const subframes = fps / TICK
export type Cue = { frame: number; label: string; priority: number }
type RecordFrame = { units: Entity[]; effects: Fx[]; exchanges: ExchangeEvent[]; manual?: Manual }
export function describeCue(f: Fx) {
  if (f.fallen) return { label: f.fallen.horse ? '落马' : '退阵', priority: 5 }
  if (f.type === 'blow' && f.bonus) return { label: bonusNames[f.bonus], priority: 4 }
  if (f.type === 'blow')
    return f.parry ? { label: '守正', priority: 6 } : { label: f.arrow ? '命中' : '交锋', priority: 2 }
  if (f.type === 'flight') return { label: '离手', priority: 3 }
}
const lanes = [-0.19, -1.43, 1.18, -1.62, -0.22, 1.49]
const gap = [1.62, 1.34, 1.38, 2.58, 2.56, 2.68]
const mixed: Unit[] = ['rider', 'guard', 'pike', 'ranger', 'archer', 'horsebow']

function setScene(mode: Exercise) {
  const w = new Game({ mode: 'free', difficulty: 'learn', seed: 214, reveal: true })
  const reset = w.snapshot()
  reset.people = reset.people.filter((e) => spec[e.kind].size)
  w.restore(reset)
  const group: Record<Side, Entity[]> = { 1: [], 2: [] }
  const field = mode === 'field'
  const x = field ? 97 : 59,
    z = field ? 74 : 51
  function add(side: Side, kind: Unit, depth: number, lane: number, hp?: number) {
    const e = w.spawn(side, kind, { x: x + (side === 1 ? -depth : depth), z: z + lane })
    e.angle = side === 1 ? Math.PI / 2 : -Math.PI / 2
    if (hp) e.hp = hp
    group[side].push(e)
    return e
  }
  for (const side of [1, 2] as const) {
    const team = side === 1
    if (mode === 'foot' || mode === 'side') {
      add(side, team === (mode === 'foot') ? 'guard' : 'pike', 0.796, team ? -0.14 : 0.14)
    } else if (mode === 'flank') {
      if (team) {
        add(side, 'guard', 1.46, 0.14)
        add(side, 'pike', -1.051, -0.106).angle = -Math.PI / 2
      } else add(side, 'guard', 0, 0).angle = 0
    } else if (mode === 'brace') {
      add(side, 'guard', 1.516, team ? -0.047 : 0.047, team ? undefined : 8)
    } else if (mode === 'clash') {
      add(side, team ? 'pike' : 'guard', 0.506, 0)
    } else if (mode === 'saddle') {
      for (const lane of [0, -1, 1])
        add(
          side,
          Math.abs(lane) === 1 ? 'scout' : 'rider',
          2.63 + Math.abs(lane) * 0.87,
          lane === 0 ? 1.23 : lane > 0 ? -0.42 : -2.02,
          !team && !lane ? 10 : undefined,
        )
    } else if (mode === 'bow') {
      add(side, team ? 'ranger' : 'archer', 1.765, team ? 0.13 : -0.13)
    } else if (mode === 'volley') {
      // Offset the red front so that the nearest two exchanges show a
      // horse and a foot soldier at different eye levels.
      mixed.forEach((kind, i) => add(side, !team && i < 3 ? mixed[2 - i] : kind, gap[i], lanes[i]))
    } else {
      for (let r = 0; r < 5; r++)
        for (let j = 0; j < 10; j++) {
          const kind = j === 0 || j === 9 ? 'rider' : r >= 3 ? 'archer' : r === 1 ? 'pike' : 'guard'
          add(side, kind, 3.04 + r * 1.06 + 0.075 * ((j + r) % 3), j - 4.5)
        }
    }
  }
  const a = group[1][0],
    b = group[2][0]
  const manual = mode === 'foot' || mode === 'side' || mode === 'brace'
  if (manual) {
    w.control(1, { id: a.id, x: 0, z: 0, yaw: a.angle, pace: 0, running: false, attack: false, lock: b.id })
    if (mode === 'foot') a.rhythm = { protect: 12, guardReady: 54, perfect: 6 }
  }
  for (const side of [1, 2] as const) {
    const enemies = group[side === 1 ? 2 : 1]
    for (const [i, e] of group[side].entries()) {
      if (e === a && manual) continue
      if (((mode === 'clash' || mode === 'brace') && e === b) || (mode === 'flank' && e !== a)) {
        e.stance = 'peace'
        continue
      }
      const target = enemies[mode === 'volley' ? i % 3 : i]
      e.orders.push(
        field ? { act: 'march', to: pos(target) } : { act: 'fight', to: pos(target), target: target.id },
      )
    }
  }
  w.reindex()
  w.recount()
  w.reveal()
  return { w, a, b, x, z, wing: group[1][1] }
}
function control(w: Game, a: Entity, b: Entity, left: boolean) {
  const m = w.manual!
  const step = w.tick
  const theta = Math.atan2(b.x - a.x, b.z - a.z)
  const turn = left
    ? step < 7
      ? 1.19
      : step < 13
        ? 0.29
        : step < 21
          ? -1.47
          : 0.26
    : step < 4
      ? 0.32
      : step < 8
        ? 1.48
        : step < 15
          ? 0.07
          : step < 19
            ? 2.98
            : 0.09
  let pace = left ? (step < 7 ? 0.84 : step < 12 ? 0.46 : step < 21 ? 0.85 : 0.34) : 0.99
  if (step >= 23) pace = 0
  if (!left && step === 4) {
    a.rhythm = {
      evade: step + 4,
      moveReady: step + 34,
      burst: { gallop: false, yaw: theta + 1.51, until: step + 4, distance: 0 },
    }
  }
  m.x = Math.sin(theta + turn) * pace
  m.z = Math.cos(theta + turn) * pace
  m.yaw = theta
  m.attack = step >= (left ? 8 : 10)
}
// The preview and a new live encounter run the exact same prelude. No
// post-seek render state is ever used as a playable simulation snapshot.
function perform(mode: Exercise, scene: ReturnType<typeof setScene>, i: number, cues?: Cue[]) {
  const { w, a, b, wing } = scene
  if (w.manual && mode === 'brace') {
    const yaw = Math.atan2(b.x - a.x, b.z - a.z)
    if (i === 3) {
      a.rhythm = { evade: i + 4, moveReady: i + 34, burst: { gallop: false, yaw, until: i + 4, distance: 0 } }
      cues?.push({ frame: i * subframes, label: '疾步', priority: 6 })
    }
    w.manual.attack = i >= 7 && b.hp > 0
  } else if (w.manual) control(w, a, b, mode === 'foot')
  if (mode === 'flank') {
    // The two arrivals are separated by ordinary commands. Leave the
    // timing, contact point, reactions and damage to the simulation.
    if (i === 8) {
      wing.stance = 'free'
      wing.orders.push({ act: 'fight', to: pos(b), target: b.id })
    }
    if (i === 15) {
      b.stance = 'free'
      b.orders.push({ act: 'fight', to: pos(a), target: a.id })
    }
  }
  if (mode === 'clash' && i === 9) {
    b.stance = 'free'
    b.orders.push({ act: 'fight', to: pos(a), target: a.id })
  }
  w.tickOnce()
}

export function resumeExercise(mode: Exercise, frame: number) {
  const scene = setScene(mode)
  const n = Math.floor(clamp(frame, 0, exercises[mode].ticks * subframes - 1) / subframes)
  for (let i = 0; i <= n; i++) perform(mode, scene, i)
  const w = scene.w
  w.control(1)
  w.options.sparring = true
  return w
}

export class Rehearsal {
  readonly board: Game
  readonly x: number
  readonly z: number
  readonly lead: number
  readonly opponent: number
  readonly frames: RecordFrame[] = []
  readonly cues: Cue[] = []
  private actors = new Map<number, Entity>()
  private active = -1
  constructor(readonly mode: Exercise) {
    const scene = setScene(mode)
    const { w, a, b, x, z } = scene
    this.board = w
    this.lead = a.id
    this.opponent = b.id
    this.x = x
    this.z = z
    for (const e of w.units) this.actors.set(e.id, e)
    const info = exercises[mode]
    for (let i = 0; i < info.ticks; i++) {
      perform(mode, scene, i, this.cues)
      const { units, effects, exchanges, manual } = w
      // Same object identities are reused when displaying consecutive ticks,
      // so interpolation, gait changes and visible retirements carry over.
      this.frames.push(structuredClone({ units, effects, exchanges, manual }))
      if (mode === 'side' && i === 4) this.cues.push({ frame: 4 * subframes, label: '疾步', priority: 6 })
      for (const f of effects) {
        if (f.start !== w.tick) continue
        const cue = describeCue(f)
        if (!cue) continue
        const last = this.cues.at(-1)
        const next = { frame: i * subframes, ...cue }
        if (last && next.frame - last.frame < subframes * 2) {
          if (last.priority < cue.priority) Object.assign(last, next)
        } else this.cues.push(next)
      }
    }
    this.setFrame(0)
  }
  get last() {
    return this.frames.length * subframes - 1
  }
  setFrame(n: number) {
    const frame = clamp(Math.round(n), 0, this.last)
    const i = Math.floor(frame / subframes)
    if (this.active !== i) {
      const w = this.board,
        values = this.frames[i]
      for (const e of w.units) w.all.delete(e.id)
      w.units = values.units.map((v) => {
        const e = this.actors.get(v.id)!
        Object.assign(e, v)
        if (!v.rhythm) delete e.rhythm
        w.all.set(e.id, e)
        return e
      })
      w.people = w.structures.concat(w.units)
      w.tick = i + 1
      w.manual = values.manual
      w.effects = values.effects
      w.exchanges = values.exchanges
      w.reindex()
      this.active = i
    }
    return (frame % subframes) / subframes
  }
}

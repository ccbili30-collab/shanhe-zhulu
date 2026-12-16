/** A small data-only scenario language for edited copies. No executable text,
 * event callbacks, wall clocks or timers outside the simulation are stored. */
import {
  isBoat,
  isHero,
  isStructure,
  label,
  resources,
  spec,
  techs,
  troops,
  type Kind,
  type Res,
  type Tech,
  type Unit,
} from './catalog'
import { cell, dist2, index, inside, N, pos, type Point } from './land'
import { calendar, resetSeason, seasons, skies, type Season, type Sky } from './seasons'
import { issue } from './orders'
import { TICK } from './time'
import { soldier, type Entity, type World, type Side } from './world'

export const tests = {
  clock: '经过时间',
  stock: '府库存量',
  population: '人口',
  count: '兵种或建筑',
  area: '进入区域',
  town: '控制县邑',
  age: '城邑阶段',
  seals: '汉印入藏',
  commerce: '商贸收入',
  study: '掌握技艺',
  season: '时节',
} as const
export const events = {
  news: '发布军情',
  grant: '拨入物资',
  take: '扣减物资',
  army: '派出援军',
  move: '调动现有军队',
  climate: '改变天时',
  victory: '判定胜负',
} as const
export type Test = keyof typeof tests
export type Effect = keyof typeof events
export const groups = { army: '军队', all: '所有人员', general: '任一将领' } as const
export type Target = keyof typeof groups | Kind
export type Gate =
  | { type: 'clock'; n: number }
  | { type: 'population' | 'seals' | 'commerce' | 'age'; side: Side; n: number; less: boolean }
  | { type: 'stock'; side: Side; n: number; less: boolean; res: Res }
  | { type: 'count'; side: Side; n: number; less: boolean; kind: Target }
  | { type: 'area'; side: Side; n: number; less: boolean; kind: Target; p: Point; r: number }
  | { type: 'town'; side: Side; town: number }
  | { type: 'study'; side: Side; book: Tech }
  | { type: 'season'; season: Season }
export type Outcome =
  | { type: 'news'; p: Point }
  | { type: 'grant' | 'take'; side: Side; res: Res; n: number }
  | { type: 'army'; side: Side; unit: Unit; n: number; p: Point; to?: Point }
  | { type: 'move'; side: Side; kind: Target; p: Point; r: number; to: Point }
  | { type: 'climate'; season: Season; sky: Sky | 'auto'; fixed: boolean }
  | { type: 'victory'; side: Side }
export type Rule = {
  name: string
  when: Gate
  also?: Gate
  either: boolean
  chain: boolean
  hold: number
  outcome: Outcome
  times: number
  gap: number
  hidden: boolean
}
export type Script = { title: string; intro: string; rules: Rule[] }
export type Stamp = { tick: number; rule: number; actual: number; p: Point }
export type Running = { fired: number; last?: number; since?: number }
export type Playbook = Script & { origin: number; progress: Running[]; log: Stamp[] }
export const ruleLimit = 24
export const escortUnits = troops.filter((k) => !isHero(k))
export const sideLabel = (s: Side) => (s === 1 ? '青旗' : '赤旗')
export const targetName = (k: Target) =>
  Object.hasOwn(groups, k) ? groups[k as keyof typeof groups] : spec[k as Kind].name
export const xy = (p: Point) => Math.round(p.x) + '，' + Math.round(p.z)
export const matches = (e: Entity, k: Target) =>
  k === 'army' ? soldier(e) : k === 'all' ? !isStructure(e.kind) : k === 'general' ? isHero(e.kind) : e.kind === k

export function beginScript(s: Script, tick: number): Playbook {
  return {
    title: s.title,
    intro: s.intro,
    rules: structuredClone(s.rules),
    origin: tick,
    progress: s.rules.map(() => ({ fired: 0 })),
    log: [],
  }
}
export function rule(name: string, when: Gate, outcome: Outcome, part: Partial<Rule> = {}): Rule {
  return { name, when, outcome, hold: 0, hidden: false, chain: false, either: false, times: 1, gap: 60, ...part }
}
export function activation(b: Playbook, i: number) {
  if (i === 0 || !b.rules[i].chain) return b.origin
  const q = b.progress[i - 1]
  return q.fired === b.rules[i - 1].times ? q.last : undefined
}
export function amount(w: World, c: Gate, start: number) {
  if (c.type === 'clock') return Math.max(0, Math.floor((w.tick - start) / TICK))
  if (c.type === 'season') return Number(calendar(w).phase === c.season)
  const t = w.teams[c.side]
  switch (c.type) {
    case 'stock':
      return t.stock[c.res]
    case 'population':
      return w.counts[c.side]
    case 'commerce':
      return t.commerce ?? 0
    case 'age':
      return t.age
    case 'seals':
      return t.relics
    case 'town':
      return Number(w.towns[c.town]?.side === c.side)
    case 'study':
      return Number(w.tech(c.side, c.book))
    case 'count':
    case 'area': {
      let n = 0
      for (const a of w.people) {
        if (a.hp <= 0 || a.side !== c.side || a.build < 1 || !matches(a, c.kind)) continue
        if (c.type === 'area' && (a.host || dist2(a, c.p) > c.r * c.r)) continue
        n++
      }
      return n
    }
  }
}
export const reached = (c: Gate, n: number) => ('n' in c ? ('less' in c && c.less ? n <= c.n : n >= c.n) : n > 0)
export function checkTrigger(w: World, r: Rule, start: number) {
  const first = reached(r.when, amount(w, r.when, start))
  if (!r.also || (r.either && first) || (!r.either && !first)) return first
  return reached(r.also, amount(w, r.also, start))
}
export function subject(w: World, c: Gate) {
  if (c.type === 'area') return pos(c.p)
  if (c.type === 'town') return pos(w.towns[c.town])
  return pos(w.capital('side' in c ? c.side : 1))
}
export function location(w: World, r: Rule) {
  const a = r.outcome
  if ('p' in a) return pos(a.p)
  if (r.when.type === 'area' || r.when.type === 'town') return subject(w, r.when)
  if (r.also?.type === 'area' || r.also?.type === 'town') return subject(w, r.also)
  return pos(w.capital('side' in a ? a.side : 1))
}
type Army = Extract<Outcome, { type: 'army' }>
/** Reserve legal cells near the pin in order of distance. A scripted gift
 * does not spend resources or consume free housing first. A blocked pin can
 * deliver fewer than the requested number, recorded in the scenario log. */
export function arrivals(w: World, a: Army) {
  const boat = isBoat(a.unit),
    layer = boat ? 3 : a.side,
    limit = Math.min(a.n, 20000 - w.units.length)
  if (limit <= 0) return []
  const pool: number[] = []
  for (let z = Math.max(1, Math.ceil(a.p.z - 12)); z <= Math.min(N - 2, a.p.z + 12); z++) {
    for (let x = Math.max(1, Math.ceil(a.p.x - 12)); x <= Math.min(N - 2, a.p.x + 12); x++) {
      const k = index(x, z)
      if (dist2({ x, z }, a.p) > 144 || w.buckets[k].length || !w.nav.pass(k, layer) || w.nav.occupied[k]) continue
      if (boat && w.geo.bridge[k]) continue
      pool.push(k)
    }
  }
  pool.sort((j, k) => dist2(cell(j), a.p) - dist2(cell(k), a.p) || j - k)
  return pool.slice(0, limit).map(cell)
}
function apply(w: World, r: Rule) {
  const a = r.outcome
  switch (a.type) {
    case 'news':
      return 1
    case 'grant':
      w.gain(a.side, a.res, a.n)
      return a.n
    case 'take': {
      const stock = w.teams[a.side].stock,
        n = Math.min(Math.floor(stock[a.res]), a.n)
      stock[a.res] -= n
      return n
    }
    case 'army': {
      const points = arrivals(w, a)
      const volunteers = points.map((p) => w.spawn(a.side, a.unit, p))
      if (volunteers.length) {
        w.recount()
        w.reindex()
        w.reveal()
        if (a.to) issue(w, volunteers, a.to, undefined, 'march')
      }
      return points.length
    }
    case 'move': {
      const candidates = w.units.filter(
        (e) =>
          !e.host &&
          e.hp > 0 &&
          e.side === a.side &&
          matches(e, a.kind) &&
          dist2(a.p, e) <= a.r * a.r &&
          !w.controlled(e.id),
      )
      if (!candidates.length) return 0
      return issue(w, candidates, a.to, undefined, 'march')
    }
    case 'climate':
      resetSeason(w, a.season)
      w.options.fixed = a.fixed
      if (a.sky === 'auto') delete w.options.weather
      else w.options.weather = a.sky
      return 1
    case 'victory':
      w.result = { side: a.side, tick: w.tick, reason: '剧本 · ' + r.name }
      return 1
  }
}
export function resolveRules(w: World) {
  const b = w.playbook
  if (!b || w.result || w.tick <= b.origin || (w.tick - b.origin) % TICK) return
  // Evaluate in the displayed order, once per simulated second. Later events
  // may observe earlier deliveries, so an action chain is unambiguous.
  let reindexed = false
  for (const [i, r] of b.rules.entries()) {
    const state = b.progress[i],
      start = activation(b, i)
    if (start === undefined || state.fired >= r.times) continue
    if (!checkTrigger(w, r, start)) {
      delete state.since
      continue
    }
    if (state.since === undefined) state.since = w.tick
    if (w.tick - state.since < r.hold * TICK || (state.last !== undefined && w.tick - state.last < r.gap * TICK))
      continue
    if (!reindexed && r.outcome.type === 'army') {
      w.reindex()
      reindexed = true
    }
    const actual = apply(w, r),
      p = location(w, r)
    state.last = w.tick
    state.fired++
    delete state.since
    b.log.push({ tick: w.tick, rule: i, actual, p })
    const a = r.outcome
    const note =
      a.type === 'army' || a.type === 'move'
        ? ' · ' + actual + ' 人'
        : a.type === 'grant' || a.type === 'take'
          ? ' · ' + label[a.res] + (a.type === 'grant' ? ' +' : ' −') + actual
          : ''
    w.note('〔剧本〕' + r.name + note, p, 'side' in a && a.side === 2 ? 'danger' : 'done')
    if (w.result) break
  }
}

// Match the exact keys of the tagged data. An unused field from another
// variant cannot redirect a marker or produce a different condition at runtime.
const only = (v: object, list: string) =>
  typeof v === 'object' &&
  v !== null &&
  !Array.isArray(v) &&
  Object.keys(v).every((k) => list.split(' ').includes(k))
const gateKeys: Record<Test, string> = {
  clock: 'n',
  stock: 'side n less res',
  population: 'side n less',
  seals: 'side n less',
  commerce: 'side n less',
  age: 'side n less',
  count: 'side n less kind',
  area: 'side n less kind p r',
  town: 'side town',
  study: 'side book',
  season: 'season',
}
const eventKeys: Record<Effect, string> = {
  news: 'p',
  grant: 'side res n',
  take: 'side res n',
  army: 'side unit n p to',
  move: 'side kind r p to',
  climate: 'season sky fixed',
  victory: 'side',
}
const member = (set: object, x: string) => typeof x === 'string' && Object.hasOwn(set, x)
const between = (v: number, max: number, low = 0) => Number.isInteger(v) && v >= low && v <= max
const place = (p: Point) => !!p && only(p, 'x z') && Number.isFinite(p.x) && Number.isFinite(p.z) && inside(p.x, p.z)
const text = (v: string, n: number, required = false) =>
  typeof v === 'string' &&
  v.length <= n &&
  (!required || v.trim().length > 0) &&
  !/[<>"'&\u0000-\u001f\u007f]/.test(v)
const team = (s: Side) => s === 1 || s === 2
const target = (k: Target) => member(groups, k) || member(spec, k)
function validTest(g: Gate, towns: number) {
  if (!g || !member(tests, g.type) || !only(g, 'type ' + gateKeys[g.type])) return false
  if (g.type === 'clock') return between(g.n, 86400)
  if (g.type === 'season') return member(seasons, g.season)
  if (!team(g.side)) return false
  if (g.type === 'town') return between(g.town, towns - 1)
  if (g.type === 'study') return member(techs, g.book)
  if (typeof g.less !== 'boolean' || !between(g.n, g.type === 'age' ? 3 : 10000000)) return false
  if (g.type === 'stock') return resources.includes(g.res)
  if (g.type === 'area') return place(g.p) && between(g.r, 100, 1) && target(g.kind)
  if (g.type === 'count') return target(g.kind)
  return true
}
function validAction(a: Outcome) {
  if (!a || !member(events, a.type) || !only(a, 'type ' + eventKeys[a.type])) return false
  if (a.type === 'climate')
    return member(seasons, a.season) && (a.sky === 'auto' || member(skies, a.sky)) && typeof a.fixed === 'boolean'
  if (a.type === 'news') return place(a.p)
  if (!team(a.side)) return false
  if (a.type === 'victory') return true
  if (a.type === 'grant' || a.type === 'take') return resources.includes(a.res) && between(a.n, 100000, 1)
  if (a.type === 'army')
    return (
      troops.includes(a.unit) &&
      !isHero(a.unit) &&
      between(a.n, 150, 1) &&
      place(a.p) &&
      (a.to === undefined || place(a.to))
    )
  if (a.type === 'move')
    return (
      target(a.kind) &&
      (member(groups, a.kind) || !isStructure(a.kind as Kind)) &&
      place(a.p) &&
      place(a.to) &&
      between(a.r, 100, 1)
    )
  return false
}
export function validScript(s: Script, towns: number) {
  return (
    !!s &&
    text(s.title, 30, true) &&
    text(s.intro, 180) &&
    Array.isArray(s.rules) &&
    between(s.rules.length, ruleLimit, 1) &&
    s.rules.every(
      (r, i) =>
        !!r &&
        only(r, 'name when also either chain hold outcome times gap hidden') &&
        text(r.name, 48, true) &&
        validTest(r.when, towns) &&
        (r.also === undefined || validTest(r.also, towns)) &&
        validAction(r.outcome) &&
        typeof r.either === 'boolean' &&
        typeof r.chain === 'boolean' &&
        (i > 0 || !r.chain) &&
        typeof r.hidden === 'boolean' &&
        between(r.hold, 3600) &&
        between(r.times, r.outcome.type === 'victory' ? 1 : 20, 1) &&
        between(r.gap, 3600, 1),
    )
  )
}
export function validPlaybook(b: Playbook, tick: number, towns: number) {
  if (
    !validScript(b, towns) ||
    !only(b, 'title intro rules origin progress log') ||
    !between(b.origin, tick) ||
    !Array.isArray(b.log) ||
    !Array.isArray(b.progress) ||
    b.progress.length !== b.rules.length ||
    b.log.length > ruleLimit * 20
  )
    return false
  const counts = b.rules.map(() => 0),
    last: number[] = []
  let prev = b.origin
  for (const e of b.log) {
    if (
      !e ||
      !only(e, 'tick rule actual p') ||
      !between(e.tick, tick, b.origin + TICK) ||
      (e.tick - b.origin) % TICK ||
      e.tick < prev ||
      !between(e.rule, b.rules.length - 1) ||
      !place(e.p) ||
      !between(e.actual, 100000)
    )
      return false
    const n = e.rule,
      r = b.rules[n]
    if ((counts[n] && e.tick - last[n] < r.gap * TICK) || (r.chain && counts[n - 1] !== b.rules[n - 1].times))
      return false
    if (++counts[n] > r.times) return false
    last[n] = prev = e.tick
  }
  return b.progress.every(
    (a, i) =>
      !!a &&
      only(a, 'fired last since') &&
      a.fired === counts[i] &&
      a.last === last[i] &&
      (a.since === undefined ||
        (a.fired < b.rules[i].times &&
          between(a.since, tick, (a.last ?? b.origin) + TICK) &&
          (a.since - b.origin) % TICK === 0)),
  )
}

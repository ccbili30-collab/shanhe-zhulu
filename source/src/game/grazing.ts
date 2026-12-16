/** An optional herding economy. Flocks occupy open ground, move over the
 * same bridges as people and never grant sight. No timer runs off-world. */
import { isHero, spec } from './catalog'
import { boxDistance, cell, clamp, dist2, hash, index, inside, N, pos, spiral, type Point } from './land'
import { direction, sin, cos } from './numeric'
import { approach } from './movement'
import { make, nextOrder, setOrder } from './orders'
import { calendar } from './seasons'
import { TICK } from './time'
import type { Entity, Order, Side, World } from './world'

export const policies = { grow: '繁育', milk: '取乳', fair: '毛市' } as const
export type Policy = keyof typeof policies
export type HerdOrder = { op: 'herd'; i: number; leader: number; append: boolean } | { op: 'pasture'; mode: Policy }
export const cycle = 12 * TICK
export const capacity = 9
export const maxFlocks = 8
export type Flock = Point & {
  home: Point
  target: Point
  previous: Point
  angle: number
  walk: number
  head: number
  side: Side | 0
  leader: number
  barn: number
  wait: number
  rounds: number
  mature: number
}
type Mark = Point & { tick: number }
type Records = {
  mode: Policy
  food: number
  gold: number
  births: number
  delivered: number
  marks: Array<Mark | null>
}
export type Pasture = { flocks: Flock[]; farms: Record<Side, Records> }
const farm = (): Records => ({ mode: 'grow', food: 0, gold: 0, births: 0, delivered: 0, marks: [] })
export const suitable = (a: Entity) =>
  a.hp > 0 && !a.host && !a.relic && (a.kind === 'worker' || a.kind === 'scout' || isHero(a.kind))
export const shelter = (e: Entity) => e.hp > 0 && e.build === 1 && (e.kind === 'hall' || e.kind === 'stable')
export const isKnown = (w: World, f: Flock, s: Side = 1) => f.side === s || w.visible(f, s)
export const forSale = (w: World, s: Side = 1) =>
  w.structures.some((a) => a.side === s && a.kind === 'market' && a.build === 1 && a.hp > 0)
export const shepherd = (w: World, id: number) => w.pasture?.flocks.find((f) => f.leader === id && id > 0)
export const nearbyFlock = (w: World, p: Point, side: Side = 1, limit = 2.75) => {
  let result = -1,
    best = limit * limit
  const list = w.pasture?.flocks ?? []
  for (let i = 0; i < list.length; i++) {
    const f = list[i],
      d = dist2(p, f)
    if (d <= best && !f.side && isKnown(w, f, side) && w.nav.line(p, f, side)) {
      result = i
      best = d
    }
  }
  return result
}
export function observe(w: World) {
  const p = w.pasture
  if (!p) return
  for (const s of [1, 2] as const) {
    const seen = p.farms[s].marks
    for (const [i, f] of p.flocks.entries()) {
      const m = seen[i]
      if (isKnown(w, f, s)) seen[i] = { ...pos(f), tick: w.tick }
      else if (!m || w.visible(m, s)) seen[i] = null
    }
  }
}
export function grazing(w: World, enable = true) {
  if (!enable) {
    for (const a of w.units)
      if (a.orders.some((o) => o.act === 'tend')) {
        while (a.orders[0]?.act === 'tend') nextOrder(a)
        a.orders = a.orders.filter((o) => o.act !== 'tend')
      }
    delete w.pasture
    delete w.options.grazing
    return
  }
  if (w.pasture || w.options.table) return
  const flocks: Flock[] = []
  const links = ([1, 2] as const).map((s) => {
    const net = w.nav.network(s),
      u = w.units.find((a) => a.side === s && a.kind === 'worker' && a.hp > 0 && !a.host)
    return { net, key: u ? net[index(u.x, u.z)] : 0 }
  })
  const place = (p: Point, access?: Side, known = false) => {
    const net = access ? w.nav.network(access) : undefined
    const unit = access && w.units.find((a) => a.side === access && a.kind === 'worker' && a.hp > 0 && !a.host)
    const block = net && unit ? net[index(unit.x, unit.z)] : 0
    const ok = (i: number) => {
      const a = cell(i)
      if (
        !inside(a.x, a.z, 2) ||
        w.nav.occupied[i] ||
        w.buckets[i].length ||
        w.villages[i] ||
        w.geo.bank(a.x, a.z) < 0.86
      )
        return false
      if (!w.nav.pass(i, 1) || !w.nav.pass(i, 2) || (block && net?.[i] !== block)) return false
      if (!access && links.some(({ net, key }) => key && net[i] !== key)) return false
      if ((access && known && !w.visible(a, access)) || flocks.some((f) => dist2(f, a) < 43)) return false
      return !w.structures.some((t) => boxDistance(t, a, spec[t.kind].size) < 1.67)
    }
    const k = spiral(p, known ? 9 : 13, ok)
    if (k < 0) return false
    const q = cell(k)
    flocks.push({
      ...q,
      home: pos(q),
      previous: pos(q),
      target: pos(q),
      head: flocks.length < 2 ? 4 : 3 + Math.floor(hash(k, w.options.seed) * 3),
      angle: hash(k, 39) * 6.28,
      walk: 0,
      side: 0,
      leader: 0,
      barn: 0,
      wait: 0,
      rounds: 0,
      mature: 0,
    })
    return true
  }
  for (const offset of [0, 1])
    for (const s of w.cityOrder) {
      const base = w.capital(s)
      const dx = base.x < N / 2 ? 1 : -1,
        dz = base.z < N / 2 ? 1 : -1
      const a = { x: base.x + (offset ? 12 : -7) * dx, z: base.z + (offset ? 15 : -7) * dz }
      if (!place(a, s, !offset) && !offset) place(a, s)
    }
  for (const t of w.towns) place({ x: t.x + (t.x < 80 ? 6 : -6), z: t.z + (t.z < 80 ? 4 : -4) })
  if (!flocks.length) {
    delete w.options.grazing
    return
  }
  w.options.grazing = true
  w.pasture = { flocks, farms: { 1: farm(), 2: farm() } }
  observe(w)
}

function destination(w: World, f: Flock, s: Side) {
  let best = Infinity,
    home: Entity | undefined
  for (const a of w.structures) {
    if (a.side !== s || !shelter(a)) continue
    const d = dist2(f, a)
    const score = d * (a.kind === 'stable' ? 0.77 : 1)
    if (score < best && w.nav.canApproach(f, a, s, spec[a.kind].size, 0.65)) {
      home = a
      best = score
    }
  }
  return home
}
function release(w: World, f: Flock, text: string) {
  if (f.side) w.tell(f.side, text, f, 'danger')
  const e = w.all.get(f.leader)
  if (e?.orders[0]?.act === 'tend' && w.pasture?.flocks[e.orders[0].other!] === f) nextOrder(e)
  f.side = 0
  f.leader = f.barn = f.wait = f.rounds = f.mature = 0
  f.home = pos(f)
  f.target = pos(f)
}
function claim(w: World, f: Flock, a: Entity) {
  if (f.side || !suitable(a) || dist2(a, f) > 2.75 ** 2 || shepherd(w, a.id)) return false
  if (!w.nav.line(a, f, a.side)) return false
  f.leader = a.id
  f.side = a.side
  f.wait = 0
  w.tell(a.side, '羊群跟随' + spec[a.kind].name + ' · 靠近府衙或马厩归栏', f, 'done')
  return true
}
/** Steering suppresses unit orders, so leave a regular return order parked
 * behind the controls. Going back to the overview or loading a mid-ride save
 * resumes the route without teleporting the leader or the animals. */
export function resumeFlock(w: World, a: Entity) {
  if (!w.pasture) return
  const i = w.pasture.flocks.findIndex((f) => f.leader === a.id)
  if (i < 0) return
  const dest = destination(w, w.pasture.flocks[i], a.side) ?? a
  setOrder(a, { ...make('tend', dest), other: i })
}
export function assign(w: World, s: Side, c: HerdOrder) {
  const p = w.pasture
  const fail = (notice: string) => ({ n: 0, notice })
  if (!p || w.options.table) return fail('本局未启用放牧')
  if (c.op === 'pasture') {
    if (!Object.hasOwn(policies, c.mode)) return fail('没有这项牧政')
    if (c.mode === 'fair' && !forSale(w, s)) return fail('需先建成市集')
    p.farms[s].mode = c.mode
    return { n: 1, notice: '牧政 · ' + policies[c.mode] }
  }
  const f = p.flocks[c.i],
    a = w.all.get(c.leader)
  if (!f || !isKnown(w, f, s)) return fail('需要先探明羊群位置')
  if (!a || a.side !== s || !suitable(a)) return fail('请选择在场的百姓、斥候或将领')
  if (f.side) return fail('该群已被收拢')
  if (w.controlled(a.id)) {
    if (shepherd(w, a.id)) return fail('请先把上一群带回城')
    if (!claim(w, f, a)) return fail('请绕开障碍，靠近羊群再收拢')
    resumeFlock(w, a)
    return { n: 1, notice: '羊群已跟随 · 带回府衙或马厩' }
  }
  if (!w.nav.canApproach(a, cell(index(f.x, f.z)), s, 0, 0.2)) return fail('与羊群之间没有陆路')
  if (!destination(w, f, s)) return fail('羊群需有可达的府衙或马厩')
  if (c.append && a.orders.length >= 64) return fail('指令已满')
  const order = make('tend', f)
  order.other = c.i
  setOrder(a, order, c.append)
  return { n: 1, notice: spec[a.kind].name + ' · ' + (c.append ? '已追加' : '前去') + '领羊归栏' }
}
/** Normal, interruptible unit order. The sheep follow the leader. A mounted
 * player steers in person and can never be moved by this order. */
export function tend(w: World, a: Entity, o: Order) {
  const f = w.pasture?.flocks[o.other!]
  if (!f || !suitable(a)) return nextOrder(a)
  if (!isKnown(w, f, a.side)) {
    if (approach(w, a, o.to, 0, 1.32) !== 0) nextOrder(a)
    return
  }
  if (f.side && f.leader !== a.id) return nextOrder(a)
  if (!f.side) {
    o.to = pos(f)
    const r = approach(w, a, f, 0, dist2(a, f) < 3.6 && !w.nav.line(a, f, a.side) ? 0.2 : 1.32)
    if (r < 0) {
      nextOrder(a)
      return
    }
    if (r === 1 && !claim(w, f, a)) nextOrder(a)
    return
  }
  const home = destination(w, f, a.side)
  if (!home) {
    release(w, f, '归栏道路中断 · 羊群重新散牧')
    return
  }
  o.to = pos(home)
  if (dist2(a, f) > 2.69 ** 2) return
  if (approach(w, a, home, spec[home.kind].size, 0.65, false, 2.04) < 0) release(w, f, '牧人未能到达圈舍')
}
const work = (a: Entity, i: number) => a.orders[0]?.act === 'tend' && a.orders[0].other === i
// Only the four orthogonal edges have a door. A second, connected entrance
// around the corner is not proof that this side is physically accessible.
function byDoor(w: World, q: Point, b: Entity) {
  const n = spec[b.kind].size,
    ext = (n + 1) / 2
  for (let step = 1; step <= n; step++) {
    const lateral = step - ext
    for (const d of [-ext, ext]) {
      for (const door of [
        { x: b.x + d, z: b.z + lateral },
        { x: b.x + lateral, z: b.z + d },
      ]) {
        if (dist2(q, door) <= 3.25 ** 2 && w.nav.clear(door.x, door.z, b.side) && w.nav.line(q, door, b.side))
          return true
      }
    }
  }
  return false
}
function pen(w: World, f: Flock, b: Entity) {
  const n = spec[b.kind].size
  const r = Math.ceil(n * 0.5 + 3.3)
  let best = Infinity,
    home = pos(f)
  const others = w.pasture!.flocks.filter((q) => q !== f && q.barn === b.id)
  for (let z = Math.max(1, Math.floor(b.z) - r); z <= Math.min(N - 2, b.z + r); z++)
    for (let x = Math.max(1, Math.floor(b.x) - r); x <= Math.min(N - 2, b.x + r); x++) {
      const p = { x, z },
        k = index(x, z),
        d = boxDistance(p, b, n)
      if (d < 1 || d > 3.2 || w.nav.occupied[k] || w.villages[k] || !w.nav.pass(k, b.side) || w.geo.bridge[k])
        continue
      if (!w.nav.line(f, p, b.side) || !byDoor(w, p, b)) continue
      const score = dist2(p, f) + others.reduce((a, t) => a + Math.max(0, 10 - dist2(p, t.home)) * 23, 0)
      if (score < best) {
        home = p
        best = score
      }
    }
  return home
}
function settle(w: World, f: Flock, i: number, b: Entity) {
  const a = w.all.get(f.leader)
  if (a && work(a, i)) nextOrder(a)
  f.leader = 0
  f.barn = b.id
  f.wait = f.rounds = 0
  f.home = pen(w, f, b)
  f.target = pos(f.home)
  w.pasture!.farms[b.side].delivered++
  w.tell(b.side, f.head + ' 头羊归栏 · ' + spec[b.kind].name, f, 'done')
}

export function harvestRound(w: World, f: Flock, b: Entity) {
  const s = b.side,
    t = w.pasture!.farms[s],
    stable = b.kind === 'stable'
  const winter = calendar(w).phase === 'winter'
  const mode = t.mode === 'fair' && !forSale(w, s) ? 'milk' : t.mode
  const rate = stable ? 3 : 5
  if (mode === 'grow' && f.head < capacity && !winter) {
    f.mature++
    if (f.mature >= rate) {
      t.births++
      f.mature = 0
      f.head++
      w.tell(s, '新生羊羔 · 全群 ' + f.head + ' 头', f, 'done')
    }
  } else {
    const n = Math.max(1, Math.floor((mode === 'fair' ? 1 : 2) * f.head * (stable ? 1.25 : 1) * (winter ? 0.5 : 1)))
    if (mode === 'fair') t.gold += n + w.shipment(s, 'gold', n)
    else {
      t.food += n
      w.gain(s, 'food', n)
    }
  }
}
function travel(w: World, f: Flock, dest: Point, s: Side, speed: number, reach = 0.3) {
  if (dist2(f, dest) < reach * reach) return true
  const goal = w.nav.next(f, dest, s, 0, reach)
  if (!goal) return false
  const dx = goal.x - f.x,
    dz = goal.z - f.z,
    d = Math.sqrt(dx * dx + dz * dz)
  if (d < 0.00001) return false
  const t = Math.min(1, speed / TICK / d),
    x = f.x + dx * t,
    z = f.z + dz * t
  if (!w.nav.canStep(f, x, z, s)) return false
  f.angle = direction(dx, dz)
  f.x = x
  f.z = z
  f.walk += t * d
  return true
}
function forage(w: World, f: Flock, i: number) {
  const s = f.side || 1
  if ((w.tick + i * 13) % 69 === 0) {
    const d = f.barn ? 0.584 : 1.346
    const a = hash(w.tick, i + 871) * 6.283
    const x = clamp(f.home.x + sin(a) * d, 1, N - 2),
      z = clamp(f.home.z + cos(a) * d, 1, N - 2)
    if (w.nav.line(f, { x, z }, s) && w.nav.pass(index(x, z), s) && (f.side || w.nav.line(f, { x, z }, 2)))
      f.target = { x, z }
  }
  if (!travel(w, f, f.target, s, 0.42, 0.14)) f.target = pos(f)
}
function returnHome(w: World, f: Flock, i: number) {
  const e = w.all.get(f.leader)
  if (!e || !suitable(e) || e.side !== f.side || (!w.controlled(e.id) && !work(e, i))) {
    release(w, f, '牧人离队 · 羊群留在原地')
    return
  }
  const home = destination(w, f, e.side)
  if (!home) {
    release(w, f, '附近没有可达的圈舍')
    return
  }
  // A gate or wall between the follower and the host must not count as delivery.
  if (boxDistance(f, home, spec[home.kind].size) <= 2.61 && dist2(f, e) < 12.25 && byDoor(w, f, home)) {
    settle(w, f, i, home)
    return
  }
  const distance = dist2(f, e)
  if (distance > 16 * 16) {
    release(w, f, '牧人走得太远 · 羊群停步')
    return
  }
  const speed = distance > 16 ? 3.33 : 2.42
  if (travel(w, f, e, e.side, speed, distance > 1 ? 0.43 : 0.26)) f.wait = 0
  else if (++f.wait >= 9 * TICK) release(w, f, '羊群与牧人之间的道路中断')
}
function manage(w: World, p: Pasture, s: Side) {
  const t = w.teams[s]
  if (!(w.options.pilot || (s === 2 && w.options.difficulty !== 'learn') || (s === 1 && t.auto))) return
  if (s !== 1 || w.options.pilot) {
    const farm = p.farms[s]
    farm.mode = t.stock.food < 235 ? 'milk' : t.stock.gold < 175 && forSale(w, s) ? 'fair' : 'grow'
  }
  for (const [i, f] of p.flocks.entries()) {
    if (f.side || !w.visible(f, s) || w.units.some((a) => a.side === s && work(a, i))) continue
    const group = w.units.filter(
      (a) =>
        a.side === s &&
        !w.controlled(a.id) &&
        suitable(a) &&
        dist2(a, f) < 38 * 38 &&
        ((a.kind === 'worker' &&
          (!a.orders.length || (a.orders.length === 1 && a.orders[0].act === 'work' && !a.load))) ||
          (a.kind === 'scout' && !a.orders.length && (s !== 1 || w.options.pilot))),
    )
    const cost = (a: Entity) => dist2(a, f) + (a.orders.length ? 260 : 0) + (a.kind === 'worker' ? 28 : 0)
    group.sort((a, b) => cost(a) - cost(b) || a.id - b.id)
    for (const a of group) if (assign(w, s, { op: 'herd', i, leader: a.id, append: false }).n) return
  }
}
export function pastureStep(w: World) {
  const p = w.pasture
  if (!p) return
  for (const [i, f] of p.flocks.entries()) {
    f.previous.x = f.x
    f.previous.z = f.z
    if (!w.nav.clear(f.x, f.z, f.side || 1)) {
      const k = w.nav.nearest(f, f.side || 1, 5)
      if (k < 0) {
        if (f.side) release(w, f, '原牧地被占用')
        continue
      }
      Object.assign(f, cell(k))
      f.previous = pos(f)
      f.home = pos(f)
      f.target = pos(f)
    }
    if (f.leader) {
      returnHome(w, f, i)
      continue
    }
    if (f.barn) {
      const b = w.all.get(f.barn)
      if (!b || !shelter(b) || b.side !== f.side || boxDistance(f, b, spec[b.kind].size) > 4.9) {
        release(w, f, '圈舍已失 · 羊群重新散牧')
        continue
      }
      if (++f.rounds === cycle) {
        f.rounds = 0
        harvestRound(w, f, b)
      }
    }
    forage(w, f, i)
  }
  if (w.tick % 4 === 0) observe(w)
  if (w.tick % (8 * TICK) === 0) {
    manage(w, p, 1)
    manage(w, p, 2)
  }
}

const integer = (v: number, hi: number, lo = 0) => Number.isSafeInteger(v) && v <= hi && v >= lo
const point = (p: Point) => p && Number.isFinite(p.x) && Number.isFinite(p.z) && inside(p.x, p.z)
const only = (value: object, fields: string) =>
  !!value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  Object.keys(value).every((k) => fields.split(' ').includes(k))
export function validPasture(p: Pasture, tick: number, next: number) {
  if (
    !only(p, 'farms flocks') ||
    !only(p.farms, '1 2') ||
    !Array.isArray(p.flocks) ||
    !integer(p.flocks.length, maxFlocks, 1)
  )
    return false
  for (const s of [1, 2] as const) {
    const t = p.farms[s]
    if (
      !only(t, 'mode food gold births delivered marks') ||
      typeof t.mode !== 'string' ||
      !Object.hasOwn(policies, t.mode)
    )
      return false
    if (![t.food, t.gold, t.births, t.delivered].every((n) => integer(n, 1e10))) return false
    if (
      !Array.isArray(t.marks) ||
      t.marks.length !== p.flocks.length ||
      !t.marks.every((m) => m === null || (only(m, 'x z tick') && point(m) && integer(m.tick, tick)))
    )
      return false
  }
  const claimed = new Set<number>()
  for (const f of p.flocks) {
    if (!only(f, 'x z previous home target angle walk head side leader barn wait rounds mature') || !point(f))
      return false
    if (![f.previous, f.home, f.target].every((q) => only(q, 'x z') && point(q))) return false
    if (!Number.isFinite(f.angle) || Math.abs(f.angle) > 7 || !Number.isFinite(f.walk) || f.walk < 0 || f.walk > 1e9)
      return false
    if (
      !integer(f.head, capacity, 1) ||
      !integer(f.side, 2) ||
      !integer(f.leader, next - 1) ||
      !integer(f.barn, next - 1)
    )
      return false
    if (!integer(f.wait, 9 * TICK) || !integer(f.rounds, cycle - 1) || !integer(f.mature, 4)) return false
    if (!!f.side !== (!!f.leader || !!f.barn) || (f.leader && f.barn) || claimed.has(f.leader)) return false
    if (f.leader) claimed.add(f.leader)
  }
  return true
}

/** Public, bilateral negotiations. Only the offered amount is put aside.
 * Stock on either side never appears in the letter or the public register.
 * All deadlines use the simulation clock. */
import { resources, label, type Res } from './catalog'
import { TICK } from './time'
import type { World, Options, Side, Order } from './world'

export const charge = [0, 50, 100, 150, 200, 250, 300, 350, 400] as const
export const spans = [0, 90, 180] as const
export type Terms = { give: Res; amount: number; want: Res; request: number; peace: number }
export type Proposal = { op: 'treat'; action: 'offer'; terms: Terms; replace?: number }
export type Diplomacy =
  | Proposal
  | { op: 'treat'; action: 'accept' | 'decline' | 'withdraw'; id: number }
  | { op: 'treat'; action: 'union' }
export type Packet = Terms & { id: number; from: Side; sent: number }
export const acts = {
  accepted: '成约',
  declined: '谢绝',
  cancelled: '撤回',
  expired: '逾期',
  empty: '缺货',
  revised: '还价',
}
type Status = keyof typeof acts
type Receipt = Packet & { status: Status; closed: number }
export type Embassy = {
  next: number
  standing: number
  until: number
  post: number
  letter?: Packet
  ledger: Receipt[]
  cooldown: Record<Side, number>
  deliveries: Record<Side, number>
  tolls: Record<Side, number>
  agreed: number
}
const sides = [1, 2] as const
const other = (s: Side): Side => (s === 1 ? 2 : 1)
export const mailTime = 6 * TICK
export const validity = 60 * TICK
const maxHistory = 10
export const concordGoal = 70
export const ownGoal = 2
export const loadGoal = 4
export function eligible(o: Options) {
  return !o.north && o.chapter === undefined && ['rule', 'free', 'wealth'].includes(o.mode)
}
export function inCouncil(w: World) {
  return eligible(w.options) && !w.playbook
}
export function canUnite(o: Options) {
  return !!o.concord && o.mode === 'rule' && eligible(o) && !o.table
}
export const newEmbassy = (tick = 0): Embassy => ({
  next: 1,
  standing: 0,
  until: 0,
  post: tick + 72 * TICK,
  ledger: [],
  cooldown: { 1: 0, 2: 0 },
  deliveries: { 1: 0, 2: 0 },
  tolls: { 1: 0, 2: 0 },
  agreed: 0,
})
const kTime = (a: Packet) => a.sent + mailTime
export const arrived = (w: World, a: Packet) => w.tick >= kTime(a)
export const due = (a: Packet) => kTime(a) + validity
export const waiting = (w: World, s: Side = 1) => Math.max(0, (w.embassy?.cooldown[s] ?? 0) - w.tick)
export const timeLeft = (w: World) => Math.max(0, (w.embassy?.until ?? 0) - w.tick)
export const autonomous = (w: World, s: Side) => w.options.table !== 'duel' && (s === 2 || !!w.options.pilot)
export const marketOf = (w: World, s: Side) =>
  w.structures.find((e) => e.side === s && e.kind === 'market' && e.hp > 0 && e.build === 1)
export const deliveries = (p: Embassy) => p.deliveries[1] + p.deliveries[2]
export function requirements(w: World) {
  const p = w.embassy
  if (!canUnite(w.options) || !p) return '本局无会盟目标'
  if (!w.armistice) return '先缔结停战书'
  if (!sides.every((s) => w.towns.some((a) => a.side === s))) return '双方均需有归附的县邑'
  if (!w.towns.some((t) => t.side === 1 && t.civic.improvements)) return '在一座归附县邑扩建街市'
  if (p.deliveries[1] < ownGoal) return '派本方商队完成两趟跨境交货'
  if (deliveries(p) < loadGoal) return '双方合计需有四趟跨境交货'
  if (p.standing < concordGoal) return '信义未达 ' + concordGoal
  return ''
}
const plain = (p: unknown, keys: string) =>
  p !== null &&
  typeof p === 'object' &&
  !Array.isArray(p) &&
  Object.keys(p).every((k) => keys.split(' ').includes(k))
const int = (n: number, hi = 1e9, lo = 0) => Number.isSafeInteger(n) && n >= lo && n <= hi
const idOK = (id: number) => int(id, 1e9, 1)
const sideOK = (n: Side) => n === 1 || n === 2
const contents = (a: Terms) =>
  resources.includes(a.give) &&
  resources.includes(a.want) &&
  charge.some((n) => n === a.amount) &&
  charge.some((n) => n === a.request) &&
  spans.some((n) => n === a.peace) &&
  !!(a.amount || a.request || a.peace) &&
  !(a.amount && a.request && a.give === a.want)
const termsKeys = 'give amount want request peace'
export function validWrite(c: Diplomacy) {
  if (!c || c.op !== 'treat') return false
  switch (c.action) {
    case 'offer':
      return (
        plain(c, 'op action terms replace') &&
        plain(c.terms, termsKeys) &&
        contents(c.terms) &&
        (c.replace === undefined || idOK(c.replace))
      )
    case 'union':
      return plain(c, 'op action')
    case 'accept':
    case 'withdraw':
    case 'decline':
      return plain(c, 'op action id') && idOK(c.id)
    default:
      return false
  }
}
export function validEmbassy(p: Embassy, tick: number) {
  const numbers = (t: Record<Side, number>, hi: number) => plain(t, '1 2') && sides.every((s) => int(t[s], hi))
  if (
    !plain(p, 'next standing until post letter ledger cooldown deliveries tolls agreed') ||
    !idOK(p.next) ||
    !int(p.standing, 100) ||
    !int(p.until, tick + 210 * TICK) ||
    !int(p.post, tick + 240 * TICK) ||
    !int(p.agreed, p.next - 1) ||
    !numbers(p.cooldown, tick + 45 * TICK) ||
    !numbers(p.deliveries, 1e9) ||
    !numbers(p.tolls, 1e11) ||
    !Array.isArray(p.ledger) ||
    p.ledger.length > maxHistory
  )
    return false
  const valid = (a: Packet, keys: string) =>
    plain(a, termsKeys + ' id from sent' + keys) && int(a.sent, tick) && idOK(a.id) && sideOK(a.from) && contents(a)
  let id = p.next,
    time = tick
  const a = p.letter
  if (a !== undefined) {
    if (!valid(a, '') || a.id !== --id || due(a) <= tick) return false
    time = a.sent
  }
  for (const e of p.ledger) {
    if (
      !valid(e, ' status closed') ||
      e.id !== --id ||
      !int(e.closed, time, e.sent) ||
      typeof e.status !== 'string' ||
      !Object.hasOwn(acts, e.status)
    )
      return false
    time = e.sent
  }
  return id === 1 || p.ledger.length === maxHistory
}
export function summary(t: Terms, rev = false) {
  const put = (k: Res, n: number, verb: string) => (n ? verb + n + ' ' + label[k] : '')
  return [
    put(t.give, t.amount, rev ? '收 ' : '付 '),
    put(t.want, t.request, rev ? '付 ' : '收 '),
    t.peace ? '停战 ' + t.peace + ' 秒' : '',
  ]
    .filter(Boolean)
    .join(' · ')
}
function inform(w: World, text: string, good = false) {
  for (const s of sides) w.tell(s, text, w.capital(s), good ? 'done' : 'info')
}
const keep = (o: Order) => o.act !== 'fight' && o.act !== 'convert'
function cease(w: World, p: Embassy, n: number) {
  p.until = Math.max(p.until, w.tick) + n * TICK
  // A peace cancels targeted attacks, even in queues or behind a shelter
  // order. Movement and work continue. It never erases a healer's orders.
  for (const u of w.units) {
    if (u.aim && w.all.get(u.aim)?.side !== u.side) {
      u.aim = 0
      u.origin = undefined
    }
    const order = u.orders[0]
    if (order && !keep(order)) {
      u.until = 0
      u.stuck = 0
      u.origin = undefined
    }
    if (order) u.orders = u.orders.filter(keep)
    if (u.alarm) u.alarm.orders = u.alarm.orders.filter(keep)
    delete u.shaken
  }
  for (const s of sides) {
    const m = w.controller(s)
    if (m?.lock && w.all.get(m.lock)?.side !== w.all.get(m.id)?.side) m.lock = 0
  }
  for (const t of w.towns) t.civic.debated = false
}
function close(w: World, p: Embassy, status: Status) {
  const a = p.letter!,
    s = a.from,
    r = other(s)
  if (status === 'accepted') {
    // Simultaneous swap. Neither payment is newly produced income.
    w.teams[r].stock[a.give] += a.amount
    w.teams[r].stock[a.want] -= a.request
    w.teams[s].stock[a.want] += a.request
    p.agreed++
    p.standing = Math.min(
      100,
      p.standing + (a.peace ? 14 : 0) + (a.amount && a.request ? 8 : a.amount ? Math.min(18, a.amount / 10) : 0),
    )
    if (a.peace) cease(w, p, a.peace)
  } else w.teams[s].stock[a.give] += a.amount
  p.ledger.unshift({ ...a, closed: w.tick, status })
  p.ledger.length = Math.min(maxHistory, p.ledger.length)
  delete p.letter
  p.post = w.tick + (status === 'accepted' ? 105 : 71) * TICK
  if (status === 'accepted')
    inform(w, a.peace ? '两军休战 · ' + Math.round(timeLeft(w) / TICK) + ' 秒' : '礼物与物资已交割', true)
  else inform(w, '国书' + acts[status] + (a.amount ? ' · 封存物资已退回' : ''))
}
export function objection(w: World, c: Proposal, s: Side = 1) {
  const p = w.embassy,
    a = p?.letter,
    t = c.terms
  if (!validWrite(c)) return '请列明礼物、交换物资或停战期限'
  if (c.replace !== undefined && (!a || c.replace !== a.id || s === a.from || !arrived(w, a))) return '来书已变化'
  if (a && c.replace === undefined) return '请先处理待议国书'
  if (waiting(w, s) > 0 && c.replace === undefined)
    return '下一封国书还需 ' + Math.ceil(waiting(w, s) / TICK) + ' 秒'
  if (t.peace && timeLeft(w) > 30 * TICK) return '停战剩余 30 秒内才能续约'
  if (w.teams[s].stock[t.give] < t.amount) return label[t.give] + '不足，无法封存'
  return ''
}
export function negotiate(w: World, c: Diplomacy, s: Side) {
  const fail = (notice: string) => ({ n: 0, notice })
  const done = (notice: string) => ({ n: 1, notice })
  if (!inCouncil(w) || !validWrite(c) || w.result) return fail('此局不能递交国书')
  if (c.action === 'union') {
    const reason = requirements(w)
    if (reason || s !== 1) return fail(reason || '请由主公发起会盟')
    w.result = { side: 1, tick: w.tick, reason: '与' + w.capital(2).name + '会盟 · 两地通好' }
    inform(w, '两地会盟 · 通商安民', true)
    return done('会盟达成')
  }
  if (c.action === 'offer') {
    const why = objection(w, c, s)
    if (why) return fail(why)
    const p = (w.embassy ??= newEmbassy(w.tick))
    if (c.replace !== undefined) close(w, p, 'revised')
    const t = c.terms
    w.teams[s].stock[t.give] -= t.amount
    p.letter = { ...t, sent: w.tick, from: s, id: p.next++ }
    p.cooldown[s] = w.tick + 21 * TICK
    w.tell(s, '使书已发往' + w.capital(other(s)).name, w.capital(s))
    return done('国书驰递 · 六秒后送达')
  }
  const p = w.embassy,
    a = p?.letter
  if (!a || !p || c.id !== a.id || w.tick >= due(a)) return fail('国书已过期或被替换')
  if (c.action === 'withdraw') {
    if (s !== a.from) return fail('只能撤回己方的国书')
    close(w, p, 'cancelled')
    return done('已撤回国书')
  }
  if (s === a.from || !arrived(w, a)) return fail('国书尚未送达本方')
  if (c.action === 'decline') {
    close(w, p, 'declined')
    return done('已谢绝')
  }
  if (w.teams[s].stock[a.want] < a.request)
    return fail('交割还缺' + Math.ceil(a.request - w.teams[s].stock[a.want]) + ' ' + label[a.want])
  close(w, p, 'accepted')
  return done('盟约已生效')
}

const value = { food: 10, wood: 11, stone: 13, gold: 15 }
export const settlementValue = (r: Res, q: number) => (q * value[r]) / 10
/** Terms under which a governor would deal. The assessment uses only
 * public standings and its own stores. It never peeks at the other treasury. */
export function review(w: World, s: Side, t: Terms) {
  const store = w.teams[s].stock,
    p = w.embassy
  const left = store[t.want] - t.request
  if (left < 0) return 'empty'
  const valueIn = settlementValue(t.give, t.amount)
  const valueOut = settlementValue(t.want, t.request)
  const low = t.request && left < (t.want === 'food' || t.want === 'wood' ? 175 : 105)
  const bias = w.options.difficulty === 'bold' ? 1.2 : w.options.difficulty === 'learn' ? 0.75 : 1
  const price = (t.peace === 90 ? 86 : t.peace ? 158 : 0) * bias
  const goodWill = (p?.standing ?? 0) / 100
  const margin = price * (1 - goodWill * 0.48) + valueOut * ((low ? 1.42 : 1) - goodWill * 0.1)
  return valueIn >= margin ? 'accepted' : 'declined'
}
/** A governor exchanges a surplus for a less plentiful resource or offers
 * a guaranteed period of peace. The receiver is always free to decline. */
function propose(w: World, s: Side, p: Embassy) {
  const stock = w.teams[s].stock
  const rank = [...resources].sort((a, b) => settlementValue(b, stock[b]) - settlementValue(a, stock[a]))
  const give = rank[0],
    want = rank[rank.length - 1]
  const available = stock[give]
  const truce = timeLeft(w) <= 30 * TICK
  const peace = truce ? 90 : 0
  const amount = available >= 330 ? 200 : available >= 225 ? 100 : available >= 145 ? 50 : 0
  if (!amount || (!peace && amount < 100)) return
  const request = amount === 200 ? (truce ? 50 : 100) : truce ? 0 : 50
  const r = negotiate(w, { op: 'treat', action: 'offer', terms: { give, want, amount, request, peace } }, s)
  if (r.n) p.post = w.tick + 100 * TICK
}
export function courier(w: World) {
  const p = w.embassy
  if (!p) return
  const left = p.until - w.tick
  if (left === 15 * TICK) inform(w, '停战还余 15 秒 · 可续约')
  if (!left && p.until) {
    for (const s of sides) w.tell(s, '停战期满 · 双方恢复交战', w.capital(s), 'danger')
  }
  const a = p.letter
  if (a) {
    const r = other(a.from)
    if (w.tick >= due(a)) close(w, p, 'expired')
    else if (w.tick === kTime(a)) w.tell(r, w.capital(a.from).name + '来书 · 请在一分钟内答复', w.capital(r), 'done')
    else if (w.tick >= kTime(a) + 2 * TICK && autonomous(w, r)) {
      const result = review(w, r, a)
      if (result === 'accepted') negotiate(w, { op: 'treat', action: 'accept', id: a.id }, r)
      else close(w, p, result)
    }
  } else if (w.tick >= p.post) {
    p.post = w.tick + 36 * TICK
    if (autonomous(w, 2) && !waiting(w, 2) && inCouncil(w)) propose(w, 2, p)
  }
  if (w.options.pilot && canUnite(w.options) && !requirements(w)) negotiate(w, { op: 'treat', action: 'union' }, 1)
}
export function mutual(w: World, s: Side, price: number) {
  const p = w.embassy
  if (!p || !w.armistice) return
  const r = other(s)
  const tariff = Math.max(3, Math.floor(price * 0.26))
  w.shipment(r, 'gold', tariff)
  p.tolls[r] += tariff
  p.deliveries[s]++
  p.standing = Math.min(100, p.standing + 10)
  w.tell(r, '互市关税 +' + tariff + ' 金 · 信义 ' + p.standing, w.capital(r), 'done')
  w.tell(s, '跨境交货 · 信义 ' + p.standing, w.capital(s), 'done')
}
export function localEmbassy(p: Embassy, side: Side) {
  if (side === 1) return p
  const flip = (v: Record<Side, number>) => ({ 1: v[2], 2: v[1] })
  return {
    ...p,
    cooldown: flip(p.cooldown),
    deliveries: flip(p.deliveries),
    tolls: flip(p.tolls),
    letter: p.letter ? { ...p.letter, from: other(p.letter.from) } : undefined,
    ledger: p.ledger.map((a) => ({ ...a, from: other(a.from) })),
  }
}
/** Self-contained scenario exports begin outside the bilateral treaty system.
 * Return escrow to the cloned treasury; never charge or edit the parent world. */
export function depart(w: Pick<World, 'options' | 'teams' | 'embassy'>) {
  const a = w.embassy?.letter
  if (a) w.teams[a.from].stock[a.give] += a.amount
  delete w.embassy
  delete w.options.concord
}

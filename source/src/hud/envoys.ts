import { resources, label, spec, type Res } from '../game/catalog'
import {
  arrived,
  autonomous,
  acts,
  canUnite,
  charge,
  concordGoal,
  deliveries,
  due,
  inCouncil,
  loadGoal,
  mailTime,
  marketOf,
  objection,
  ownGoal,
  requirements,
  spans,
  summary,
  timeLeft,
  waiting,
  type Diplomacy,
  type Packet,
  type Proposal,
  type Terms,
} from '../game/envoys'
import { pTime, type World } from '../game/world'
import { TICK } from '../game/time'
import { dist2 } from '../game/land'
import { art, icon, tip, type Icon } from './icons'
import type { Client } from './state'

type Tab = 'paper' | 'road' | 'record'
type Form = { tab: Tab; terms: Terms; counter?: number; note: string; observed?: number }
const cache = new WeakMap<World, Form>()
const writable = (u: Client) => !u.net.watching && !u.film && !u.game.result && !u.workshop?.active
const defaults: Terms[] = [
  { give: 'food', amount: 200, want: 'wood', request: 0, peace: 180 },
  { give: 'wood', amount: 150, want: 'food', request: 100, peace: 0 },
  { give: 'gold', amount: 100, want: 'stone', request: 0, peace: 0 },
]
function form(w: World) {
  let f = cache.get(w)
  if (!f) {
    f = { tab: 'paper', terms: { ...defaults[0] }, note: '' }
    cache.set(w, f)
  }
  if (f.observed !== w.embassy?.letter?.id) {
    if (f.observed !== undefined || w.embassy?.letter) f.note = ''
    f.observed = w.embassy?.letter?.id
    f.counter = undefined
    if (w.embassy?.letter?.from === 2) f.tab = 'paper'
  }
  return f
}
const sec = (ticks: number) => Math.max(0, Math.ceil(ticks / TICK))
const clock = (ticks: number) => pTime(sec(ticks))
const btn = (k: string, i: Icon, name: string, off = false, on = false) =>
  '<button class="line' +
  (on ? ' bright' : '') +
  '" data-cmd="post:' +
  k +
  '" ' +
  (off ? 'disabled' : '') +
  '>' +
  icon(i, 16) +
  name +
  '</button>'
const our = (w: World) => w.towns.findIndex((a) => a.side === 1)
const theirs = (w: World) => w.towns.findIndex((a) => a.side === 2)
const urgent = (w: World) => {
  const a = w.embassy?.letter
  return a?.from === 2 && arrived(w, a) ? a : undefined
}
export function openLetter(u: Client) {
  const w = u.game
  if (!inCouncil(w) || u.workshop?.active) return
  const f = form(w)
  f.note = ''
  f.tab = w.embassy?.letter || !w.armistice ? 'paper' : 'road'
  u.open('envoys')
}
export function incoming(u: Client) {
  const w = u.game,
    p = w.embassy
  if (!p || !inCouncil(w) || u.workshop?.active || w.result) return ''
  const a = p.letter,
    b = urgent(w)
  const urgentNow = !!b || (w.armistice && timeLeft(w) <= 30 * TICK)
  let text = ''
  if (b) text = w.capital(2).name + '来书 · ' + clock(due(b) - w.tick)
  else if (a && a.from === 1)
    text = arrived(w, a)
      ? '静候答复 · ' + clock(due(a) - w.tick)
      : '国书在途 · ' + sec(a.sent + mailTime - w.tick) + ' 秒'
  else if (w.armistice)
    text =
      '停战 ' +
      clock(timeLeft(w)) +
      ' · ' +
      (canUnite(w.options)
        ? requirements(w)
          ? '互市 ' + deliveries(p) + ' / ' + loadGoal
          : '可会盟'
        : '信义 ' + p.standing)
  else if (canUnite(w.options)) text = '国书 · 议约通商'
  else if (p.ledger.length && w.tick - p.ledger[0].closed < 16 * TICK) text = '国书 · ' + acts[p.ledger[0].status]
  if (!text) return ''
  return (
    '<button class="postAlert' +
    (urgentNow ? ' urgent' : '') +
    '" data-cmd="envoys" ' +
    tip('使节与国书', '查看议约、互市和两方往来。', 'Shift + L') +
    '>' +
    icon(b ? 'ScrollText' : 'HeartHandshake', 18) +
    text +
    icon('ChevronRight', 14) +
    '</button>'
  )
}
export function concordStrip(u: Client) {
  const w = u.game
  return (
    '<div class="agenda"><button data-cmd="envoys">' +
    icon('HeartHandshake', 19) +
    '<b>' +
    w.capital(1).name +
    ' · 两地会盟</b>' +
    icon('ChevronRight', 15) +
    '</button><button data-cmd="envoys"><i></i>' +
    (urgent(w) ? '查阅对方来书' : requirements(w) || '两地通好，可签盟书') +
    '</button><button data-cmd="goal" aria-label="本局目标">' +
    icon('CircleHelp', 17) +
    '</button></div>'
  )
}
function banner(w: World) {
  const p = w.embassy,
    n = p?.standing ?? 0,
    peace = w.armistice
  const pair = (s: 1 | 2) =>
    '<div class="embassyHost team' +
    s +
    '">' +
    art(s === 1 || w.options.table === 'duel' ? 'liubei' : w.options.rivals ? 'shen' : 'hall') +
    '<div><small>' +
    (s === 1 ? '本方' : '对方') +
    '</small><b>' +
    w.capital(s).name +
    '</b></div></div>'
  return (
    '<div class="embassyHosts">' +
    pair(1) +
    '<div class="relations' +
    (peace ? ' pact' : '') +
    '"><b>' +
    icon(peace ? 'HeartHandshake' : 'Swords', 16) +
    (peace ? '停战 ' + clock(timeLeft(w)) : '交战中') +
    '</b><div><i style="width:' +
    n +
    '%"></i></div><span>信义 ' +
    n +
    ' / 100</span></div>' +
    pair(2) +
    '</div>'
  )
}
function indexTabs(w: World, page: Tab) {
  const tabs: [Tab, string, Icon][] = [
    ['paper', urgent(w) ? '对方来书' : '国书', 'ScrollText'],
    ['road', canUnite(w.options) ? '互市与会盟' : '跨境互市', 'Route'],
    ['record', '往来簿', 'BookOpen'],
  ]
  return (
    '<nav class="embassyTabs">' +
    tabs.map(([id, name, i]) => btn('tab.' + id, i, name, false, id === page)).join('') +
    '</nav>'
  )
}
const stamp = (word: string) => '<span class="postSeal">' + word + '</span>'
const amount = (key: Res, n: number, title: string) =>
  '<div class="bill"><small>' + title + '</small>' + art(key) + '<b>' + n + ' ' + label[key] + '</b></div>'
function sealed(w: World, a: Packet, modify: boolean) {
  const own = a.from === 1,
    now = arrived(w, a),
    to = w.capital(own ? 2 : 1).name
  const pays = own ? a.amount : a.request,
    gets = own ? a.request : a.amount
  const loss = own ? a.give : a.want,
    profit = own ? a.want : a.give
  const short = Math.max(0, Math.ceil(pays - w.teams[1].stock[loss]))
  const phase = !now
    ? '使书驰递 · ' + sec(a.sent + mailTime - w.tick) + ' 秒送达'
    : own
      ? '等待答复 · ' + clock(due(a) - w.tick)
      : '答复时限 · ' + clock(due(a) - w.tick)
  const description = own
    ? '封存物资在对方应允后交付，撤回、谢绝、逾期均退回。'
    : !now
      ? '使书在途，请稍候。'
      : short
        ? '还缺 ' + short + ' ' + label[loss] + '。可离开面板筹措或另拟条款。'
        : '应允即交割。还价后原书失效，改由对方答复。'
  const offer =
    '<div class="embassyLetter"><small>' +
    phase +
    '</small>' +
    stamp(now ? '国书' : '驰递') +
    '<h3>' +
    w.capital(a.from).name +
    ' 致 ' +
    to +
    '</h3><div class="billRow">' +
    (pays ? amount(loss, pays, own ? '本方封存' : '本方支付') : '') +
    (gets ? amount(profit, gets, '本方收取') : '') +
    '</div><p>' +
    (a.peace ? '议定休兵 ' + a.peace + ' 秒，准许两国商队往来。' : '只议物资，维持现有邦交。') +
    '</p></div>'
  const actions = own
    ? btn('withdraw.' + a.id, 'Undo2', '撤回国书')
    : now
      ? btn('decline.' + a.id, 'X', '谢绝') +
        btn('counter.' + a.id, 'Feather', '还价') +
        btn('accept.' + a.id, 'Check', '应允', short > 0, true)
      : ''
  return (
    offer +
    '<div class="embassySubmit"><span>' +
    description +
    '</span><nav>' +
    (modify ? actions : '') +
    '</nav></div>'
  )
}
function draft(w: World, f: Form): Proposal {
  return {
    op: 'treat',
    action: 'offer',
    terms: { ...f.terms },
    ...(f.counter && f.counter === w.embassy?.letter?.id ? { replace: f.counter } : {}),
  }
}
function amend(w: World, f: Form) {
  const a = f.terms,
    pre = f.counter !== undefined
  const choose = (ours: boolean) => {
    const code = ours ? 'give' : 'want',
      quantity = ours ? 'amount' : 'request',
      key = a[code],
      n = a[quantity]
    const block = (delta: number, ic: Icon, name: string) =>
      '<button aria-label="' +
      (ours ? '支付' : '收取') +
      name +
      '" data-cmd="post:' +
      quantity +
      '.' +
      delta +
      '" ' +
      (!charge.some((v) => v === n + delta) ? 'disabled' : '') +
      '>' +
      icon(ic, 16) +
      '</button>'
    return (
      '<div class="embassyLot"><div><h4>' +
      (ours ? '本方支付' : '本方收取') +
      '</h4><small>' +
      (ours ? '库存 ' + Math.floor(w.teams[1].stock[key]) : '由对方交付') +
      '</small></div><div class="postGoods">' +
      resources
        .map(
          (k) =>
            '<button data-cmd="post:' +
            code +
            '.' +
            k +
            '" aria-pressed="' +
            (k === key) +
            '" ' +
            tip(label[k], ours ? '选择本方交出的物资。' : '向对方索取此物资。') +
            '>' +
            art(k) +
            '<span>' +
            label[k] +
            '</span></button>',
        )
        .join('') +
      '</div><div class="postQty">' +
      block(-50, 'Minus', '减少五十') +
      '<b>' +
      n +
      '</b>' +
      block(50, 'Plus', '增加五十') +
      '</div></div>'
    )
  }
  const presets = ['休兵通商', '易物', '赠礼']
    .map((name, i) => '<button class="edict" data-cmd="post:preset.' + i + '">' + name + '</button>')
    .join('')
  const terms = spans
    .map(
      (n) =>
        '<button data-cmd="post:peace.' +
        n +
        '" aria-pressed="' +
        (a.peace === n) +
        '">' +
        (n ? n + ' 秒' : '不变') +
        '</button>',
    )
    .join('')
  const why = objection(w, draft(w, f))
  const message = why || summary(a)
  return (
    '<div class="embassyDraft"><div class="embassyPresets"><h3>' +
    icon('Feather', 18) +
    (pre ? '重拟条款' : '拟写国书') +
    '</h3>' +
    presets +
    '</div>' +
    choose(true) +
    choose(false) +
    '<div class="armisticeOptions"><h4>停战期限</h4><div>' +
    terms +
    '</div><small>届满前 30 秒可续约</small></div></div><div class="embassySubmit"><span class="' +
    (why ? 'warn' : '') +
    '">' +
    message +
    '</span><nav>' +
    (pre ? btn('back', 'Undo2', '返回来书') : '') +
    btn('send', 'Scroll', pre ? '递交还价' : '封书遣使', !!why, true) +
    '</nav></div><p class="postFine">出使耗时 6 秒，送达后 60 秒内答复。物资先行封存，未成交原数退回。' +
    (autonomous(w, 2) ? '对方会根据库存、开价与信义决定是否同意。' : '') +
    '</p>'
  )
}
function roads(u: Client, edit: boolean) {
  const w = u.game,
    p = w.embassy,
    market = marketOf(w, 1),
    task = canUnite(w.options),
    n = theirs(w),
    m = our(w)
  const city = w.towns[n],
    hometown = w.towns[m]
  const carts = w.units.filter((a) => a.kind === 'trader' && a.side === 1 && !a.host)
  const travelling = carts.filter(
    (c) => c.orders[0]?.act === 'exchange' && w.towns[c.orders[0].other!]?.side === 2,
  ).length
  const available = carts.filter((a) => !a.orders.length)
  const stage = w.towns.some((t) => t.side === 1 && t.civic.improvements > 0)
  const points = p?.standing ?? 0,
    done = p ? deliveries(p) : 0,
    us = p?.deliveries[1] ?? 0
  const goals = [
    ['两地停战', w.armistice],
    ['双方各有属县', m >= 0 && n >= 0],
    ['我方扩建街市', stage],
    ['我方交货 ' + us + ' / ' + ownGoal, us >= ownGoal],
    ['合计交货 ' + done + ' / ' + loadGoal, done >= loadGoal],
    ['信义 ' + points + ' / ' + concordGoal, points >= concordGoal],
  ] as const
  const checklist = task
    ? '<div class="postGoals">' +
      goals
        .map(
          ([name, ok]) =>
            '<span class="' + (ok ? 'met' : '') + '">' + icon(ok ? 'Check' : 'Square', 14) + name + '</span>',
        )
        .join('') +
      '</div>'
    : ''
  const lanes = w.towns.map((t, i) => ({ t, i })).filter((a) => a.t.side === 2)
  const location = lanes
    .map(
      ({ t, i }) =>
        '<div class="postLane"><div><b>' +
        t.name +
        '</b><small>' +
        w.capital(2).name +
        '属县 · ' +
        carts.filter((c) => c.orders[0]?.act === 'exchange' && c.orders[0].other === i).length +
        ' 队运货</small></div>' +
        btn('look.' + i, 'MapPin', '定位') +
        (edit ? btn('carry.' + i, 'Route', '派空闲商队', !market || !w.armistice || !available.length, true) : '') +
        '</div>',
    )
    .join('')
  const info =
    (!w.armistice
      ? '先议定停战。'
      : !city
        ? '对方尚无属县。'
        : !market
          ? '请先建成市集。'
          : !carts.length
            ? '在市集招募商队。'
            : '空闲 ' + available.length + ' 队 · 跨境 ' + travelling + ' 队。') +
    ' 本方累计关税 ' +
    (p?.tolls[1] ?? 0) +
    ' 金。'
  const manage = edit
    ? (market
        ? btn('recruit', 'UserRoundPlus', '招募商队', !w.afford(1, spec.trader.cost))
        : btn('return', 'Landmark', '返回建设')) +
      (task && !stage ? btn('improve', 'House', hometown ? '扩建' + hometown.name : '需归附县邑', !hometown) : '') +
      (task ? btn('union', 'HeartHandshake', '签署盟书', !!requirements(w), true) : '')
    : ''
  return (
    checklist +
    '<div class="postTrade">' +
    (location || '<p>对方须先有归附的县邑。</p>') +
    '</div><div class="embassySubmit"><span>' +
    info +
    '</span><nav>' +
    manage +
    '</nav></div><p class="postFine">停战期间双方仍可采集、行军和营建，不能交战、劝降或用驻军夺县。商队在对方属县交货多得四分之一，对方另收关税，信义增加 10。停战结束即关闭跨境商路。</p>'
  )
}
function records(w: World) {
  const list = w.embassy?.ledger ?? []
  const rows = list
    .map(
      (e) =>
        '<div class="postEntry"><time>' +
        clock(e.closed) +
        '</time><b>' +
        w.capital(e.from).name +
        '</b><span>' +
        summary(e, e.from === 2) +
        '</span><em class="' +
        e.status +
        '">' +
        acts[e.status] +
        '</em></div>',
    )
    .join('')
  return (
    '<h3>最近十封 · 收付从本方计算</h3><section class="postRecords">' +
    (rows || '<p>尚无来往记录。</p>') +
    '</section>'
  )
}
export function postPanel(u: Client) {
  const w = u.game
  if (!inCouncil(w) || u.workshop?.active) return ''
  const f = form(w),
    a = w.embassy?.letter,
    edit = writable(u)
  const page =
    f.tab === 'road'
      ? roads(u, edit)
      : f.tab === 'record'
        ? records(w)
        : a && f.counter !== a.id
          ? sealed(w, a, edit)
          : edit
            ? amend(w, f)
            : '<p>当前没有待议国书。</p>'
  return (
    '<div class="embassy">' +
    banner(w) +
    indexTabs(w, f.tab) +
    page +
    '<p role="status" id="postStatus">' +
    f.note +
    '</p></div>'
  )
}
export function answerLetter(u: Client, x: string, repaint: () => void) {
  if (u.menu !== 'envoys' || !inCouncil(u.game) || u.workshop?.active) return
  const w = u.game,
    f = form(w),
    [cmd, k] = x.split('.'),
    a = w.embassy?.letter
  const note = (s = '') => {
    f.note = s
    repaint()
  }
  const end = (ok: number, s?: string) => {
    if (ok) {
      u.start()
      u.open(w.result ? 'finish' : 'none')
    } else note(s || '暂时无法办理')
  }
  const apply = (c: Diplomacy) => {
    const r = u.dispatch(c)
    end(r.n, r.notice)
  }
  if (cmd === 'tab' && ['paper', 'road', 'record'].includes(k)) {
    f.tab = k as Tab
    return note()
  }
  if (cmd === 'look' && w.towns[+k]) {
    if (u.follow) u.toggleRide()
    if (u.session) u.session.tracking = false
    const t = w.towns[+k]
    u.lens.jump(t)
    u.lens.goal = 18
    u.mark(t, false, true)
    u.open('none')
    return
  }
  if (!writable(u)) return
  if (cmd === 'return') {
    u.open('none')
    return
  }
  if (cmd === 'back') {
    delete f.counter
    return note()
  }
  if (cmd === 'preset' && defaults[+k]) {
    f.terms = { ...defaults[+k] }
    return note()
  }
  if (cmd === 'counter' && a && a.id === +k && urgent(w)) {
    f.terms = { give: a.want, amount: a.request, want: a.give, request: a.amount, peace: a.peace }
    f.counter = a.id
    return note()
  }
  if (cmd === 'send') return apply(draft(w, f))
  if (cmd === 'union') return apply({ op: 'treat', action: 'union' })
  if (cmd === 'decline' || cmd === 'accept' || cmd === 'withdraw') return apply({ op: 'treat', action: cmd, id: +k })
  const t = f.terms
  if ((cmd === 'give' || cmd === 'want') && resources.some((v) => v === k)) {
    const other = cmd === 'give' ? 'want' : 'give'
    if (t[other] === k) t[other] = t[cmd]
    t[cmd] = k as Res
    return note()
  }
  if ((cmd === 'amount' || cmd === 'request') && charge.some((v) => v === t[cmd] + Number(k))) {
    t[cmd] += Number(k)
    return note()
  }
  if (cmd === 'peace' && spans.some((n) => n === +k)) {
    t.peace = +k
    return note()
  }
  const m = marketOf(w, 1)
  if (cmd === 'carry' && m) {
    const units = w.units
      .filter((e) => e.side === 1 && !e.host && e.kind === 'trader' && !e.orders.length)
      .sort((a, b) => dist2(a, m) - dist2(b, m))
    if (!units.length) return note('暂无空闲商队。可在市集招募。')
    const r = u.dispatch({ op: 'trade', i: +k, ids: units.map((e) => e.id) })
    if (r.n) u.mark(w.towns[+k], false, true)
    return end(r.n, r.notice)
  }
  if (cmd === 'recruit' && m) {
    const r = u.dispatch({ op: 'action', name: 'queue', x: 'trader', ids: [m.id] })
    return end(r.n, r.notice)
  }
  if (cmd === 'improve' && our(w) >= 0) {
    const r = u.dispatch({ op: 'county', i: our(w), order: 'improve' })
    return end(r.n, r.notice)
  }
}
// The server keeps running in an open room. Refresh countdowns, incoming
// letters and signatures without losing the selected quantities.
export function refreshPost(u: Client) {
  const w = u.game
  if (u.menu !== 'envoys') return
  if (w.tick % 10 === 0 || waiting(w) % 10 === 9) {
    const scroll = document.querySelector('#dialog article')
    const y = scroll?.scrollTop ?? 0
    u.menuRevision++
    requestAnimationFrame(() => {
      const el = document.querySelector('#dialog .postModal article')
      if (el) el.scrollTop = y
    })
  }
}

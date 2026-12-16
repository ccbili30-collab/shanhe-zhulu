import { dist2, type Point } from '../game/land'
import {
  isKnown,
  nearbyFlock,
  policies,
  forSale,
  capacity,
  cycle,
  suitable,
  shepherd,
  type Flock,
  type Policy,
} from '../game/grazing'
import { spec } from '../game/catalog'
import { calendar } from '../game/seasons'
import { pTime, type Entity, type World } from '../game/world'
import { TICK } from '../game/time'
import { icon, tip, type Icon } from './icons'
import type { Client } from './state'
import { plate, atlas, type Dot } from './scriptMap'
const last = new WeakMap<Client, number>()
const message = new WeakMap<Client, string>()
const numerals = '壹贰叁肆伍陆柒捌'
const ink = (f: Flock) => (!f.side ? '#ffdb86' : f.side === 1 ? '#80efc3' : '#fc9876')
const pictogram = `<svg class="ram" viewBox="0 0 40 40" aria-hidden="true" fill="none">
 <path d="M10 18Q3 18 2 10q5-1 11 3m17 5q7 0 8-8-5-1-11 3" fill="#ce9346" stroke="#f6d69a"/>
 <path d="M10 13q-2 6 2 12l3 7q5 6 10 0l3-7q4-6 2-12Z" fill="#74472f" stroke="#fbe2a0" stroke-width="1.2"/>
 <path d="M10 15C2 9 11 3 15 6q5-7 10 0c6-3 12 6 5 9q0 5-7 3-3 4-7 0-6 1-6-3" fill="#fff2c7"/>
 <path d="M9 13C2 11 1 23 7 24s4-6 1-4M31 13c7-2 8 10 2 11s-4-6-1-4" stroke="#e1b772" stroke-width="3.4" stroke-linecap="round"/>
 <path d="m16 28 4 2 4-2m-4 2v3m-6-12 2 1m10-1-2 1" stroke="#ffe8b6" stroke-width="2" stroke-linecap="round"/>
</svg>`

const owned = (w: World) => w.pasture?.flocks.filter((f) => f.side === 1) ?? []
export function pastureBadge(u: Client) {
  const p = u.game.pasture
  if (!p) return ''
  const ours = owned(u.game)
  const free = p.flocks.filter((f) => !f.side && isKnown(u.game, f)).length
  return (
    '<button class="pastureBadge" data-cmd="pasture" ' +
    tip(
      '牧野 · ' + policies[p.farms[1].mode],
      '选中百姓、斥候或将领，右键羊群即可领回。现有 ' + free + ' 群可以收拢。',
      'Shift + Y',
    ) +
    '>' +
    pictogram +
    '<span>牧野<b>' +
    (ours.length ? ours.reduce((t, f) => t + f.head, 0) + ' 头' : free + ' 群') +
    '</b></span></button>'
  )
}
export function ridingHerd(u: Client) {
  const w = u.game,
    a = u.follow
  if (!w.pasture || !a) return ''
  const brought = shepherd(w, a.id)
  const i = nearbyFlock(w, a)
  if (!brought && i < 0) return ''
  return (
    '<button class="pastureRide" data-cmd="pasture:' +
    (brought ? 'open' : 'take') +
    '">' +
    pictogram +
    (brought ? brought.head + ' 头跟随 · 带回府衙或马厩' : '收拢羊群 <kbd>Y</kbd>') +
    '</button>'
  )
}
export function flockAt(u: Client, x: number, y: number, ground: Point, hasEntity: boolean) {
  const w = u.game,
    l = u.lens
  if (!w.pasture || l.third) return -1
  let score = Infinity,
    id = -1
  for (const [i, f] of w.pasture.flocks.entries()) {
    if (!isKnown(w, f)) continue
    const p = l.project(f, 1.09)
    if (p.d > 1) continue
    const dx = Math.abs(p.x - x),
      dy = Math.abs(p.y - y - 13)
    const label = u.labels && l.size < 59 && dx < 31 && dy < 12
    const d = dist2(f, ground)
    if (label && dy * 52 + dx < score) {
      score = dy * 52 + dx
      id = i
    } else if (!hasEntity && d < 1.33 && d + 1500 < score) {
      score = d + 1500
      id = i
    }
  }
  return id
}
export const flockTitle = (f: Flock) => (f.barn ? '归栏' : f.leader ? '跟随' : '羊群') + ' · ' + f.head
export function enterPasture(u: Client, i = -1) {
  if (!u.game.pasture || u.workshop?.active || u.net.member) return
  last.set(u, i)
  message.delete(u)
  u.open('pasture')
}
export function driveHerd(u: Client, i: number, a?: Entity, append = false) {
  if (u.session || u.workshop?.active || !u.game.pasture || !a) return false
  const r = u.dispatch({ op: 'herd', i, leader: a.id, append })
  if (!r.n) {
    message.set(u, r.notice ?? '暂不可用')
    return false
  }
  u.start()
  u.mark(u.game.pasture.flocks[i], false, true)
  u.cancel()
  return true
}
export function collectInPerson(u: Client) {
  if (!u.follow) return
  const i = nearbyFlock(u.game, u.follow)
  if (i < 0) return u.toast(shepherd(u.game, u.follow.id) ? '正有羊群跟随 · 请先归栏' : '请靠近一群散牧的羊')
  driveHerd(u, i, u.follow)
}
export const chosenGuide = (u: Client, p: Point) =>
  u.own.filter(suitable).sort((a, b) => dist2(a, p) - dist2(b, p) || a.id - b.id)[0]
function recommend(u: Client, f: Flock) {
  const w = u.game
  if (u.follow) return u.follow
  const a = chosenGuide(u, f)
  if (a) return a
  // Only volunteer an idle non-officer. Never override an unrelated route.
  return w.units
    .filter(
      (e) =>
        e.side === 1 &&
        (e.kind === 'worker' || e.kind === 'scout') &&
        suitable(e) &&
        !e.orders.length &&
        !e.load &&
        w.nav.canApproach(e, f, 1, 0, 1.32),
    )
    .sort((a, b) => dist2(a, f) - dist2(b, f) || a.id - b.id)[0]
}
const button = (k: string, txt: string, ic: Icon, off = false) =>
  '<button class="edict" data-cmd="herd:' +
  k +
  '" ' +
  (off ? 'disabled' : '') +
  '>' +
  icon(ic, 15) +
  txt +
  '</button>'
export function pastureAction(u: Client, x: string, refresh: () => void) {
  const w = u.game,
    p = w.pasture
  if (!p || u.menu !== 'pasture' || u.workshop?.active || u.net.member) return
  const [cmd, k] = x.split('.'),
    f = p.flocks[+k]
  if (cmd === 'mode' && !u.session && Object.hasOwn(policies, k)) {
    const r = u.dispatch({ op: 'pasture', mode: k as Policy })
    message.set(u, r.notice ?? '')
    refresh()
    return
  }
  if (!f) return
  if (cmd === 'look') {
    const a = isKnown(w, f) ? f : p.farms[1].marks[+k]
    if (!a) return
    if (u.follow) u.toggleRide()
    if (u.session) u.session.tracking = false
    u.viewLead = 0
    u.lens.jump(a)
    u.lens.goal = 14
    u.mark(a, false, true)
    u.open('none')
  }
  if (cmd === 'take' && !u.session && isKnown(w, f)) {
    const a = recommend(u, f)
    if (!a) {
      message.set(u, '请先选择百姓、斥候或将领。')
      refresh()
      return
    }
    if (driveHerd(u, +k, a)) u.open('none')
    else refresh()
  }
}

const modes: Record<Policy, [Icon, string]> = {
  grow: ['UsersRound', '每群至多九头，满栏后取乳。府衙每五轮、马厩每三轮添一头。'],
  milk: ['Wheat', '每头每轮得粮二份。归在马厩旁的羊群产量再增四分之一。'],
  fair: ['Coins', '需市集。每头每轮得一金铢，计入商贸。马厩提高产量。'],
}
export function pasturePanel(u: Client) {
  const w = u.game,
    p = w.pasture
  if (!p) return ''
  const flock = p.flocks,
    t = p.farms[1],
    ours = owned(w)
  const focus = last.get(u) ?? -1
  const market = forSale(w),
    winter = calendar(w).phase === 'winter'
  const cards = (Object.keys(modes) as Policy[])
    .map((k) => {
      const [ic, desc] = modes[k],
        active = t.mode === k
      return (
        '<button class="herdMode ' +
        (active ? 'chosen' : '') +
        '" data-cmd="herd:mode.' +
        k +
        '" ' +
        (u.session || (k === 'fair' && !market) ? 'disabled' : '') +
        '><b>' +
        icon(ic, 16) +
        policies[k] +
        '<em>' +
        (active ? '施行中' : k === 'fair' && !market ? '缺市集' : '') +
        '</em></b><small>' +
        desc +
        '</small></button>'
      )
    })
    .join('')
  const pins: Dot[] = []
  const rows = flock
    .map((f, i) => {
      const mark = t.marks[i],
        live = isKnown(w, f)
      if (!live && !mark) return ''
      const first = live ? f : mark!
      const color = live ? ink(f) : '#a5b7b5'
      pins.push({ p: first, ink: color, name: numerals[i], r: i === focus ? 5.35 : 2.36 })
      const guide = live && f.leader ? w.all.get(f.leader) : undefined
      const barn = live && f.barn ? w.all.get(f.barn) : undefined
      const name = live
        ? guide
          ? spec[guide.kind].name + '带队'
          : barn
            ? spec[barn.kind].name + '旁'
            : '野外'
        : '上次目击'
      const active = live && f.side === 1
      const count = live ? f.head + ' 头' : ''
      const a = live && !f.side ? recommend(u, f) : undefined
      const tending =
        live && !f.side
          ? w.units.find((e) => e.side === 1 && e.orders.some((o) => o.act === 'tend' && o.other === i))
          : undefined
      const ready = !!a && (!u.follow || (dist2(a, f) <= 2.75 ** 2 && !shepherd(w, a.id)))
      const instructions = tending
        ? spec[tending.kind].name + '在途'
        : u.follow
          ? '收拢'
          : a
            ? '派' + spec[a.kind].name
            : '请选人'
      const mode = t.mode === 'fair' && !market ? 'milk' : t.mode
      const breeding = mode === 'grow' && f.head < capacity && !winter
      const yieldName = breeding
        ? '繁育 ' + f.mature + ' / ' + (barn?.kind === 'stable' ? 3 : 5)
        : mode === 'fair'
          ? '毛市'
          : '取乳'
      const note = live
        ? active
          ? barn
            ? yieldName + ' · ' + Math.ceil((cycle - f.rounds) / TICK) + ' 秒'
            : '正往家园'
          : f.side
            ? '赤旗所属'
            : '可收拢'
        : '记录于 ' + pTime(mark!.tick / TICK)
      return (
        '<div class="herdRow ' +
        (i === focus ? 'chosen' : '') +
        '" style="--wool:' +
        color +
        '"><i>' +
        numerals[i] +
        '</i><div><b>' +
        name +
        ' ' +
        count +
        '</b><small>' +
        note +
        '</small></div>' +
        (live && !f.side && !u.session ? button('take.' + i, instructions, 'Horse', !ready || !!tending) : '') +
        button('look.' + i, '定位', 'MapPin') +
        '</div>'
      )
    })
    .filter(Boolean)
  if (focus >= 0) {
    const id = numerals[focus],
      i = rows.findIndex((r) => r.includes('>' + id + '</i>'))
    if (i > 0) rows.unshift(...rows.splice(i, 1))
  }
  queueMicrotask(() => {
    const c = document.getElementById('pastureMap') as HTMLCanvasElement
    if (c) plate(c, w, pins, true)
  })
  const season = winter ? '冬季暂停繁育，产出减半。' : '每十二秒一轮。'
  const carried = t.mode === 'fair' && !market ? '市集失去，暂时改为取乳。' : ''
  return (
    '<section class="herdLedger">' +
    pictogram +
    '<div><small>已归栏</small><b>' +
    ours.filter((f) => f.barn).length +
    ' 群</b></div><div><small>跟随中</small><b>' +
    ours.filter((f) => f.leader).length +
    ' 群</b></div>' +
    '<div><small>新生</small><b>' +
    t.births +
    ' 头</b></div><div><small>累计粮食</small><b>' +
    t.food +
    '</b></div><div><small>累计金铢</small><b>' +
    t.gold +
    '</b></div></section>' +
    '<section class="herdModes">' +
    cards +
    '</section><p class="herdStatus" role="status">' +
    (message.get(u) || season + carried + ' 圈舍失去或牧人离队，羊群会在当地散牧。') +
    '</p>' +
    '<section class="herdBook"><div>' +
    atlas('pastureMap') +
    '<p>选百姓、斥候或将领，右键羊群，自动领回。亲临时靠近按 Y 收拢，带回府衙或马厩。途中按 V 回到俯瞰，牧人继续归栏。</p></div><section><div class="pastureTitle">牧野舆记 <small>发现 ' +
    rows.length +
    ' / ' +
    flock.length +
    ' 群</small></div>' +
    (rows.join('') || '<p>派人向城外探路，寻找羊群。</p>') +
    '</section></section>'
  )
}

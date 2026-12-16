import { ages, label, spec, techs } from '../game/catalog'
import { drawTerrain } from './topography'
import { N, type Point } from '../game/land'
import { pTime, type World } from '../game/world'
import { seasons, skies } from '../game/seasons'
import { pin } from '../game/patterns'
import {
  activation,
  amount,
  reached,
  targetName,
  sideLabel,
  xy,
  type Gate,
  type Outcome,
  type Rule,
} from '../game/playbook'

export function describeTest(w: World, c: Gate) {
  if (c.type === 'clock') return '经过 ' + pTime(c.n)
  if (c.type === 'season') return '时值' + seasons[c.season] + '季'
  const s = sideLabel(c.side)
  if (c.type === 'town') return s + '控制' + w.towns[c.town].name
  if (c.type === 'study') return s + '掌握' + techs[c.book].name
  const sign = c.less ? ' ≤ ' : ' ≥ '
  if (c.type === 'age') return s + '城邑' + sign + ages[c.n]
  const subject =
    c.type === 'stock'
      ? label[c.res]
      : c.type === 'population'
        ? '人口'
        : c.type === 'seals'
          ? '汉印'
          : c.type === 'commerce'
            ? '商贸收入'
            : c.type === 'count' || c.type === 'area'
              ? targetName(c.kind)
              : ''
  const place = c.type === 'area' ? '在（' + xy(c.p) + '）周围 ' + c.r + ' 格内' : ''
  return s + place + subject + sign + c.n.toLocaleString()
}
export function describeAction(a: Outcome) {
  if (a.type === 'news') return '传递军情'
  if (a.type === 'climate')
    return (
      (a.fixed ? '固定为' : '转入') + seasons[a.season] + '季 · ' + (a.sky === 'auto' ? '自然天气' : skies[a.sky])
    )
  const s = sideLabel(a.side)
  if (a.type === 'victory') return s + '获胜'
  if (a.type === 'move') return s + targetName(a.kind) + '进军（' + xy(a.to) + '）'
  if (a.type === 'army') return s + spec[a.unit].name + ' × ' + a.n + (a.to ? ' 前往（' + xy(a.to) + '）' : ' 来援')
  return s + label[a.res] + (a.type === 'grant' ? ' +' : ' −') + a.n.toLocaleString()
}
export function describeRule(w: World, r: Rule) {
  return (
    (r.chain ? '上项结束后，' : '') +
    describeTest(w, r.when) +
    (r.also ? (r.either ? ' 或 ' : ' 且 ') + describeTest(w, r.also) : '') +
    (r.hold ? '，持续 ' + r.hold + ' 秒' : '') +
    (r.times > 1 ? '，间隔 ' + r.gap + ' 秒，共 ' + r.times + ' 次' : '')
  )
}
export function testProgress(w: World, c: Gate, start: number) {
  const value = amount(w, c, start)
  const detail =
    c.type === 'clock'
      ? '剩 ' + pTime(Math.max(0, c.n - value))
      : c.type === 'age'
        ? ages[value]
        : 'n' in c
          ? String(Math.floor(value))
          : reached(c, value)
            ? '已达成'
            : '未达成'
  return { detail, ok: reached(c, value) }
}
export type Dot = { p: Point; r?: number; name: string; ink?: string }
export function targets(w: World, r: Rule) {
  const dots: Dot[] = []
  for (const c of [r.when, r.also]) {
    if (c?.type === 'area') dots.push({ p: c.p, r: c.r, name: '目标' })
    if (c?.type === 'town') dots.push({ p: w.towns[c.town], r: 7, name: '县城' })
  }
  return dots
}
export function activeRules(w: World) {
  const b = w.playbook
  if (!b) return []
  const list = b.rules
    .map((r, i) => ({ r, i, start: activation(b, i) }))
    .filter(({ r, i, start }) => !r.hidden && start !== undefined && b.progress[i].fired < r.times)
  // A goal with a place or a positive objective has priority in the compact HUD.
  const priority = (r: Rule) =>
    r.outcome.type === 'victory'
      ? r.outcome.side === 2
        ? 4
        : 0
      : targets(w, r).length
        ? 1
        : r.outcome.type === 'news'
          ? 2
          : 3
  return list.sort((a, b) => priority(a.r) - priority(b.r) || a.i - b.i)
}
export function plate(canvas: HTMLCanvasElement, w: World, dots: Dot[], spots = false, pick?: (p: Point) => void) {
  const c = canvas.getContext('2d')
  if (!c) return
  c.save()
  c.scale(canvas.width / N, canvas.height / N)
  drawTerrain(c, w.geo)
  if (spots)
    for (const t of w.nodes.values()) {
      if (!w.known(t, 1)) continue
      c.fillStyle =
        t.kind === 'tree' ? '#1f4a31aa' : t.kind === 'fish' ? '#ace6de' : t.kind === 'ore' ? '#fcdc6d' : '#a47138'
      c.fillRect(t.x, t.z, 1.1, 1.1)
    }
  for (const e of w.people) {
    if (e.host || (e.side === 2 && !w.visible(e, 1))) continue
    const r = spec[e.kind].size || 0.832
    c.fillStyle = e.side === 1 ? '#0e7766cc' : '#bc4523e8'
    c.fillRect(e.x + 0.5 - r / 2, e.z + 0.5 - r / 2, r, r)
  }
  const sky = c.createRadialGradient(80, 80, 26, 80, 80, 110)
  sky.addColorStop(0, '#0d211215')
  sky.addColorStop(1, '#151311ab')
  c.fillStyle = sky
  c.fillRect(0, 0, N, N)
  for (const [i, dot] of dots.entries()) {
    const color = dot.ink ?? '#fff09b'
    const r = dot.r ?? 4.2
    c.beginPath()
    c.arc(dot.p.x + 0.5, dot.p.z + 0.5, r, 0, Math.PI * 2)
    c.fillStyle = color + '38'
    c.fill()
    c.lineWidth = 1.6
    c.strokeStyle = '#352815ab'
    c.stroke()
    c.lineWidth = 0.86
    c.strokeStyle = color
    c.stroke()
    if (i > 0 && dots.length === 2) {
      c.setLineDash([2, 2])
      c.strokeStyle = '#ffedb0'
      c.beginPath()
      c.moveTo(dots[0].p.x + 0.5, dots[0].p.z + 0.5)
      c.lineTo(dot.p.x + 0.5, dot.p.z + 0.5)
      c.stroke()
      c.setLineDash([])
    }
  }
  const mark = (p: Point, name: string, color: string, r: number, offset = -4) => {
    c.save()
    c.translate(p.x + 0.5, p.z + 0.5)
    c.lineWidth = 0.62
    c.strokeStyle = '#1b241e'
    c.beginPath()
    c.moveTo(0, -r)
    c.lineTo(r, 0)
    c.lineTo(0, r)
    c.lineTo(-r, 0)
    c.closePath()
    c.fillStyle = color
    c.fill()
    c.stroke()
    c.font = (r > 2 ? 'bold 6.8px' : '600 5.3px') + ' Songti SC,serif'
    const width = c.measureText(name).width
    const x = Math.max(width * 0.5 + 1.5, Math.min(N - width * 0.5 - 2, p.x)) - p.x
    c.textAlign = 'center'
    c.lineWidth = 1.8
    const y = Math.min(N - p.z - 2, Math.max(6 - p.z, offset))
    c.strokeText(name, x, y)
    c.fillStyle = color
    c.fillText(name, x, y)
    c.restore()
  }
  for (const t of w.towns) mark(t, t.name, '#fff7d9', 1.82)
  for (const s of [1, 2] as const) {
    const a = w.capital(s)
    mark(a, a.name, s === 1 ? '#a2f4d3' : '#ffb595', 2.31, -5.1)
  }
  for (const { p, name, ink } of dots) mark(p, name, ink ?? '#fff093', 1.96, 9.1)
  c.restore()
  if (pick)
    canvas.onclick = (e) => {
      const b = canvas.getBoundingClientRect()
      pick(pin({ x: ((e.clientX - b.x) * N) / b.width - 0.5, z: ((e.clientY - b.y) * N) / b.height - 0.5 }))
    }
}
export const atlas = (id: string, active = false) =>
  '<canvas id="' +
  id +
  '" class="playAtlas ' +
  (active ? 'setPoint' : '') +
  '" width="640" height="640" aria-label="' +
  (active ? '点按舆图选择位置，也可以填写横纵坐标' : '剧本战场与目标位置') +
  '"></canvas>'

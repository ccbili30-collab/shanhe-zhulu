import {depart} from '../game/envoys'
import { ages, label, spec, techs, troops, buildings, type Tech } from '../game/catalog'
import { condition, custom, emptyScript, outcome, pin } from '../game/patterns'
import {
  arrivals,
  beginScript,
  groups,
  escortUnits,
  events,
  ruleLimit,
  tests,
  validScript,
  type Script,
  type Gate,
  type Outcome,
} from '../game/playbook'
import { seasons, skies } from '../game/seasons'
import { clamp, N, type Point } from '../game/land'
import type { Game } from '../game/game'
import { atlas, plate, describeAction, describeRule, type Dot } from './scriptMap'
import { compose, downloadScript } from './scriptFile'
import { icon, type Icon } from './icons'
import type { Client } from './state'
import { permits } from '../game/bands'

type Data = {
  world: Game
  basis: Game['playbook']
  at: number
  script: Script
  index: number
  anchor: string
  notice: string
}
const drafts = new WeakMap<Client, Data>()
export function revise(u: Client, script?: Script) {
  if (!u.workshop?.active || u.net.member || u.session) return
  const pending = drafts.get(u)
  if (!script && pending?.world === u.game && pending.basis === u.game.playbook && pending.at === u.game.tick) {
    pending.notice = '已恢复刚才的草稿。保存后才会写入造境。'
    u.open('author')
    return
  }
  const current = script ?? u.game.playbook ?? emptyScript(u.lens)
  const value = { title: current.title, intro: current.intro, rules: structuredClone(current.rules) }
  drafts.set(u, {
    world: u.game,
    basis: u.game.playbook,
    at: u.game.tick,
    script: value,
    index: 0,
    anchor: '',
    notice: '',
  })
  u.open('author')
}
const mapValues = <K extends string>(a: readonly K[], fn: (k: K) => string) =>
  Object.fromEntries(a.map((k) => [k, fn(k)]))
const units = mapValues(escortUnits, (k) => spec[k].name)
const people = { ...groups, ...mapValues(troops, (k) => spec[k].name) }
const targets = { ...people, ...mapValues(buildings, (k) => spec[k].name) }
const sides = { 1: '青旗 · 我方', 2: '赤旗 · 对手' }
const stages = Object.fromEntries(ages.map((v, i) => [i, v]))
const data = (id: string) => ' data-item="' + id + '"'
const clean = (v: string) =>
  v.replace(
    /[<>"'&\u0000-\u001f\u007f]/g,
    (k) => (({ '<': '＜', '>': '＞', '"': '”', "'": '’', '&': '＆' }) as Record<string, string>)[k] ?? ' ',
  )
const quoted = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const button = (key: string, title: string, i?: Icon, style = 'edict', off = false) =>
  '<button type="button" class="' +
  style +
  '" data-cmd="author:' +
  key +
  '" ' +
  (off ? 'disabled' : '') +
  '>' +
  (i ? icon(i, 15) : '') +
  title +
  '</button>'
type Listener = (e: HTMLInputElement) => void
type Anchor = Dot & { field: string; assign: (p: Point) => void }
const drawing: Record<string, string> = {
  first: '#ffe482',
  second: '#efd58a',
  source: '#7debd1',
  destination: '#ff9769',
}

/** A redraw attaches only the closures that were generated with the current
 * form. Changes are staged outside the game until the author saves. */
class Form {
  handlers = new Map<string, Listener>()
  pins: Anchor[] = []
  constructor(
    public u: Client,
    public d: Data,
  ) {}
  get w() {
    return this.d.world
  }
  get r() {
    return this.d.script.rules[this.d.index]
  }
  redraw() {
    const body = document.getElementById('playForm')
    if (!body || this.u.menu !== 'author') return
    const board = body.closest('article')!
    const top = board.scrollTop,
      scroller = body.querySelector('.eventIndex')
    const row = scroller?.scrollTop ?? 0,
      column = scroller?.scrollLeft ?? 0
    body.outerHTML = authorPanel(this.u)
    board.scrollTop = top
    const index = board.querySelector('.eventIndex')
    if (index && scroller) {
      index.scrollTop = row
      index.scrollLeft = column
    }
  }
  entry(id: string, label: string, value: string, max: number, update: (s: string) => void) {
    this.handlers.set(id, (e) => {
      const v = clean(e.value).slice(0, max)
      if (v !== e.value) e.value = v
      update(v)
      if (id === 'eventName') {
        const title = document.querySelector('.ruleIndex.chosen b')
        if (title) title.textContent = v
      }
    })
    return (
      '<label class="inkField">' +
      label +
      '<input type="text" autocomplete="off" maxlength="' +
      max +
      '" value="' +
      quoted(value) +
      '" ' +
      data(id) +
      '></label>'
    )
  }
  select<K extends string | number>(
    id: string,
    label: string,
    choice: Record<string, string>,
    value: K,
    set: (k: K) => void,
  ) {
    this.handlers.set(id, (e) => {
      if (!Object.hasOwn(choice, e.value)) return
      set((typeof value === 'number' ? Number(e.value) : e.value) as K)
      this.redraw()
    })
    const list = Object.entries(choice)
      .map(
        ([k, name]) =>
          '<option value="' + k + '" ' + (String(value) === k ? 'selected' : '') + '>' + name + '</option>',
      )
      .join('')
    return '<label>' + label + '<select ' + data(id) + '>' + list + '</select></label>'
  }
  number(id: string, label: string, n: number, max: number, set: (k: number) => void, min = 0) {
    this.handlers.set(id, (e) => {
      const v = clamp(Math.round(Number(e.value) || 0), min, max)
      set(v)
      if (!e.matches(':focus')) e.value = String(v)
      this.draw()
    })
    return (
      '<label>' +
      label +
      '<input type="number" step="1" inputmode="numeric" ' +
      data(id) +
      ' min="' +
      min +
      '" max="' +
      max +
      '" value="' +
      n +
      '"></label>'
    )
  }
  flag(id: string, title: string, checked: boolean, set: (v: boolean) => void) {
    this.handlers.set(id, (e) => {
      set(e.checked)
      this.redraw()
    })
    return (
      '<label class="playCheck"><input type="checkbox" ' +
      data(id) +
      (checked ? ' checked' : '') +
      '>' +
      title +
      '</label>'
    )
  }
  point(id: string, name: string, p: Point, assign: (p: Point) => void, r?: number) {
    this.pins.push({ p: pin(p), name, field: id, assign, r, ink: drawing[id] })
    return (
      '<button type="button" class="edict pointPick" data-cmd="author:at.' +
      id +
      '" style="--marker:' +
      drawing[id] +
      '"><i></i>' +
      name +
      '　<span>' +
      Math.round(p.x) +
      '，' +
      Math.round(p.z) +
      '</span></button>'
    )
  }
  private test(c: Gate, second: boolean) {
    const r = this.r,
      id = second ? 'second' : 'first',
      h = this.w
    const select = this.select.bind(this),
      number = this.number.bind(this)
    const type = select(id + 'Type', second ? '条件二' : '条件一', tests, c.type, (k) => {
      const next = condition(h, k, this.u.lens)
      if (second) r.also = next
      else r.when = next
      this.d.anchor = id
    })
    let body = ''
    if ('side' in c)
      body += select(id + 'Side', '阵营', sides, c.side, (k) => {
        c.side = k
        if (c.type === 'study' && !permits(h.options, k, c.book)) c.book = 'till'
      })
    if (c.type === 'clock')
      body += number(id + 'N', r.chain ? '前项后秒数' : '开局后秒数', c.n, 86400, (n) => (c.n = n))
    if (c.type === 'season') body += select(id + 'Season', '时节', seasons, c.season, (k) => (c.season = k))
    if (c.type === 'town')
      body += select(
        id + 'Town',
        '县邑',
        Object.fromEntries(h.towns.map((v, i) => [i, v.name])),
        c.town,
        (k) => (c.town = k),
      )
    if (c.type === 'study')
      body += select(
        id + 'Book',
        '技艺',
        mapValues(
          (Object.keys(techs) as Tech[]).filter((k) => permits(h.options, c.side, k)),
          (k) => techs[k].name,
        ),
        c.book,
        (k) => (c.book = k),
      )
    if (c.type === 'stock') body += select(id + 'Good', '物资', label, c.res, (k) => (c.res = k))
    if (c.type === 'count' || c.type === 'area')
      body += select(id + 'Kind', '对象', targets, c.kind, (k) => (c.kind = k))
    if ('less' in c) {
      body += select(id + 'Compare', '比较', { '0': '至少 ≥', '1': '至多 ≤' }, Number(c.less), (k) => (c.less = !!k))
      body +=
        c.type === 'age'
          ? select(id + 'N', '阶段', stages, c.n, (n) => (c.n = n))
          : number(id + 'N', '数量', c.n, 10000000, (n) => (c.n = n))
    }
    if (c.type === 'area') {
      body += number(
        id + 'Radius',
        '半径（格）',
        c.r,
        100,
        (n) => {
          c.r = n
          const p = this.pins.find((p) => p.field === id)
          if (p) p.r = n
        },
        1,
      )
      body += this.point(id, second ? '区域二' : '区域一', c.p, (p) => (c.p = p), c.r)
    }
    return '<div class="ruleLine">' + type + body + '</div>'
  }
  private result(a: Outcome) {
    const select = this.select.bind(this),
      number = this.number.bind(this)
    const type = select('actionType', '达成后', events, a.type, (k) => {
      this.r.outcome = outcome(this.w, k, this.u.lens)
      this.d.anchor = 'source'
      if (k === 'victory') this.r.times = 1
    })
    let body = ''
    if ('side' in a)
      body += select('actionSide', a.type === 'victory' ? '胜方' : '阵营', sides, a.side, (k) => (a.side = k))
    if (a.type === 'climate') {
      body += select('actionSeason', '时节', seasons, a.season, (k) => (a.season = k))
      body += select('actionSky', '天气', { auto: '自然变化', ...skies }, a.sky, (k) => (a.sky = k))
      body += this.flag('freeze', '固定时节', a.fixed, (k) => (a.fixed = k))
    }
    if (a.type === 'grant' || a.type === 'take') {
      body += select('actionGood', '物资', label, a.res, (k) => (a.res = k))
      body += number('actionValue', '数量', a.n, 100000, (n) => (a.n = n), 1)
    }
    if (a.type === 'army') {
      body += select('actionUnit', '兵种', units, a.unit, (k) => (a.unit = k))
      body += number('actionN', '人数或船数', a.n, 150, (k) => (a.n = k), 1)
    }
    if (a.type === 'move') {
      body += select('actionKind', '对象', people, a.kind, (k) => (a.kind = k))
      body += number(
        'actionRadius',
        '半径（格）',
        a.r,
        100,
        (n) => {
          a.r = n
          const p = this.pins.find((p) => p.field === 'source')
          if (p) p.r = n
        },
        1,
      )
    }
    if ('p' in a)
      body += this.point(
        'source',
        a.type === 'army' ? '抵达处' : a.type === 'move' ? '出发地' : '事发地',
        a.p,
        (p) => (a.p = p),
        a.type === 'move' ? a.r : a.type === 'army' ? 12 : undefined,
      )
    if (a.type === 'army')
      body += this.flag('march', '到达后进军', !!a.to, (k) => {
        if (k) a.to = pin(this.w.capital(a.side === 1 ? 2 : 1))
        else delete a.to
        this.d.anchor = 'destination'
      })
    if ((a.type === 'army' || a.type === 'move') && a.to)
      body += this.point('destination', '目的地', a.to, (p) => (a.to = p))
    return '<div class="ruleLine">' + type + body + '</div>'
  }
  get focus() {
    return this.pins.find((p) => p.field === this.d.anchor) ?? this.pins[0]
  }
  draw() {
    const el = document.getElementById('authorMap') as HTMLCanvasElement
    if (!el) return
    const chosen = this.focus
    const dots = this.pins.map((a) => (a === chosen ? a : { ...a, ink: '#ddd4b1' }))
    const pick = (p: Point) => {
      if (!chosen) return
      chosen.assign(p)
      this.d.anchor = chosen.field
      this.redraw()
    }
    plate(el, this.w, dots, true, chosen ? pick : undefined)
    const hint = document.getElementById('authorHint')
    if (hint) hint.textContent = describeRule(this.w, this.r) + '。' + describeAction(this.r.outcome) + '。'
    const stat = document.getElementById('terrainWarning')
    const out = this.r.outcome
    if (stat) {
      stat.textContent =
        out.type === 'army'
          ? '按当前地形，可在标记周围 12 格内落位 ' +
            arrivals(this.w, out).length +
            ' / ' +
            out.n +
            '。触发时按空位派出，不扣物资。'
          : out.type === 'move'
            ? '调动现有队伍，驻守、乘船和亲临的单位留在原处。'
            : out.type === 'take'
              ? '库存不足时只扣除已有的整数部分。'
              : '每秒从上至下判定一次，率先触发的胜负事件结束推演。'
    }
  }
  bind() {
    const root = document.getElementById('playForm') as HTMLFormElement
    if (!root || this.d.world !== this.u.game || !this.r) return
    root.onsubmit = (e) => e.preventDefault()
    root.querySelectorAll<HTMLInputElement>('[data-item]').forEach((e) => {
      const act = this.handlers.get(e.dataset.item!)!
      if (e.type === 'number' || e.type === 'text') e.oninput = () => act(e)
      if (e.type === 'number') e.onblur = () => act(e)
      else if (e.type !== 'text') e.onchange = () => act(e)
    })
    const pin = this.focus
    if (pin) root.querySelector('[data-cmd="author:at.' + pin.field + '"]')?.classList.add('focus')
    this.draw()
  }
  render() {
    const { d, r } = this,
      script = d.script,
      limit = script.rules.length >= ruleLimit
    const top =
      this.entry('title', '剧本名', script.title, 30, (v) => (script.title = v)) +
      this.entry('intro', '任务说明', script.intro, 180, (v) => (script.intro = v))
    const index = script.rules
      .map(
        (a, i) =>
          '<button class="ruleIndex ' +
          (i === d.index ? 'chosen' : '') +
          '" type="button" data-cmd="author:rule.' +
          i +
          '"><i>' +
          String(i + 1).padStart(2, '0') +
          '</i><span><b>' +
          quoted(a.name) +
          '</b><small>' +
          (a.chain ? '接续 · ' : '') +
          events[a.outcome.type] +
          (a.times > 1 ? ' × ' + a.times : '') +
          (a.hidden ? ' · 暗' : '') +
          '</small></span></button>',
      )
      .join('')
    const list =
      '<aside><div class="authorTitle">事件 ' +
      script.rules.length +
      ' / ' +
      ruleLimit +
      '</div><div class="eventIndex">' +
      index +
      '</div>' +
      '<div class="indexTools">' +
      button('new', '新增', 'Plus', 'edict', limit) +
      button('copy', '复制', undefined, 'edict', limit) +
      '</div>' +
      '<div class="indexTools">' +
      button('up', '上移', undefined, 'edict', d.index === 0) +
      button('down', '下移', undefined, 'edict', d.index === script.rules.length - 1) +
      button('delete', '移除', undefined, 'edict', script.rules.length === 1) +
      '</div></aside>'
    const name = this.entry('eventName', '事件名', r.name, 48, (v) => (r.name = v))
    const gates = this.test(r.when, false)
    const also = this.flag('also', '组合条件', !!r.also, (on) => {
      if (on) r.also = condition(this.w, 'clock', this.u.lens)
      else delete r.also
    })
    const compare = r.also
      ? this.select(
          'either',
          '关系',
          { '0': '同时满足', '1': '满足任一' },
          Number(r.either),
          (v) => (r.either = !!v),
        )
      : ''
    const options =
      '<div class="ruleOptions">' +
      also +
      compare +
      (d.index ? this.flag('chain', '接续上一项', r.chain, (v) => (r.chain = v)) : '') +
      '</div>'
    const effect = this.result(r.outcome)
    const duration = this.number('hold', '需持续（秒）', r.hold, 3600, (v) => (r.hold = v))
    const times =
      r.outcome.type === 'victory'
        ? ''
        : this.number('times', '触发次数', r.times, 20, (n) => (r.times = n), 1) +
          this.number('gap', '最短间隔（秒）', r.gap, 3600, (n) => (r.gap = n), 1)
    const flags = this.flag('hidden', '触发前不公开', r.hidden, (v) => (r.hidden = v))
    const center =
      '<section class="authorBody"><div class="authorName">' +
      name +
      flags +
      '</div><div class="authorTriggers">' +
      gates +
      options +
      (r.also ? this.test(r.also, true) : '') +
      '</div>' +
      effect +
      '<div class="ruleLine limits">' +
      duration +
      times +
      '</div><p id="authorHint"></p><p id="terrainWarning"></p></section>'
    const p = this.focus
    const adjust = (key: 'x' | 'z', label: string) =>
      p
        ? this.number(key, label, p.p[key], N - 1, (n) => {
            p.p[key] = n
            p.assign({ ...p.p })
            const el = document.querySelector('[data-cmd="author:at.' + p.field + '"] span')
            if (el) el.textContent = p.p.x + '，' + p.p.z
          })
        : ''
    const positions = p
      ? '<div class="pinNumbers">' +
        adjust('x', '横') +
        adjust('z', '纵') +
        '</div><div class="pinPlaces">' +
        this.w.geo.places.map((t, i) => button('place.' + i, t.name)).join('') +
        '</div>'
      : ''
    const map =
      '<aside><div class="authorTitle">' +
      (p ? '点图设置 · ' + p.name : '剧本舆图') +
      '</div>' +
      atlas('authorMap', !!p) +
      positions +
      '</aside>'
    queueMicrotask(() => this.bind())
    return (
      '<form id="playForm"><section class="storyName">' +
      top +
      '</section><div class="authorGrid">' +
      list +
      center +
      map +
      '</div>' +
      '<footer class="playFooter"><small id="authorResponse" role="status">' +
      (d.notice || '保存会从当前局面重新计时。造境中可撤销。') +
      '</small>' +
      button('reload', '重置草稿', 'RotateCcw') +
      button('export', '导出', 'Download') +
      button('keep', '保存至造境', 'Check') +
      button('run', '试演', 'Play', 'line bright') +
      '</footer></form>'
    )
  }
}

export function authorPanel(u: Client) {
  const d = drafts.get(u)
  return d?.world === u.game && u.workshop?.active ? new Form(u, d).render() : ''
}
export function authorAction(u: Client, raw: string, repaint: () => void) {
  const d = drafts.get(u),
    w = u.game,
    ed = u.workshop
  if (!d || d.world !== w || !ed?.active || u.net.member || u.session) return
  const [cmd, x] = raw.split('.'),
    a = d.script.rules,
    r = a[d.index]
  d.notice = ''
  if (cmd === 'reload') {
    drafts.delete(u)
    revise(u)
    repaint()
    return
  }
  if (cmd === 'rule' && a[+x]) {
    d.index = +x
    d.anchor = ''
  } else if (cmd === 'new' || cmd === 'copy') {
    if (a.length >= ruleLimit) return
    a.splice(d.index + 1, 0, cmd === 'copy' ? structuredClone(r) : custom(u.lens))
    d.index++
    d.anchor = ''
  } else if (cmd === 'up' || cmd === 'down') {
    const next = d.index + (cmd === 'up' ? -1 : 1)
    if (!a[next]) return
    a[d.index] = a[next]
    a[next] = r
    d.index = next
  } else if (cmd === 'delete' && a.length > 1) {
    a.splice(d.index, 1)
    d.index = Math.min(d.index, a.length - 1)
    d.anchor = ''
  } else if (cmd === 'at') d.anchor = x
  else if (cmd === 'place' && w.geo.places[+x]) {
    const p = pin(w.geo.places[+x])
    const el = document.querySelector('.pointPick.focus') as HTMLElement
    const key = el?.dataset.cmd?.split('.')[1]
    if (key === 'first' && r.when.type === 'area') r.when.p = p
    if (key === 'second' && r.also?.type === 'area') r.also.p = p
    if (key === 'source' && 'p' in r.outcome) r.outcome.p = p
    if (key === 'destination' && (r.outcome.type === 'army' || r.outcome.type === 'move')) r.outcome.to = p
  } else if (['keep', 'run', 'export'].includes(cmd)) {
    if (!validScript(d.script, w.towns.length)) {
      d.notice = '请填写剧本名与每条事件名，并检查条件和数值。'
      repaint()
      return
    }
    if (cmd === 'export') {
      try {
        const slot = u.snapshot(d.script.title)
        downloadScript(compose(slot.state, d.script, slot.camera))
        d.notice = '已导出当前地形、军队、资源和剧本。'
      } catch {
        d.notice = '无法导出，请检查当前地图和剧本内容。'
      }
      repaint()
      return
    }
    ed.remember(w)
    ed.changed = true
    depart(w)
    w.playbook = beginScript(d.script, w.tick)
    w.result = undefined
    w.notices = w.notices.filter((n) => !n.text.startsWith('〔剧本〕'))
    drafts.delete(u)
    if (cmd === 'run') {
      u.leaveEdit()
      u.pause = true
      u.open('goal')
    } else {
      u.open('none')
      u.toast('剧本已保存到造境 · 可撤销')
      void u.save('auto')
    }
    return
  }
  a[0].chain = false
  repaint()
  const selected = document.querySelector<HTMLElement>('.ruleIndex.chosen')
  const index = selected?.parentElement
  if (selected && index) {
    index.scrollTop = selected.offsetTop - index.offsetTop - index.clientHeight * 0.35
    index.scrollLeft = selected.offsetLeft - index.offsetLeft - (index.clientWidth - selected.clientWidth) / 2
  }
}

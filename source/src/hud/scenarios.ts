import { Game } from '../game/game'
import { entryYaw, fronts, isRegion, regions, type Region } from '../game/geography'
import { branch } from '../game/sandbox'
import { emptyScript, pattern, scripts, type Pattern } from '../game/patterns'
import { activeRules, atlas, plate, targets } from './scriptMap'
import { revise } from './author'
import { objectivePin } from './scriptGoals'
import { activate, archive, canRetry, compose, downloadScript, retry, type Package } from './scriptFile'
import { icon, art, type Icon } from './icons'
import type { Client, Slot } from './state'
import type { Kind } from '../game/catalog'

type Source = Region | 'copy'
type Choice = Pattern | 'file'
type Rack = { from: Source; pick: Choice; imported?: Package; info: string; opening?: Game; view?: Slot['camera'] }
const rack = new WeakMap<Client, Rack>()
const theme: Record<Choice, { title: string; topic: string; portrait: Kind }> = {
  ride: { title: '一骑报信', topic: '亲临 · 3 分钟', portrait: 'liubei' },
  larder: { title: '秋收济城', topic: '农收 · 6 分钟', portrait: 'farmer' },
  defend: { title: '孤城待援', topic: '守城 · 4 分钟', portrait: 'sapper' },
  treaty: { title: '与县为盟', topic: '郡县 · 8 分钟', portrait: 'escort' },
  watch: { title: '两城风物', topic: '推演 · 无时限', portrait: 'liang' },
  file: { title: '导入剧本', topic: '本地文件', portrait: 'hall' },
}
const line = (k: string, text: string, i: Icon = 'ScrollText', primary = false) =>
  '<button class="line ' +
  (primary ? 'bright' : '') +
  '" data-cmd="play:' +
  k +
  '">' +
  icon(i, 16) +
  text +
  '</button>'
export function enterShelf(u: Client) {
  if (u.session || u.net.member) return
  rack.set(u, { from: u.workshop ? 'copy' : u.game.geo.id, pick: 'ride', info: '' })
  u.open('plays')
}
function stage(u: Client, d: Rack) {
  if (d.pick === 'file' && d.imported) {
    d.view = d.imported.slot.camera
    return new Game({}, d.imported.slot.state)
  }
  if (d.from === 'copy') {
    d.view = u.snapshot('').camera
    if (u.follow) d.view = { x: u.lens.x, z: u.lens.z, size: 19, tilt: 0.788, yaw: entryYaw(u.game.geo) }
    return branch(u.game)
  }
  d.view = undefined
  const watch = d.pick === 'watch'
  return new Game({
    region: d.from,
    mode: 'free',
    difficulty: watch ? 'normal' : 'learn',
    climate: 'living',
    reveal: true,
    ...(watch ? { rivals: true, pilot: true, renewal: true } : {}),
  })
}
function opening(u: Client, d: Rack) {
  if (!d.opening) d.opening = stage(u, d)
  return d.opening
}
export function shelf(u: Client) {
  const d = rack.get(u)
  if (!d) return ''
  const w = opening(u, d),
    book = d.pick === 'file' ? w.playbook! : pattern(w, d.pick)
  const select = (['copy', ...regions] as Source[])
    .map(
      (k) =>
        '<option value="' +
        k +
        '" ' +
        (k === d.from ? 'selected' : '') +
        '>' +
        (k === 'copy' ? '当前局面副本' : fronts[k].name) +
        '</option>',
    )
    .join('')
  const picks: Choice[] = d.imported ? [...scripts, 'file'] : [...scripts]
  const cards = picks
    .map((k) => {
      const a = theme[k]
      return (
        '<button class="scenarioPick ' +
        (d.pick === k ? 'active' : '') +
        '" data-cmd="play:choose.' +
        k +
        '">' +
        art(a.portrait) +
        '<span><b>' +
        a.title +
        '</b><small>' +
        a.topic +
        '</small></span></button>'
      )
    })
    .join('')
  const caption =
    d.pick === 'file'
      ? '文件自带地图与初始军民。'
      : d.from === 'copy'
        ? '使用当前城镇、双方实力和天时，全图可见。新剧本将替换副本中的原规则。'
        : d.pick === 'watch'
          ? '双方自治，县邑兴替。可随时接管军政。'
          : '使用练习难度的初始城邑与四时物产。敌方留守，剧本援军会主动进军。'
  const points = book.rules
    .flatMap((r) => targets(w, r))
    .filter((a, i, list) => list.findIndex((t) => a.p.x === t.p.x && a.p.z === t.p.z) === i)
    .slice(0, 6)
  if (d.pick === 'defend') {
    const a = book.rules[1].outcome
    if (a.type === 'army') points.push({ p: a.p, name: '来袭处', ink: '#ffab7a' })
  }
  queueMicrotask(() => {
    const c = document.getElementById('shelfAtlas') as HTMLCanvasElement,
      select = document.getElementById('storySource') as HTMLSelectElement
    if (c) plate(c, w, points, true)
    if (select)
      select.onchange = () => {
        const v = select.value
        if (isRegion(v) || v === 'copy') {
          d.from = v
          d.opening = undefined
          d.info = ''
          if (d.pick === 'file') d.pick = 'ride'
          u.menuRevision++
          u.dirty++
        }
      }
  })
  return (
    '<section class="collection"><div class="shelfList"><label>取景<select id="storySource">' +
    select +
    '</select></label>' +
    cards +
    '</div><div class="shelfScene">' +
    atlas('shelfAtlas') +
    '<section><small>' +
    fronts[w.geo.id].name +
    ' · 架空剧本</small><h3>' +
    book.title +
    '</h3><p>' +
    book.intro +
    '</p><ol>' +
    book.rules
      .filter((r) => !r.hidden)
      .slice(0, 5)
      .map((r) => '<li>' + r.name + '</li>')
      .join('') +
    '</ol></section></div></section>' +
    '<div class="shelfTip"><p>' +
    caption +
    '</p><small>在造境副本中试演，保留单机原局。' +
    (d.from === 'copy' && d.pick !== 'file' ? '示例会按当前城池定位，目标能否达成取决于当前局面。' : '') +
    '</small></div>' +
    '<div class="shelfMessage" role="status">' +
    d.info +
    '</div><footer class="playFooter">' +
    line('load', '导入剧本', 'Upload') +
    line('blank', '从零编写', 'Feather') +
    line('adapt', '改编', 'PencilRuler') +
    line('try', '开始试演', 'Play', true) +
    '</footer>'
  )
}
function chooseFile(u: Client, d: Rack, repaint: () => void) {
  const el = document.createElement('input')
  el.type = 'file'
  el.accept = '.json,application/json'
  el.onchange = async () => {
    const file = el.files?.[0]
    if (!file) return
    try {
      if (file.size > 48e6) throw Error()
      const pack = archive(JSON.parse(await file.text()))
      if (u.menu !== 'plays' || rack.get(u) !== d) return
      const w = new Game({}, pack.slot.state)
      d.imported = pack
      d.opening = w
      d.view = pack.slot.camera
      d.pick = 'file'
      d.info = '已读入「' + pack.slot.title + '」。可先改编或直接试演。'
    } catch {
      d.info = '未能读取。请选择「导出剧本」生成的有效 JSON，文件不超过 48 MB。'
    }
    if (u.menu === 'plays' && rack.get(u) === d) repaint()
  }
  el.click()
}
export function scenarioAction(u: Client, raw: string, repaint: () => void) {
  const [cmd, x] = raw.split('.'),
    w = u.game,
    b = w.playbook
  if (u.net.member) return
  if (cmd === 'pin' || cmd === 'stamp') {
    if (!b) return
    const p = cmd === 'pin' && b.rules[+x] ? objectivePin(w, b.rules[+x]) : b.log[+x]?.p
    if (p) {
      if (u.follow) u.toggleRide()
      if (u.session) u.session.tracking = false
      u.viewLead = 0
      u.lens.jump(p)
      u.lens.goal = 21
      u.mark(p, false, true)
      u.open(w.result && !u.film ? 'finish' : 'none')
    }
    return
  }
  if (u.session) return
  if (cmd === 'shelf') {
    enterShelf(u)
    return
  }
  if (cmd === 'retry') {
    retry(u)
    return
  }
  if (cmd === 'home') {
    void u.unbranch()
    return
  }
  if (cmd === 'edit') {
    u.edit()
    revise(u)
    return
  }
  if (cmd === 'resume') {
    if (u.workshop?.active) u.leaveEdit()
    u.open('none')
    u.start()
    u.pause = false
    return
  }
  if (cmd === 'source' && canRetry(u)) {
    try {
      const src = u.journal.initial
      downloadScript(compose(src, src.playbook!))
    } catch {
      u.toast('初始剧本导出失败')
    }
    return
  }
  const d = rack.get(u)
  if (!d || u.menu !== 'plays') return
  if (cmd === 'choose' && Object.hasOwn(theme, x)) {
    d.pick = x as Choice
    d.opening = undefined
    d.info = ''
    repaint()
    return
  }
  if (cmd === 'load') {
    chooseFile(u, d, repaint)
    return
  }
  if (['blank', 'adapt', 'try'].includes(cmd)) {
    const game = opening(u, d),
      script =
        cmd === 'blank' ? emptyScript(game.geo.HOME) : d.pick === 'file' ? game.playbook! : pattern(game, d.pick)
    try {
      const pack = compose(game.snapshot(), script, d.view)
      activate(u, pack, cmd === 'try')
      if (cmd !== 'try') revise(u)
      rack.delete(u)
    } catch {
      d.info = '当前副本暂不能用于试演，请检查对局或更换取景。'
      repaint()
    }
  }
}
export function playing(u: Client) {
  return activeRules(u.game)
    .flatMap((v) => targets(u.game, v.r))
    .slice(0, 4)
}

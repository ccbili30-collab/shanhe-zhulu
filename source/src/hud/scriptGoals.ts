import type { Client } from './state'
import { activeRules, atlas, describeAction, describeRule, plate, targets, testProgress } from './scriptMap'
import { activation, location, type Playbook, type Rule, type Gate } from '../game/playbook'
import { pTime, type World } from '../game/world'
import { icon } from './icons'
import { canRetry } from './scriptFile'
import { TICK } from '../game/time'

function progress(w: World, b: Playbook, i: number) {
  const r = b.rules[i],
    a = b.progress[i]
  const out = a.fired >= r.times
  if (out) return '已触发' + (r.times > 1 ? ' × ' + a.fired : '')
  const start = activation(b, i)
  if (start === undefined) return '等待前项'
  const text = (c: Gate) => {
    const { ok, detail } = testProgress(w, c, start)
    return (ok ? '✓ ' : '') + detail
  }
  const live = text(r.when) + (r.also ? (r.either ? ' 或 ' : ' · ') + text(r.also) : '')
  if (a.last && w.tick < a.last + r.gap * TICK)
    return (
      '已触发 ' + a.fired + ' / ' + r.times + '　间隔 ' + Math.ceil((a.last + r.gap * TICK - w.tick) / TICK) + ' 秒'
    )
  if (a.since !== undefined && r.hold)
    return '持续 ' + Math.floor((w.tick - a.since) / TICK) + ' / ' + r.hold + ' 秒'
  return live
}
export function playNotice(u: Client) {
  const w = u.game,
    b = w.playbook!
  const next = activeRules(w)[0]
  const detail = next ? next.r.name + ' · ' + progress(w, b, next.i) : '纪事 ' + b.log.length + ' 条'
  return (
    '<div class="agenda scriptAgenda"><button data-cmd="goal">' +
    icon('ScrollText', 17) +
    '<b>' +
    b.title +
    '</b>' +
    icon('ChevronRight', 15) +
    '</button><button data-cmd="goal"><i></i>' +
    detail +
    '</button></div>'
  )
}
export function objectivePin(w: World, r: Rule) {
  return targets(w, r)[0]?.p ?? location(w, r)
}
export function playGoals(u: Client) {
  const w = u.game,
    b = w.playbook!
  const list = b.rules
    .map((r, i) => {
      const e = b.progress[i],
        done = e.fired === r.times
      if (r.hidden && !e.fired && !w.result) return ''
      const off = activation(b, i) === undefined
      const end = r.outcome.type === 'victory'
      return (
        '<button class="directive ' +
        (done
          ? 'was'
          : off
            ? 'later'
            : r.outcome.type === 'victory'
              ? r.outcome.side === 1
                ? 'win'
                : 'lose'
              : '') +
        '" data-cmd="play:pin.' +
        i +
        '">' +
        '<i>' +
        icon(done ? 'Check' : off ? 'Hourglass' : end ? 'Flag' : 'MapPin', 17) +
        '</i><span><b>' +
        r.name +
        '</b><small>' +
        describeRule(w, r) +
        '</small><small>' +
        describeAction(r.outcome) +
        '</small></span><em>' +
        progress(w, b, i) +
        '</em></button>'
      )
    })
    .join('')
  const stamp = b.log
    .slice()
    .reverse()
    .map((t) => {
      const r = b.rules[t.rule],
        a = r.outcome
      const label =
        a.type === 'army' || a.type === 'move' || a.type === 'grant' || a.type === 'take'
          ? ' · 实到 ' + t.actual
          : ''
      return (
        '<button data-cmd="play:stamp.' +
        b.log.indexOf(t) +
        '"><time>' +
        pTime((t.tick - b.origin) / TICK) +
        '</time>' +
        r.name +
        label +
        '</button>'
      )
    })
    .join('')
  const next = activeRules(w)
  const dots = next
    .flatMap(({ r }) => {
      const pins = targets(w, r)
      if (!pins.length && (r.outcome.type === 'army' || r.outcome.type === 'move')) {
        const a = r.outcome
        return [
          {
            p: a.p,
            r: a.type === 'move' ? a.r : 4,
            name: a.type === 'move' ? '集结处' : '抵达处',
            ink: a.side === 2 ? '#ffa57e' : '#8cffe1',
          },
        ]
      }
      return pins
    })
    .filter((a, i, l) => l.findIndex((t) => t.p.x === a.p.x && t.p.z === a.p.z) === i)
    .slice(0, 6)
  queueMicrotask(() => {
    const map = document.getElementById('missionAtlas') as HTMLCanvasElement
    if (map) plate(map, w, dots, true)
  })
  const kept = !!u.workshop && !u.session
  return (
    '<div class="storyGoals"><div>' +
    atlas('missionAtlas') +
    '<h3>' +
    b.title +
    '</h3><p>' +
    b.intro +
    '</p><small>剧本时长 ' +
    pTime((w.tick - b.origin) / TICK) +
    ' · 点击条目可定位</small></div><section>' +
    '<div class="directives">' +
    (list || '<p>等候军情</p>') +
    '</div>' +
    (stamp
      ? '<details class="dispatchLog"><summary>事件记录 · ' + b.log.length + '</summary>' + stamp + '</details>'
      : '') +
    '</section></div>' +
    '<footer class="playFooter">' +
    (kept ? '<button class="edict" data-cmd="play:edit">' + icon('Feather', 16) + '继续改编</button>' : '') +
    (canRetry(u)
      ? '<button class="edict" data-cmd="play:source">' + icon('Download', 16) + '导出初始剧本</button>'
      : '') +
    (kept && !w.result
      ? '<button class="line bright" data-cmd="play:resume">' + icon('Play', 17) + '继续推演</button>'
      : '<button class="line bright" data-cmd="close">返回</button>') +
    '</footer>'
  )
}

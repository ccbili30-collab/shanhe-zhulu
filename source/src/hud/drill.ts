import { grounds, type Drill } from '../game/drill'
import type { Client } from './state'
import { icon, tip } from './icons'

const compact: Record<Drill['mode'], string> = { foot: '步战', saddle: '轻骑', volley: '合射', field: '会战' }
export function drillStrip(u: Client, el: HTMLElement, d: Drill) {
  if (u.session?.taking) {
    const { at } = u.session.taking
    if (!el.querySelector('.takeBar')) {
      el.dataset.drill = d.mode
      el.innerHTML = `<div class="drillBar lacquer takeBar">
        <span class="duelRank" aria-live="polite"></span>
        <button data-cmd="play" class="startRound"></button>
        <button data-cmd="ride" class="switchRound"></button>
        <button data-cmd="drill:again" aria-label="重试此刻" ${tip('重试此刻', '重新接手相同的士兵，恢复刚才的战况。')}>${icon('RotateCcw', 16)}<span>重试</span></button>
        <button data-cmd="gallery" aria-label="返回慢放" ${tip('返回慢放', '结束这次接手，回到刚才的时间和角度。', 'I')}>${icon('ScanEye', 16)}<b>回慢放</b></button>
        <button data-cmd="tape:return" aria-label="回原局" ${tip('结束试阵', '返回原来的对局。')}>${icon('Undo2', 16)}<span>回原局</span></button>
      </div>`
    }
    const run = el.querySelector<HTMLButtonElement>('.startRound')!
    const label = u.pause ? '开战' : '暂停'
    if (run.dataset.title !== label) {
      run.innerHTML = icon(u.pause ? 'Play' : 'Pause', 15) + '<b>' + label + '</b>'
      run.dataset.title = label
      run.title = label + '（空格）'
      run.setAttribute('aria-label', label)
    }
    const mode = u.follow ? '指挥' : '接手'
    const change = el.querySelector<HTMLButtonElement>('.switchRound')!
    if (change.dataset.title !== mode) {
      change.innerHTML = icon(u.follow ? 'Formation' : 'Swords', 16) + '<b>' + mode + '</b>'
      change.title = u.follow ? '切回指挥（V）' : '接手选中的青军（V）'
      change.setAttribute('aria-label', change.title)
      change.dataset.title = mode
    }
    change.disabled = !d.allies.some((id) => u.game.all.has(id))
    el.querySelector<HTMLElement>('.duelRank')!.title = '接手时刻 ' + (at.frame / 60).toFixed(2) + ' 秒'
  } else if (el.dataset.drill !== d.mode || !el.querySelector('.drillBar') || el.querySelector('.takeBar')) {
    el.dataset.drill = d.mode
    el.innerHTML =
      '<div class="drillBar lacquer">' +
      '<span class="duelRank" aria-live="polite"></span>' +
      Object.entries(grounds)
        .map(
          ([key, name]) =>
            '<button aria-label="' +
            name +
            '" data-short="' +
            compact[key as Drill['mode']] +
            '" data-cmd="drill:' +
            key +
            '" aria-pressed="' +
            (d.mode === key) +
            '" ' +
            tip(name, d.mode === key ? '重新开局。' : '切换到这处试阵。') +
            '>' +
            '<span class="trialLabel">' +
            name +
            '</span></button>',
        )
        .join('') +
      '<button class="galleryLink" data-cmd="gallery" ' +
      tip('校场慢放', '观看普通士兵的预设演练。可旋转镜头、逐帧查看动作。', 'I') +
      '>' +
      icon('ScanEye', 17) +
      '<span>慢放</span></button>' +
      '<button data-cmd="drill:again" aria-label="重新试阵" ' +
      tip('重新试阵', '返回双方最初的位置。') +
      '>' +
      icon('RotateCcw', 16) +
      '</button>' +
      '<button data-cmd="tape:return" ' +
      tip('结束试阵', '回到进场前的原局。') +
      '>' +
      icon('Undo2', 15) +
      '<span>回原局</span></button></div>'
  }
  const alive = (a: number[]) => a.reduce((n, k) => n + Number(u.game.all.has(k)), 0)
  const home = alive(d.allies),
    away = alive(d.rivals)
  const label = el.querySelector('.duelRank')!
  const markup =
    !away || !home
      ? !away && home
        ? '我军得胜'
        : !home && away
          ? '我军退阵'
          : '双方均退'
      : '<b>' + home + '</b> 对 <em>' + away + '</em>'
  if (label.innerHTML !== markup) label.innerHTML = markup
}

import {depart} from '../game/envoys'
import { beginScript, type Script } from '../game/playbook'
import { Game } from '../game/game'
import { entryYaw } from '../game/geography'
import { clamp, N } from '../game/land'
import { validate, type Slot } from './vault'
import type { Client } from './state'
import type { Snapshot } from '../game/world'

const format = 'zhulu-scenario.1'
export type Package = { format: typeof format; slot: Slot }
export function archive(v: unknown): Package {
  const p = v as Package
  if (p?.format !== format) throw Error('请选用「剧本」导出的 JSON 文件')
  const slot = validate(p.slot),
    s = slot.state,
    b = s.playbook
  if (
    !b ||
    b.origin !== s.tick ||
    s.result ||
    !s.options.reveal ||
    slot.experiment ||
    slot.backup ||
    slot.editing ||
    !slot.ready
  )
    throw Error('请使用尚未开始的剧本')
  return { format, slot }
}
export function compose(snapshot: Snapshot, data: Script, camera?: Slot['camera']): Package {
  const state = structuredClone(snapshot),
    g = new Game({}, state)
  const home = g.capital(1)
  if (state.options.mode !== 'free' || !state.options.reveal) throw Error('只能从造境副本导出')
  state.result = undefined
  depart(state)
  state.playbook = beginScript(data, state.tick)
  state.notices = state.notices.filter((n) => !n.text.startsWith('〔剧本〕'))
  const focus =
    g.units.find((e) => e.side === 1 && e.kind === 'liubei') ??
    g.structures.find((e) => e.side === 1 && e.kind === 'hall')
  const view = camera ?? { x: home.x + 0.55, z: home.z + 1.3, yaw: entryYaw(g.geo), tilt: 0.788, size: 19 }
  return archive({
    format,
    slot: {
      title: data.title,
      date: new Date().toISOString(),
      state,
      ready: true,
      groups: Array.from({ length: 10 }, () => []),
      sel: focus ? [focus.id] : [],
      camera: {
        ...view,
        x: clamp(view.x, 0, N - 1),
        z: clamp(view.z, 0, N - 1),
        size: clamp(view.size, 4, 900),
        tilt: clamp(view.tilt, 0.25, 1.55),
      },
    },
  })
}
export function downloadScript(pack: Package) {
  const link = document.createElement('a'),
    blob = new Blob([JSON.stringify(pack)], { type: 'application/json' })
  if (blob.size > 48e6) throw Error('文件超过 48 MB，请缩小剧本规模')
  link.href = URL.createObjectURL(blob)
  link.download = '逐鹿剧本-' + pack.slot.title.replace(/[^\p{L}\p{N}_-]/gu, '') + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 3000)
}
export function activate(u: Client, pack: Package, play: boolean) {
  if (u.net.member || u.session) return
  // Construct and validate before branching. A bad import must leave the
  // original world, workshop and temporary backup untouched.
  const s = archive(pack).slot,
    w = new Game({}, s.state)
  u.edit()
  const ed = u.workshop
  if (!ed) return
  ed.remember(u.game)
  ed.painted.clear()
  ed.changed = true
  u.game = w
  u.lastNotice = undefined
  u.marks = []
  u.hover = 0
  u.viewLead = 0
  u.selected = new Set(s.sel.filter((id) => w.all.has(id)))
  u.groups = structuredClone(s.groups)
  Object.assign(u.lens, s.camera, { goal: s.camera.size, third: false })
  u.stage.onFoot = false
  u.stage.refresh()
  u.speed = 1
  u.fresh = false
  u.cancel()
  if (play) {
    u.leaveEdit()
    u.pause = true
    u.open('goal')
  } else {
    u.beginJournal()
    u.open('none')
  }
}
export function canRetry(u: Client) {
  const src = u.journal.initial
  return (
    !!u.workshop &&
    !u.net.member &&
    !u.session &&
    !!src.playbook &&
    src.playbook.origin === src.tick &&
    !!u.game.playbook
  )
}
export function retry(u: Client) {
  if (!canRetry(u)) return
  const src = u.journal.initial
  activate(u, compose(src, src.playbook!), true)
}

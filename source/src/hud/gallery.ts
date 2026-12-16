import { spec } from '../game/catalog'
import { clamp } from '../game/land'
import { exercises, exerciseKeys, fps, isExercise, type Exercise, type Cue } from '../game/rehearsal'
import { choosePair, type Take } from '../game/takeover'
import { Projector } from '../view/projector'
import { icon, type Icon } from './icons'
import type { Client } from './state'

const seconds = (frame: number) => (frame / fps).toFixed(2)
const rates = [0.125, 0.25, 0.5, 1]
function tool(cmd: string, glyph: Icon, label: string, caption = '') {
  return `<button type="button" data-view="${cmd}" title="${label}" aria-label="${label}">${icon(glyph, 18)}${caption ? '<span>' + caption + '</span>' : ''}</button>`
}
const tabs = exerciseKeys
  .map(
    (mode, i) =>
      `<button type="button" data-scene="${mode}" title="${i + 1}　${exercises[mode].title}">${exercises[mode].name}</button>`,
  )
  .join('')
const markup = `
 <div class="galleryScene" aria-label="轻点士兵跟拍，拖动旋转，滚轮或双指缩放，双击还原镜头"></div>
 <header>
  <div class="galleryName"><i>演</i><b>校场慢放</b></div>
  <nav aria-label="选择演练">${tabs}</nav>
  ${tool('close', 'Undo2', '返回试阵（Esc）', '返回试阵')}
  ${tool('take', 'Swords', '从此处接手青军（T）', '接手青军')}
 </header>
 <div class="galleryDock">
  <section>
   <div class="shotCaption">
    <div><small></small><h1></h1><em></em></div>
    <p></p>
   </div>
   <div class="galleryTools">
    ${tool('focus', 'ScanEye', '跟拍交锋（Q）', '跟拍')}
    ${tool('out', 'ZoomOut', '拉远（−）')}${tool('in', 'ZoomIn', '拉近（+）')}
    ${tool('reset', 'LocateFixed', '还原镜头（C）', '还原')}
    ${tool('depth', 'Aperture', '近景景深（D）')}
    ${tool('audio', 'Volume2', '声音（M）')}
    ${tool('hide', 'Expand', '隐藏界面（H），轻点画面恢复')}
   </div>
  </section>
  <div class="galleryRuler">
   <div class="galleryRail"><i></i><div></div></div>
   <input id="gallerySlider" type="range" min="0" step="1" value="0" aria-label="演练时间轴">
  </div>
  <footer>
   <div class="galleryTransport">
    ${tool('play', 'Pause', '暂停（空格）')}
    ${tool('prev', 'ChevronLeft', '上一帧（←）')}${tool('next', 'ChevronRight', '下一帧（→）')}
    <output for="gallerySlider"></output>
   </div>
   <button data-view="cue" type="button" title="下个动作（Shift + →）">${icon('FastForward', 16)}<span></span></button>
   <div class="galleryRates" role="group" aria-label="播放速度">
    ${rates.map((r) => `<button type="button" data-rate="${r}" aria-label="${r} 倍速">${r === 0.125 ? '⅛' : r === 0.25 ? '¼' : r === 0.5 ? '½' : '1'}×</button>`).join('')}
   </div>
   ${tool('loop', 'Repeat2', '循环播放（L）')}
  </footer>
 </div>`
type Finger = { x: number; y: number }

/** A non-destructive overlay over a parked practice. It borrows the WebGL
 * renderer only while drawing a frame. Camera, clock and controls stay local. */
export class Gallery {
  private root?: HTMLElement
  private movie?: Projector
  private fingers = new Map<number, Finger>()
  private moved = 0
  private seek = true
  private redraw = true
  private rendered = -1
  private playing = true
  private loop = true
  private rate = 0.5
  private position = 0
  private waiting = 0
  private previous?: HTMLElement
  constructor(private u: Client) {}
  get active() {
    return !!this.root
  }
  get frame() {
    return Math.min(this.movie?.tape.last ?? 0, Math.floor(this.position))
  }
  get scene() {
    return this.movie?.mode
  }
  private el<T extends HTMLElement = HTMLElement>(selector: string) {
    return this.root!.querySelector<T>(selector)!
  }
  open(mode: Exercise, close = '') {
    if (this.active || !this.u.session?.drill || this.u.net.member || this.u.workshop?.active) return
    this.previous = document.activeElement instanceof HTMLElement ? document.activeElement : undefined
    const root = (this.root = document.createElement('section'))
    root.id = 'gallery'
    root.setAttribute('role', 'dialog')
    root.setAttribute('aria-modal', 'true')
    root.setAttribute('aria-label', '校场慢放')
    root.tabIndex = -1
    root.innerHTML = markup
    root.addEventListener('click', (event) => this.click(event))
    const slider = this.el<HTMLInputElement>('#gallerySlider')
    slider.addEventListener('input', () => this.jump(slider.valueAsNumber))
    slider.addEventListener('pointerdown', () => this.pause(true))
    slider.addEventListener('change', () => this.jump(slider.valueAsNumber))
    this.bind()
    this.load(mode, close)
    document.getElementById('app')!.inert = true
    document.body.classList.add('watchingGallery')
    document.body.append(root)
    root.focus({ preventScroll: true })
    this.u.stage.refresh()
  }
  restore(at: Take) {
    const m = this.movie
    if (!m || m.mode !== at.scene) return
    if (at.focus) m.watch(at.frame, at.focus)
    m.zoom = at.zoom
    m.azimuth = at.azimuth
    m.elevation = at.elevation
    this.caption()
    this.jump(at.frame)
  }
  private take() {
    const m = this.movie!
    const focus = m.focus?.id
    const pair = choosePair(m.tape, this.frame, focus)
    const pick = pair ?? choosePair(m.tape, 0, focus)
    if (!pick) return
    const { mode: scene, zoom, azimuth, elevation } = m
    const at: Take = {
      scene,
      frame: pair ? this.frame : 0,
      actor: pick.actor,
      target: pick.target,
      focus,
      zoom,
      azimuth,
      elevation,
    }
    if (this.u.enterExercise(at)) this.close()
  }
  close() {
    if (!this.root) return
    this.root.remove()
    this.movie = undefined
    this.root = undefined
    this.fingers.clear()
    document.body.classList.remove('watchingGallery')
    document.getElementById('app')!.inert = false
    this.u.stage.refresh()
    this.u.stage.resetMotion()
    this.u.sound.combat(this.u.game, this.u.lens, true)
    this.u.dirty++
    if (this.previous?.isConnected) this.previous.focus({ preventScroll: true })
    this.previous = undefined
  }
  private load(mode: Exercise, close = '') {
    this.movie = new Projector(mode)
    if (close === '1') this.movie.watch(0)
    else if (close) {
      const e = this.movie.tape.frames[0].units.find((e) => e.kind === close)
      if (e) this.movie.watch(0, e.id)
    }
    this.position = this.waiting = 0
    this.seek = this.redraw = true
    this.rendered = -1
    this.playing = true
    this.caption()
    this.buttons()
    this.readout()
  }
  private caption() {
    const movie = this.movie!,
      mode = movie.mode,
      info = exercises[mode],
      tape = movie.tape
    const lock = movie.focus
    const ctl = this.el<HTMLButtonElement>('[data-view=focus]')
    ctl.setAttribute('aria-pressed', String(!!lock))
    ctl.title = lock ? '返回全景（Q）' : '跟拍交锋（Q）'
    ctl.setAttribute('aria-label', ctl.title)
    ctl.querySelector('span')!.textContent = lock ? '全景' : '跟拍'
    this.root!.classList.toggle('following', !!lock)
    this.root!.dataset.exercise = mode
    for (const el of this.root!.querySelectorAll<HTMLButtonElement>('[data-scene]'))
      el.setAttribute('aria-pressed', String(el.dataset.scene === mode))
    const num = exerciseKeys.indexOf(mode) + 1
    this.el('.shotCaption small').textContent = '0' + num
    this.el('.shotCaption h1').textContent = lock
      ? (lock.side === 1 ? '青军' : '赤军') + ' · ' + spec[lock.kind].name
      : info.title
    this.el('.shotCaption p').textContent = lock
      ? '时间轴标记此人的动作，轻点另一名士兵换人'
      : info.note + (mode === 'field' || mode === 'volley' ? '　·　点选士兵跟拍' : '')
    this.el<HTMLInputElement>('#gallerySlider').max = String(tape.last)
    this.el('.galleryRail div').innerHTML = movie.cues
      .map((c) => `<span class="priority-${c.priority}" style="left:${(100 * c.frame) / tape.last}%"></span>`)
      .join('')
  }
  private pause(held: boolean) {
    this.playing = !held
    if (this.playing && this.frame === this.movie!.tape.last) this.jump(0, true)
    this.buttons()
  }
  private jump(n: number, play = false) {
    this.position = clamp(n, 0, this.movie!.tape.last)
    this.waiting = 0
    this.seek = this.redraw = true
    this.playing = play
    this.buttons()
    this.readout()
  }
  private nearest(backwards = false): Cue | undefined {
    const cues = this.movie!.cues
    if (backwards) return cues.filter((c) => c.frame < this.frame).at(-1) ?? cues.at(-1)
    return cues.find((c) => c.frame > this.frame) ?? cues[0]
  }
  private gotoCue(back = false) {
    const cu = this.nearest(back)
    if (cu) this.jump(cu.frame)
  }
  private buttons() {
    const set = (cmd: string, mark: Icon, caption: string) => {
      const b = this.el('[data-view="' + cmd + '"]')
      if (b.dataset.glyph !== mark) {
        b.dataset.glyph = mark
        b.innerHTML = icon(mark, cmd === 'play' ? 21 : 18)
      }
      b.title = caption
      b.setAttribute('aria-label', caption)
    }
    set('play', this.playing ? 'Pause' : 'Play', this.playing ? '暂停（空格）' : '播放（空格）')
    set('audio', this.u.sound.enabled ? 'Volume2' : 'VolumeX', this.u.sound.enabled ? '静音（M）' : '开启声音（M）')
    const depth = this.el<HTMLButtonElement>('[data-view=depth]')
    const on = this.u.stage.aperture.enabled
    depth.disabled = !this.u.stage.quality
    depth.setAttribute('aria-pressed', String(on && !depth.disabled))
    depth.title = depth.disabled ? '流畅画质下停用景深' : (on ? '关闭' : '开启') + '近景景深（D）'
    depth.setAttribute('aria-label', depth.title)
    this.el('[data-view=loop]').setAttribute('aria-pressed', String(this.loop))
    for (const b of this.root!.querySelectorAll<HTMLButtonElement>('[data-rate]'))
      b.setAttribute('aria-pressed', String(Number(b.dataset.rate) === this.rate))
  }
  private readout() {
    const n = this.frame,
      t = this.movie!.tape
    const slider = this.el<HTMLInputElement>('#gallerySlider')
    const pilot = choosePair(t, n, this.movie!.focus?.id)
    const take = this.el<HTMLButtonElement>('[data-view=take]')
    const name = pilot ? '接手青军' : '从头接手'
    const hint = pilot ? '从此刻接手青军' + spec[pilot.kind].name + '（T）' : '交锋已结束，从开场接手青军（T）'
    if (take.title !== hint) {
      take.title = hint
      take.setAttribute('aria-label', hint)
      take.querySelector('span')!.textContent = name
    }
    slider.value = String(n)
    slider.setAttribute('aria-valuetext', seconds(n) + ' 秒，第 ' + (n + 1) + ' 帧')
    this.el('.galleryRail i').style.width = (100 * n) / t.last + '%'
    this.el('output').innerHTML = `<b>${seconds(n)}</b> / ${seconds(t.last)} s <small>第 ${n + 1} 帧</small>`
    this.el<HTMLButtonElement>('[data-view=prev]').disabled = n === 0
    this.el<HTMLButtonElement>('[data-view=next]').disabled = n === t.last
    const cue = this.nearest()
    this.el('[data-view=cue] span').textContent = cue ? '跳至' + cue.label : '暂无交锋'
    const current = this.movie!.cues.filter((c) => c.frame <= n && n - c.frame < 12).at(-1)
    this.el<HTMLButtonElement>('[data-view=cue]').disabled = !cue
    this.el('.shotCaption em').textContent =
      current?.label ?? (n >= (this.movie!.focus?.exit ?? Infinity) ? '已退阵' : '')
  }
  private click(ev: MouseEvent) {
    const btn = (ev.target as Element).closest('button')
    if (!btn) return
    if (isExercise(btn.dataset.scene)) {
      this.load(btn.dataset.scene)
      return
    }
    if (btn.dataset.rate) {
      this.rate = Number(btn.dataset.rate)
      this.buttons()
      return
    }
    if (btn.dataset.view) this.command(btn.dataset.view)
  }
  private command(cmd: string) {
    const m = this.movie!
    switch (cmd) {
      case 'take':
        return this.take()
      case 'close':
        this.close()
        return
      case 'play':
        this.pause(this.playing)
        return
      case 'prev':
        this.jump(this.frame - 1)
        return
      case 'next':
        this.jump(this.frame + 1)
        return
      case 'cue':
        this.gotoCue()
        return
      case 'loop':
        this.loop = !this.loop
        this.buttons()
        return
      case 'depth':
        if (!this.u.stage.quality) return
        this.u.stage.aperture.enabled = !this.u.stage.aperture.enabled
        this.u.prefs(true)
        this.buttons()
        break
      case 'audio':
        this.u.sound.toggle()
        this.u.sound.unlock()
        this.u.prefs(true)
        this.buttons()
        return
      case 'focus':
        if (!m.focus) {
          m.watch(this.frame)
          this.caption()
          this.readout()
          break
        }
      // A second press restores the original shot at the same instant.
      case 'reset':
        m.reset()
        this.caption()
        this.readout()
        break
      case 'in':
        m.scale(0.824)
        break
      case 'out':
        m.scale(1.214)
        break
      case 'hide':
        this.root!.classList.toggle('clean')
        this.root!.focus()
        break
    }
    this.redraw = true
  }
  key(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const key = e.code
    if (key === 'Tab' || key === 'Enter') return
    e.preventDefault()
    if (e.repeat && !['ArrowLeft', 'ArrowRight', 'Minus', 'Equal'].includes(key)) return
    const which = Number(key.slice(-1)) - 1
    if (key.startsWith('Digit') && exerciseKeys[which]) return this.load(exerciseKeys[which])
    if (key === 'Home' || key === 'End') return this.jump(key === 'Home' ? 0 : this.movie!.tape.last)
    if (e.shiftKey && (key === 'ArrowLeft' || key === 'ArrowRight')) return this.gotoCue(key === 'ArrowLeft')
    const bindings: Record<string, string> = {
      KeyT: 'take',
      Escape: 'close',
      Space: 'play',
      KeyD: 'depth',
      KeyM: 'audio',
      KeyL: 'loop',
      ArrowLeft: 'prev',
      ArrowRight: 'next',
      KeyH: 'hide',
      KeyC: 'reset',
      KeyQ: 'focus',
      Minus: 'out',
      Equal: 'in',
    }
    if (bindings[key]) this.command(bindings[key])
  }
  private bind() {
    const stage = this.el('.galleryScene')
    stage.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        this.movie!.scale(Math.exp(clamp(e.deltaY * 0.0012, -0.37, 0.37)))
        this.redraw = true
      },
      { passive: false },
    )
    stage.addEventListener('dblclick', () => this.command('reset'))
    stage.addEventListener('pointerdown', (e) => {
      if (!this.fingers.size) this.moved = 0
      else this.moved = Infinity
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      stage.setPointerCapture(e.pointerId)
    })
    stage.addEventListener('pointermove', (e) => {
      const d = this.fingers.get(e.pointerId)
      if (!d) return
      const dx = e.clientX - d.x,
        dy = e.clientY - d.y
      this.moved += Math.abs(dx) + Math.abs(dy)
      if (this.fingers.size === 1) this.movie!.orbit(dx, dy)
      else {
        const other = [...this.fingers.values()].find((v) => v !== d)!
        const span = Math.hypot(other.x - e.clientX, other.y - e.clientY)
        if (span > 12) this.movie!.scale(Math.hypot(other.x - d.x, other.y - d.y) / span)
      }
      d.x = e.clientX
      d.y = e.clientY
      this.redraw = true
    })
    stage.addEventListener('pointerup', (e) => {
      if (!this.fingers.delete(e.pointerId)) return
      if (this.moved >= 6 || this.fingers.size || e.button !== 0) return
      if (this.root!.classList.contains('clean')) return this.command('hide')
      if (this.movie?.select(e.clientX, e.clientY, (id) => this.u.stage.paint.clearance.obscured(id))) {
        this.caption()
        this.readout()
        this.redraw = true
      }
    })
    stage.addEventListener('lostpointercapture', (e) => this.fingers.delete(e.pointerId))
    stage.addEventListener('pointercancel', (e) => this.fingers.delete(e.pointerId))
  }
  show(dt: number) {
    if (!this.movie || document.hidden) return
    const m = this.movie,
      u = this.u
    if (this.playing && !this.seek) {
      this.position = Math.min(this.position + dt * fps * this.rate, m.tape.last)
      if (this.frame === m.tape.last) {
        this.waiting += dt
        if (!this.loop) this.pause(true)
        else if (this.waiting > 0.57) this.jump(0, true)
      }
    }
    if (
      !this.redraw &&
      this.frame === this.rendered &&
      m.lens.width === u.lens.width &&
      m.lens.height === u.lens.height
    )
      return
    const silent = this.seek || !this.playing
    const sound = m.draw(u.stage, this.frame, silent)
    u.sound.combat(m.tape.board, m.lens, silent)
    if (!silent) u.sound.footfalls(sound, m.lens)
    if (this.rendered !== this.frame) this.readout()
    this.rendered = this.frame
    this.redraw = this.seek = false
  }
}

import { Lens } from './camera'
import { clamp, mix } from '../game/land'
import { fps, Rehearsal, subframes, type Exercise } from '../game/rehearsal'
import type { Stage } from './scene'
import type { Footfall } from './footfall'

import { followActor, pickActor, recommend, type Framing as Shot, type Spotlight } from './spotlight'
const none = new Set<number>()
const shorter = (x: number) => Math.atan2(Math.sin(x), Math.cos(x))

/** Follow the two participants on a continuous side of the action axis.
 * Bake the camera path at a fixed rate, not at the monitor refresh rate.
 * Dragging adds an orbit without changing the two units being followed. */
function shots(tape: Rehearsal) {
  const result: Shot[] = []
  let look = 0
  const { mode } = tape
  for (let frame = 0; frame <= tape.last; frame++) {
    let x = tape.x,
      z = tape.z
    const h = frame / tape.last
    const f = h * h * (3 - 2 * h)
    switch (mode) {
      case 'flank': {
        result.push({
          x: x - 0.103 * (1 - f),
          z,
          yaw: -0.253 + 0.448 * f,
          pitch: 0.193 + 0.135 * f,
          width: 4.69,
          height: 2.87,
          lift: 0.531,
        })
        break
      }
      case 'brace': {
        const v = clamp((frame - 9) / 52, 0, 1)
        const move = v * v * (3 - 2 * v)
        result.push({
          x: x + 0.97 * move,
          z,
          yaw: 0.27 - 0.514 * f,
          pitch: 0.193 + 0.147 * f,
          height: 3.34 - 0.72 * move,
          width: 4.54 - 0.92 * move,
        })
        break
      }
      case 'clash':
      case 'foot':
      case 'side': {
        const hand = mode === 'foot'
        const wheel = mode === 'clash'
        const shot = tape.frames[Math.floor(frame / subframes)]
        const [a, b] = shot.units
        const phase = (frame % subframes) / subframes
        const ax = mix(a.previous.x, a.x, phase),
          az = mix(a.previous.z, a.z, phase)
        const bx = mix(b.previous.x, b.x, phase),
          bz = mix(b.previous.z, b.z, phase)
        const span = Math.hypot(ax - bx, az - bz)
        const facing = Math.atan2(bx - ax, bz - az) - Math.PI / 2
        look += shorter(facing - look) * (1 - Math.exp(-9 / fps))
        const yaw = look + (hand ? 0.34 - 0.51 * f : -0.19 + 0.41 * f)
        const pitch = hand ? 0.181 + 0.135 * f : 0.344 - 0.153 * f
        result.push({
          x: (ax + bx) * 0.5,
          z: (az + bz) * 0.5,
          yaw,
          pitch,
          height: 2.33 + 0.314 * Math.max(0, span - 1) + (hand ? 0 : 0.22),
          // The return arc sweeps out behind the left actor. Leave room
          // in portrait, and keep the raised tip below the scene strip.
          width: span + (wheel ? 2.39 : 1.65),
          lift: wheel ? 0.621 : undefined,
        })
        break
      }
      case 'bow':
        result.push({
          x,
          z,
          yaw: -0.32 + 0.47 * f,
          pitch: 0.157 + 0.104 * f,
          height: 3.08 - 0.127 * f,
          width: 5.24,
        })
        break
      case 'saddle': {
        const near = clamp(frame / (fps * 1.2), 0, 1)
        result.push({
          x,
          z: z + 0.28,
          yaw: 0.5 - 0.76 * f,
          pitch: 0.392 - 0.095 * f,
          height: 5.83 - 1.11 * near,
          width: 8.52 - 3.21 * near,
        })
        break
      }
      case 'volley':
        result.push({
          x,
          z: z + 0.19,
          yaw: 0.48 - 0.86 * f,
          pitch: 0.54 - 0.19 * f,
          height: 6.03 - 1.04 * f,
          width: 8.44,
        })
        break
      case 'field':
        result.push({
          x,
          z: z - 0.19,
          yaw: 0.37 + 0.44 * f,
          pitch: 0.853 + 0.093 * f,
          height: 18.48 - 3.05 * f,
          width: 21.12 - 2.64 * f,
        })
        break
    }
  }
  return result
}

export class Projector {
  readonly tape: Rehearsal
  readonly lens = new Lens()
  readonly path: Shot[]
  private displayed = -1
  private sounds: Footfall[] = []
  azimuth = 0
  elevation = 0
  zoom = 1
  constructor(readonly mode: Exercise) {
    this.tape = new Rehearsal(mode)
    this.lens.gallery = true
    this.path = shots(this.tape)
  }
  focus?: Spotlight
  get cues() {
    return this.focus?.cues ?? this.tape.cues
  }
  watch(frame: number, id = recommend(this.tape, frame)) {
    const shot = followActor(this.tape, id)
    if (!shot) return false
    this.reset()
    this.focus = shot
    return true
  }
  select(x: number, y: number, skip?: (id: number) => boolean) {
    const id = pickActor(this.tape, this.lens, this.displayed, x, y, skip)
    if (!id || id === this.focus?.id) return false
    return this.watch(this.displayed, id)
  }
  reset() {
    this.focus = undefined
    this.azimuth = this.elevation = 0
    this.zoom = 1
  }
  orbit(dx: number, dy: number) {
    this.azimuth = shorter(this.azimuth - dx * 0.0062)
    this.elevation = clamp(this.elevation + dy * 0.0047, -0.85, 1.32)
  }
  scale(factor: number) {
    this.zoom = clamp(this.zoom * factor, 0.43, 1.86)
  }
  private setup(frame: number, width: number, height: number) {
    const l = this.lens
    if (l.width !== width || l.height !== height) l.resize(width, height)
    const s = (this.focus?.path ?? this.path)[frame]
    l.framing = s.lift
    const aspect = width / height
    l.x = s.x
    l.z = s.z
    l.yaw = s.yaw + this.azimuth
    l.pitch = l.tilt = clamp(s.pitch + this.elevation, 0.105, 1.47)
    const short = height < 490 ? 1.16 : 1
    l.size = l.goal = clamp(Math.max(s.height * short, s.width / aspect) * this.zoom, 1.77, 76)
  }
  draw(stage: Stage, frame: number, silent = false) {
    const match = this.tape.board
    const old = stage.lens,
      clock = stage.time
    const l = this.lens
    this.setup(frame, old.width, old.height)
    stage.lens = l
    const sounds = this.sounds
    sounds.length = 0
    try {
      if (frame < this.displayed || this.displayed < 0) {
        stage.resetMotion()
        this.displayed = -1
      }
      // Walk through all skipped samples in memory. In particular a seek
      // landing on the first frame of a dismount retains the preceding pose.
      for (let i = this.displayed + 1; i < frame; i++) {
        stage.prime(match, this.tape.setFrame(i))
        if (!silent) sounds.push(...stage.effects.tracks.landed)
      }
      const alpha = this.tape.setFrame(frame)
      stage.time = 2 + frame / fps
      const shot = this.focus
      stage.draw(match, 0, alpha, none, 0, [], undefined, shot?.id, shot?.path[frame].foe)
      if (!silent) sounds.push(...stage.effects.tracks.landed)
      this.displayed = frame
    } finally {
      stage.lens = old
      stage.time = clock
    }
    return sounds
  }
}

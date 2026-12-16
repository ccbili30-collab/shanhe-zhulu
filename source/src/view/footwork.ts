import type { Occupation } from './occupation'
import { archer, spec, type Unit } from '../game/catalog'
import { clamp } from '../game/land'
import type { Entity } from '../game/world'
import { TICK, windup } from '../game/time'
import { frame } from './poseTexture'
import { cycles, type StepClip } from './stepCycles'
import { twoHands } from './kit'

type Burst = NonNullable<Entity['rhythm']>['burst']
export type PosePair = { first: number; second: number; weight: number }
export type Layer = PosePair & { strength: number }
type Bearing = ReturnType<typeof sidelong>
export type Jolt = 'Left' | 'Right' | 'Forward' | 'Back'
export type FootPose = {
  jolt?: Jolt
  yaw: number
  incline?: number
  deflected?: boolean
  take?: 'vault' | 'wheel'
  brace?: { row: number; weight: number }
  slide?: number
  loft?: boolean
  compact?: number
  lift?: number
  span?: number
  task?: Occupation
  legs?: Layer
  burst?: Burst
  bearing?: Bearing
}
type State = {
  time: number
  distance: number
  yaw: number
  phase: number
  weight: number
  step: StepClip
  last?: StepClip
  since: number
  ride: boolean
  burst?: Burst
  bearing?: Bearing
}
const wrap = (x: number) => x - Math.floor(x)
const ease = (x: number) => x * x * (3 - 2 * x)
export function stepFrame(key: StepClip, phase: number) {
  const cycle = cycles[key]
  return frame(key, wrap(phase + cycle.left))
}
export function sidelong(angle: number) {
  const forward = Math.cos(angle)
  if (forward < -0.68) return 'back'
  if (forward > 0.68) return 'forward'
  return Math.sin(angle) > 0 ? 'left' : 'right'
}
export function travelClip(k: Unit, e: Entity, steered: boolean, slow: boolean): StepClip {
  if (archer(k)) return k === 'ranger' ? 'rangerRun' : 'runBow'
  const long = twoHands(k)
  if (steered && e.walking) {
    const angle = Math.atan2(e.x - e.previous.x, e.z - e.previous.z) - e.angle
    switch (sidelong(angle)) {
      case 'left':
        return long ? 'longStrafeL' : 'sidestepL'
      case 'right':
        return long ? 'longStrafeR' : 'sidestepR'
      case 'back':
        return long ? 'longBack' : 'retreat'
    }
  }
  if (slow) return long ? 'longWalk' : e.id % 3 ? 'walk' : 'march'
  return long ? 'longRun' : e.id % 2 ? 'run' : 'rush'
}
// Turn by the short arc, measured in game time. When an action starts the
// body must reach the target bearing by its contact frame, even at 0.5x.
function facing(state: State, e: Entity, k: Unit, alpha: number, delta: number) {
  const target = e.angle
  if (!delta || state.yaw === target) return state.yaw
  const error = Math.atan2(Math.sin(target - state.yaw), Math.cos(target - state.yaw))
  const timeLeft = windup - (Math.round(spec[k].interval * TICK) - e.cool + alpha)
  let response = 1 - Math.exp(-(state.ride ? 1.72 : 2.36) * delta)
  if (e.cool > 0 && timeLeft >= -0.4 && timeLeft <= windup) {
    response = Math.max(response, delta / (delta + Math.max(0, timeLeft - 0.12)))
  }
  return Math.abs(error) < 0.003 ? target : state.yaw + error * response
}
/** Stage-local memory for just the visible articulated models. Walking
 * distance, facing and gestures remain owned by the fixed-rate game. */
export class Footwork {
  private states = new WeakMap<Entity, State>()
  sample(
    e: Entity,
    k: Unit,
    tick: number,
    alpha: number,
    advance: number,
    scale: number,
    ride: boolean,
    steered: boolean,
  ): FootPose {
    const time = tick + alpha
    const distance = e.step - advance * (1 - alpha)
    let state = this.states.get(e)
    if (state && (state.time > time || time - state.time > 3.5 || state.ride !== ride)) state = undefined
    const moving = e.walking && advance > 0.002
    const slow = (advance * TICK) / scale < (state && cycles[state.step].distance < 0.8 ? 1.46 : 1.15)
    const clip = ride || !moving ? (state?.step ?? 'run') : travelClip(k, e, steered, slow)
    const span = cycles[clip].distance * scale
    if (!state) {
      state = {
        time,
        yaw: e.angle,
        distance,
        step: clip,
        phase: wrap(distance / span + e.id * 0.17249),
        weight: +moving,
        since: time - 4,
        ride,
      }
      this.states.set(e, state)
    }
    const dt = time - state.time
    state.time = time
    const yaw = (state.yaw = facing(state, e, k, alpha, dt))
    const dash = e.rhythm?.burst
    // The last substep has already cleared the game-side burst. Keep
    // only its finishing pose until interpolation reaches the destination.
    if (dash) {
      // Lock the direction at take-off. The tracked opponent can move
      // through a quadrant midway through the same dodge.
      if (state.burst?.until !== dash.until) state.bearing = sidelong(dash.yaw - e.angle)
      state.burst = dash
    } else if (state.burst?.until !== tick || !e.walking) {
      state.burst = undefined
      state.bearing = undefined
    }
    const { burst, bearing } = state
    if (ride) return { yaw, burst, bearing }
    if (dt > 0) {
      if (moving) state.phase = wrap(state.phase + Math.max(0, distance - state.distance) / span)
      if (clip !== state.step) {
        state.last = state.weight > 0.42 ? state.step : undefined
        state.since = time
        state.step = clip
      }
      state.distance = distance
      state.weight = clamp(state.weight + (moving ? dt : -dt * 0.73), 0, 1)
    }
    if (!state.weight) return { yaw, burst, bearing }
    const strength = ease(state.weight)
    const second = stepFrame(clip, state.phase)
    if (state.last && time - state.since < 1.27 && strength > 0.985) {
      const first = stepFrame(state.last, state.phase)
      return { yaw, burst, bearing, legs: { first, second, weight: ease((time - state.since) / 1.27), strength } }
    }
    state.last = undefined
    return { yaw, burst, bearing, legs: { first: second, second, weight: 0, strength } }
  }
}

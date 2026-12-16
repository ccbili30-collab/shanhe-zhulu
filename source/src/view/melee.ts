import { archer, spec, type Unit } from '../game/catalog'
import type { Entity } from '../game/world'
import { TICK, windup } from '../game/time'
import { sidelong, travelClip, type FootPose, type PosePair, type Layer } from './footwork'
import { stepTilt } from './trace'
import { twoHands } from './kit'
import { frame, clips, type Clip } from './poseTexture'

const fract = (v: number) => v - Math.floor(v)
function smooth(x: number) {
  const v = Math.max(0, Math.min(1, x))
  return v * v * (3 - 2 * v)
}
const peak = {
  wheel: 22 / 72,
  vault: 22.8 / 40,
  cut: 0.396,
  chop: 0.555,
  sweep: 0.19,
  thrust: 0.245,
  arc: 0.39,
  reach: 0.25,
  heavy: 0.51,
  press: 0.19,
  blessing: 0.4,
}
const drawn = {
  wheel: 19 / 72,
  vault: 20 / 40,
  cut: 0.315,
  chop: 0.483,
  sweep: 0.144,
  thrust: 0.197,
  arc: 0.3,
  reach: 0.17,
  heavy: 0.401,
  press: 0.111,
  blessing: 0.283,
}
export type ActionClip = keyof typeof peak
export const tucked: Partial<Record<ActionClip, Clip>> = {
  cut: 'nearCut',
  chop: 'nearChop',
  sweep: 'nearSweep',
  thrust: 'nearThrust',
}
export const raised: Partial<Record<ActionClip, Clip>> = {
  cut: 'highCut',
  chop: 'highChop',
  sweep: 'highSweep',
  thrust: 'highThrust',
}
const short: ActionClip[] = ['cut', 'chop', 'sweep', 'thrust', 'cut', 'sweep', 'chop']
const long: ActionClip[] = ['reach', 'arc', 'heavy', 'reach', 'arc', 'reach', 'heavy']
const dash = { forward: 'dodge', back: 'evade', left: 'dashL', right: 'dashR' } as const
const wideDash = { forward: 'longDodge', back: 'longEvade', left: 'longDashL', right: 'longDashR' } as const
export const contact = windup
export const looseTime = windup
export function chooseClip(k: Unit, id: number, at: number): ActionClip {
  if (k === 'liang' || k === 'shao' || k === 'healer') return 'blessing'
  const i = (id * 193 + Math.max(0, at) * 17) % 7
  return (twoHands(k) ? long : short)[i]
}
// Sample the approach to each authored contact in the opposite direction.
// Different trajectories travel different distances in the same time.
// A short settling movement at the shoulder keeps this from being a simple
// time reversal, then the existing travel and guard layers take over.
const recoil: Record<ActionClip, number> = {
  wheel: 0.28,
  vault: 0.27,
  cut: 0.298,
  chop: 0.38,
  sweep: 0.36,
  thrust: 0.617,
  arc: 0.327,
  reach: 0.594,
  heavy: 0.163,
  press: 0.29,
  blessing: 0,
}
export function swing(clip: ActionClip, elapsed: number, deflected = false) {
  // Allow for the quite different amounts of anticipation and follow-through
  // in the source clips. Each reaches its point of contact at the same time.
  const hit = peak[clip]
  const t = elapsed - contact
  const recovery = clip === 'heavy' ? 6.7 : clip === 'thrust' ? 5.7 : 5.3
  const hinge = drawn[clip]
  if (deflected && t > 0 && recoil[clip]) {
    const travel = smooth((t - 0.085) / 1.31) * (1 - 0.14 * smooth((t - 1.4) / 0.91))
    const u = hit - ((hit - hinge) * recoil[clip] * travel) / 0.89
    const blend = smooth((5.44 - t) / 3.74)
    const response = smooth((1.7 - t) / 0.58)
    return { clip, u, blend, response }
  }
  if (clip === 'wheel' || clip === 'vault') {
    // The timing of the exchange is shared with ordinary swings. Spend
    // the extra time on the landing or turn after the impact, before the
    // next order. Never crossfade a backward-facing pose with a flinch.
    const spin = clip === 'wheel'
    const from = spin ? 9 / 72 : 2 / 40
    const until = spin ? 42 / 72 : 1
    const tail = spin ? 7.17 : 5.76
    const s = elapsed / contact
    const u = t < 0 ? from + (hit - from) * s * (1.46 - 0.46 * s) : hit + (until - hit) * Math.min(1, t / tail)
    const blend = smooth(elapsed / 0.54) * smooth((tail - t) / (spin ? 1.72 : 1.93))
    return { clip, u, blend, response: 0 }
  }
  const u =
    t < -0.89
      ? hinge * (1 - (1 - elapsed / (contact - 0.89)) ** 2)
      : t < 0
        ? hit + ((hit - hinge) * t) / 0.89
        : hit + (1 - hit) * Math.min(1, t / recovery) * (0.51 + 0.49 * smooth(t / 1.6))
  const blend = smooth(elapsed / 0.84) * smooth((recovery - t) / 2.1)
  // Spend the second blend weight on recoil only while the attack has
  // full weight. Ease it away before blending back to the travel pose.
  const response = smooth((elapsed - 0.84) / 0.55) * smooth((recovery - t - 2.1) / 0.81)
  return { clip, u, blend, response }
}
export type PoseMix = PosePair & { slide?: number; pitch?: number; legs?: Layer; overlay?: Layer }
const single = (first: number): PoseMix => ({ first, second: first, weight: 0 })
function merge(first: number, second: number, weight: number): PoseMix {
  if (weight >= 0.9999) return single(second)
  if (weight < 0.0001) return single(first)
  return { first, second, weight }
}
// Keep a single interpolation for the usual two poses. During an overlap
// the other pair carries the transition independently, so the start of a
// guard cannot erase the hand motion already in progress.
function toward(a: PoseMix, row: number, strength: number): PoseMix {
  if (strength <= 0.0001) return a
  if (strength >= 0.9999) return single(row)
  if (a.overlay) {
    // A second gesture can start before the first one has completely
    // covered the two locomotion rows. Keep both gestures in the upper
    // pair, and preserve the contribution of every row in the crossfade.
    const sum = strength + (1 - strength) * a.overlay.strength
    return {
      first: a.first,
      second: a.second,
      weight: a.weight,
      overlay: {
        first: a.overlay.first,
        second: row,
        weight: strength / sum,
        strength: sum,
      },
    }
  }
  if (!a.weight) return merge(a.first, row, strength)
  return {
    first: a.first,
    second: a.second,
    weight: a.weight,
    overlay: { first: row, second: row, weight: 0, strength },
  }
}
function defending(base: PosePair, long: boolean, left: number, parry: number) {
  const age = 12 - left
  const cover = loop(long ? 'longCover' : 'cover', Math.max(0, age - 2.06) * 0.1)
  const lifted = age < 2.06 ? frame(long ? 'longRaise' : 'raise', age / 2.06) : cover
  const ordinary = smooth(age * 1.57) * smooth(left * 0.95)
  if (parry < 0 || parry >= 5.55) return toward(base, lifted, ordinary)
  const react = frame(long ? 'longDeflect' : 'deflect', parry / 5.55)
  if (age < 0.64) return toward(base, react, ordinary)
  return merge(lifted, react, smooth(parry * 2.1) * smooth((5.55 - parry) * 1.42))
}
const loop = (clip: Clip, t: number) => frame(clip, fract(t / clips[clip].seconds))
export function motion(
  e: Entity,
  k: Unit,
  w: number,
  alpha: number,
  phase: number,
  ride: boolean,
  drive?: FootPose,
): PoseMix {
  const pose = body(e, k, w, alpha, phase, ride, drive)
  // An upper-body action must not stop the running cycle. Plain walking
  // already has the correct legs, so avoid a second read in the shader.
  const feet = drive?.legs
  if (
    feet &&
    feet !== pose &&
    !ride &&
    !drive.burst &&
    // These two turns use the authored legs. The action already blends
    // in and out of the current travel pair above and below the waist.
    !drive.take &&
    !e.rhythm?.burst &&
    (pose.overlay || pose.second !== feet.second)
  )
    pose.legs = feet
  if (drive?.incline || drive?.deflected || drive?.slide) {
    const elapsed = Math.round(spec[k].interval * TICK) - e.cool + alpha
    // Lean into contact, then settle upright during the follow-through.
    // Compute from elapsed time so trail samples behind this frame agree.
    const weight = smooth((elapsed + 0.03) / 1.86) * smooth((5.9 - elapsed) / 3.44)
    const t = elapsed - contact
    const up = drive.deflected ? smooth(t / 1.06) * smooth((4.11 - t) / 2.83) : 0
    const dip = drive.deflected ? smooth((t - 2.55) / 1.52) * smooth((5.29 - t) / 1.22) : 0
    let lean = drive.incline ?? 0
    if (lean && drive.span && pose.legs && !drive.burst && t > -0.97 && t < 1.55) {
      const correction = stepTilt(pose, lean, drive.span) * smooth((t + 0.97) / 0.91) * smooth((1.55 - t) / 1.43)
      lean = Math.max(-0.53, Math.min(0.51, lean + correction))
    }
    const pitch = lean * weight * (1 - 0.55 * up) - (ride ? 0.101 : 0.172) * up + 0.042 * dip
    const slide = (drive.slide ?? 0) * smooth(elapsed / 1.61) * smooth((4.89 - t) / 2.24)
    if (pitch || slide) return { ...pose, pitch, slide }
  }
  return pose
}
function body(
  e: Entity,
  k: Unit,
  w: number,
  alpha: number,
  phase: number,
  ride: boolean,
  drive?: FootPose,
): PoseMix {
  const t = w - 1 + alpha,
    r = e.rhythm
  const clock = t / TICK + e.id * 0.567
  const bow = archer(k),
    long = twoHands(k)
  const ranger = k === 'ranger'
  const rest = ranger
    ? frame('rangerHold', 0.65 + 0.31 * Math.sin(clock * 2.6))
    : loop(bow ? 'bow' : long ? 'ready' : e.id % 3 ? 'rest' : 'idle', clock * 0.85)
  const feet = drive?.legs
  const gait = feet
    ? feet.weight < 0.5
      ? feet.first
      : feet.second
    : frame(travelClip(k, e, false, false), fract(phase / (2 * Math.PI)))
  const base = !ride && (feet ? feet.strength > 0.5 : e.walking && !drive) ? gait : rest
  let travel: PoseMix | undefined =
    !ride && feet ? (feet.strength < 0.999 ? merge(rest, gait, feet.strength) : feet) : undefined
  const brace = drive?.brace
  if (brace) travel = toward(travel ?? single(base), brace.row, brace.weight)
  const job = drive?.task
  if (job?.row !== undefined && job.weight > 0) travel = toward(travel ?? single(base), job.row, job.weight)
  const transition = (row: number, weight: number) =>
    travel ? toward(travel, row, weight) : merge(base, row, weight)
  const interval = Math.round(spec[k].interval * TICK)
  const tick = w + e.cool - interval
  const elapsed = w - tick + alpha
  const burst = r?.burst ?? drive?.burst
  const guard = (r?.protect ?? -100) - t
  const parry = w + alpha - ((r?.reply ?? -100) - 30)
  let stance: PoseMix | undefined
  let evasive: Layer | undefined
  if (guard >= 0) stance = defending(travel ?? single(base), long, guard, parry)
  if (burst) {
    const d = burst.gallop ? 6 : 4
    const x = 1 - (burst.until - t) / d
    const dir = drive?.bearing ?? sidelong(burst.yaw - e.angle)
    const move = ride ? (long ? 'longRun' : 'rush') : long ? wideDash[dir] : dash[dir]
    const brace = k === 'guard' && dir === 'forward' && !ride
    const lean = brace
      ? frame('shieldRun', 0.073 + x * 0.654)
      : frame(move, ride ? fract(phase / (2 * Math.PI)) : x)
    const weight = smooth(x * 6) * smooth((1 - x) * 5)
    // A guard started together with the dash takes over on landing.
    // An earlier guard may still be responding to a parry at take-off.
    const concurrent = x < 0.5 && 12 - guard <= x * d + 0.001
    stance = stance && !stance.overlay && !concurrent ? toward(stance, lean, weight) : transition(lean, weight)
    if (brace && feet) {
      // The library dash has a planted, sliding middle. Carry its upper
      // body on the distance-matched stride for the actual advance.
      evasive = feet
      stance = { ...stance, legs: feet }
    } else if (!ride) {
      // The feet keep the last planted stride as a dash begins and resume
      // its current phase on landing, even if the hands never stop swinging.
      evasive = { first: gait, second: lean, weight, strength: weight + (1 - weight) * (feet?.strength ?? 0) }
    }
  }
  const hurt = w + alpha - e.hit
  const hitWeight = smooth(hurt / 0.66) * smooth((5.1 - hurt) / 3.46)
  const hard = (e.hit + e.id) % 3 === 0
  const react = long
    ? hard
      ? 'longStagger'
      : 'longRecoil'
    : ranger
      ? hard
        ? 'rangerStagger'
        : 'rangerRecoil'
      : hard
        ? 'stagger'
        : 'recoil'
  // The Quaternius clips start deflected and recover. Blend them in
  // through the same contact window as the two KayKit reactions.
  const jolt = drive?.jolt
  const reaction = frame(jolt ? (long ? `longJolt${jolt}` : `jolt${jolt}`) : react, hurt / 5.1)
  if (ranger && e.cool > 0 && elapsed < 14.52) {
    const x = elapsed - looseTime
    if (x < 0) return transition(frame('rangerHold', 0.81 + (0.19 * elapsed) / looseTime), smooth(elapsed * 1.68))
    // Both clips at this junction are empty. The loaded rest pose may
    // reappear only after the projectile is visible in the returning clip.
    const u = (x - 2.75) / 9.69
    const loose = frame('rangerLoose', x / 3.6)
    const reset = frame('rangerReady', u)
    if (hitWeight && x > 1 && u < 0.82)
      return merge(
        x < 3.2 ? loose : reset,
        reaction,
        hitWeight * 0.72 * smooth((x - 1) * 2) * smooth((0.82 - u) * 9),
      )
    if (x < 3.6) return merge(loose, reset, smooth((x - 2.75) / 0.85))
    return transition(reset, smooth((1 - u) * 6))
  }
  if (e.cool > 0 && elapsed < 9.25) {
    if (bow) {
      const x = elapsed - looseTime
      const high = drive?.loft
      const take = high ? 'skyDraw' : 'draw'
      const hold = high ? frame(take, 1) : Math.floor(frame('aim', 0.5))
      if (x < -0.51)
        return transition(frame(take, 0.255 + (0.456 * elapsed) / (looseTime - 0.51)), smooth(elapsed * 1.79))
      if (x < 0) return merge(frame(take, 0.711), hold, smooth((x + 0.51) / 0.43))
      return transition(frame(high ? 'skyLoose' : 'loose', x / 6.8), smooth((6.7 - x) / 2.34))
    }
    const attack = swing(drive?.take ?? chooseClip(k, e.id, tick), elapsed, drive?.deflected)
    const action = frame(attack.clip, attack.u)
    if (attack.blend > 0.0001) {
      // Keep an incoming recoil on either side of contact. Raising a
      // resting two-hand grip during this frame can lift the tip well
      // above the other actor in a simultaneous exchange.
      const occupy = smooth((elapsed - 1.04) / 0.78) * smooth((3.27 - elapsed) / 0.98)
      const flinch = attack.response * hitWeight * 0.32 * smooth((hurt - 0.26) / 0.93) * (1 - occupy)
      // The variants and their source have identical feet and timing.
      // Crossfade only while the action owns the upper body, leaving
      // room for a simultaneous hit reaction in the transition pair.
      const alternate = drive?.lift ? raised[attack.clip] : drive?.compact && tucked[attack.clip]
      const end = drive?.deflected ? 3.68 : 5.18
      const strength = alternate
        ? (drive?.lift || drive?.compact || 0) *
          smooth((elapsed - 0.867) / 0.95) *
          smooth((end - elapsed) / (end - 2.36))
        : 0
      const q =
        alternate && strength > 0
          ? toward(merge(action, frame(alternate, attack.u), strength), reaction, flinch)
          : flinch
            ? merge(action, reaction, flinch)
            : stance
              ? toward(stance, action, attack.blend)
              : transition(action, attack.blend)
      if (evasive) q.legs = evasive
      return q
    }
  }
  if (stance) return stance
  if (hitWeight) return transition(reaction, hitWeight * 0.9)
  if (bow && !ranger && !e.walking && (e.aim || e.orders[0]?.act === 'fight') && e.cool > 0 && e.cool < 5)
    return merge(
      base,
      frame('draw', 0.242 + (0.058 * (5 - e.cool + alpha)) / 5),
      smooth((5 - e.cool + alpha) * 0.45),
    )
  if (travel) return travel
  if (ride && e.walking) return merge(rest, gait, 0.23)
  return single(base)
}

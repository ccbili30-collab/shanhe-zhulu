import { Quaternion, Vector3 } from 'three'
import { clamp, type Point } from '../game/land'
import type { Fx } from '../game/world'
import { boneId, arrowLength } from './poseBones'
import { frame, samples, stride } from './poseTexture'

// Use the authored mark at full draw for both flat and mounted flight.
// There is no need to retain an entity pointer after departure. A replay
// can start halfway through a flight after the archer has left the map.
function releasePose(k: 'aim' | 'rangerHold', t: number) {
  const row = Math.floor(frame(k, t)) * stride
  const index = row + boneId('nock') * 8
  const joint = new Vector3().fromArray(samples, index)
  const pelvis = new Vector3().fromArray(samples, row)
  const pointing = new Vector3(-1, 0, 0).applyQuaternion(new Quaternion().fromArray(samples, index + 4).normalize())
  const release = joint.addScaledVector(pointing, arrowLength)
  return {
    pointing,
    release,
    mounted: release
      .clone()
      .sub(pelvis)
      .add(new Vector3(0, 0.86, 0)),
  }
}
export type Release = { first: Vector3; axis: Vector3 }
const bow = releasePose('aim', 0.5)
const ranger = releasePose('rangerHold', 1)

/** One scratch path reused for every visible arrow. At launch the first
 * point and direction match the held prop, at impact the tip reaches the
 * current contact marker. The moving target is supplied by the simulation. */
export class Arrow {
  readonly tip = new Vector3()
  readonly tail = new Vector3()
  readonly vector = new Vector3()
  readonly first = new Vector3()
  private delta = new Vector3()
  private aim = new Vector3()
  private lift = 0
  setup(f: Fx, ground: number, target: number, mark?: Release, to: Point = f.to) {
    const dx = to.x - f.x,
      dz = to.z - f.z
    const span = Math.hypot(dx, dz)
    if (span < 0.001) return false
    const c = dz / span,
      s = dx / span
    if (mark) {
      this.first.copy(mark.first)
      this.aim.copy(mark.axis)
    } else {
      const { pointing, release, mounted } = f.arrow === 'bolt' ? ranger : bow
      const off = (f.source ?? 0) > 1.095 ? mounted : release
      this.first.set(f.x + off.x * c + off.z * s, ground + off.y, f.z + off.z * c - off.x * s)
      this.aim.set(pointing.x * c + pointing.z * s, pointing.y, pointing.z * c - pointing.x * s)
    }
    this.delta.set(to.x, target, to.z).sub(this.first)
    // For a contact inside the prop, keep the flash but omit a backwards arc.
    if (this.delta.x * s + this.delta.z * c < 0.045) return false
    const horizontal = Math.hypot(this.delta.x, this.delta.z)
    this.lift = clamp(
      (horizontal * this.aim.y) / Math.sqrt(Math.max(0.0001, 1 - this.aim.y ** 2)) - this.delta.y,
      0.126,
      mark && this.aim.y > 0.44 ? 4.16 : 2.48,
    )
    return true
  }
  at(t: number, out: Vector3) {
    out.copy(this.first).addScaledVector(this.delta, t)
    out.y += t * (1 - t) * this.lift
    return out
  }
  move(t: number) {
    this.at(t, this.tip)
    this.vector.copy(this.delta)
    this.vector.y += (1 - 2 * t) * this.lift
    this.vector
      .normalize()
      .lerp(this.aim, clamp(1 - 8 * t, 0, 1))
      .normalize()
    this.tail.copy(this.tip).addScaledVector(this.vector, -arrowLength)
  }
}

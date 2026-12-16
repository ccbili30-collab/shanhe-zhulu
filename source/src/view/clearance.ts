import { Vector3, type IUniform } from 'three'
import { isBoat, isHero, mobile } from '../game/catalog'
import { clamp, mix } from '../game/land'
import { riding, type World, type Entity } from '../game/world'
import type { Lens } from './camera'
import { partner } from './observer'
import { modelElevation } from './elevation'

const smooth = (x: number) => {
  const t = clamp(x, 0, 1)
  return t * t * (3 - 2 * t)
}
class Window {
  center = new Vector3()
  width = 0
  height = 0
  measure(p: Vector3, w: number, h: number) {
    const ahead = p.z - this.center.z
    if (ahead <= 0.035 || p.z >= -0.05) return 0
    const zoom = this.center.z / p.z
    const x = (p.x * zoom - this.center.x) / (this.width + w * zoom)
    const y = (p.y * zoom - this.center.y) / (this.height + h * zoom)
    const gap = x * x + y * y
    // Fade the whole silhouette before it passes over a face. Using the
    // same factor for the saddle and its occupant keeps both connected.
    return smooth((1.37 - gap) / 0.506) * smooth((ahead - 0.035) / 0.325)
  }
}
// View-space ellipses around a visible pair, measured after interpolation.
// No visibility, camera or simulation state is changed by these queries.
export class Clearance {
  private first = new Window()
  private second = new Window()
  private strength = { value: 0 }
  private v = new Vector3()
  private faded = new Set<number>()
  obscured(id: number) {
    return this.faded.has(id)
  }
  lead = 0
  opponent = 0
  get active() {
    return this.strength.value > 0
  }
  subject(id: number) {
    return !!id && this.active && (id === this.lead || id === this.opponent)
  }
  update(w: World, l: Lens, alpha: number, id = 0, second = 0) {
    this.faded.clear()
    this.strength.value = this.lead = this.opponent = 0
    const limit = l.gallery ? 13 : 8.4
    if (!id || (!l.third && l.size >= limit)) return
    const a = w.all.get(id)
    // An isolated recording can be scrubbed past the final living frame.
    // Hold the last screen position for the exit, never for a live game.
    if (!a && l.gallery && l.framing !== undefined) {
      this.first.center.copy(l.target).applyMatrix4(l.cam.matrixWorldInverse)
      this.first.width = 0.72
      this.first.height = 0.544
      this.strength.value = clamp((limit - l.size) / 2.9, 0, 1)
      this.lead = id
      return
    }
    if (
      !a ||
      !mobile(a.kind) ||
      a.host ||
      a.hp <= 0 ||
      isBoat(a.kind) ||
      a.kind === 'engine' ||
      a.kind === 'trader' ||
      (a.side !== 1 && !w.visible(a))
    )
      return
    const b = partner(w, a, second)
    const height = modelElevation(w.geo)
    const place = (e: Entity, out: Window) => {
      const x = mix(e.previous.x, e.x, alpha),
        z = mix(e.previous.z, e.z, alpha)
      const scaled = isHero(e.kind) ? 1.116 : 1,
        horse = riding(e)
      const p = out.center
        .set(x, height(x, z) + scaled * (horse ? 0.87 : 0.553), z)
        .applyMatrix4(l.cam.matrixWorldInverse)
      out.width = (horse ? 0.721 : 0.49) * scaled
      out.height = (horse ? 0.863 : 0.57) * scaled
      return p.z < -0.32
    }
    if (!place(a, this.first)) return
    this.lead = a.id
    if (b && place(b, this.second)) this.opponent = b.id
    this.strength.value = l.third ? 1 : clamp((limit - l.size) / 2.9, 0, 1)
  }
  mask(l: Lens, e: Entity, x: number, y: number, z: number, scale: number, horse: boolean) {
    const v = this.shade(l, e.id, x, y, z, scale, horse)
    if (v > 0.72) this.faded.add(e.id)
    return v
  }
  departure(l: Lens, id: number, x: number, y: number, z: number, scale: number, horse: boolean, time: number) {
    if (!this.active) return 0
    if (this.subject(id)) return -1
    // If a different pair is already in view, keep a bystander's
    // retiring pose masked from its very first frame. Leave time for
    // a just-defeated opponent to fall when the pair separates.
    const weight = this.opponent ? 1 : smooth((time - 0.148) / 0.31)
    return weight * this.shade(l, id, x, y, z, scale, horse)
  }
  private shade(l: Lens, id: number, x: number, y: number, z: number, scale: number, horse: boolean) {
    if (!this.active) return 0
    if (this.subject(id)) return -1
    const p = this.v.set(x, y + (horse ? 0.85 : 0.547) * scale, z).applyMatrix4(l.cam.matrixWorldInverse)
    const w = (horse ? 0.658 : 0.38) * scale,
      h = (horse ? 0.79 : 0.51) * scale
    const a = this.first.measure(p, w, h)
    const b = this.opponent ? this.second.measure(p, w, h) : 0
    return this.strength.value * Math.max(a, b)
  }
  bind(s: { vertexShader: string; fragmentShader: string; uniforms: Record<string, IUniform> }) {
    s.uniforms.uFocus = this.strength
    s.vertexShader =
      'attribute float curtain;\nvarying float vCurtain;\n' +
      s.vertexShader.replace('void main() {', 'void main() {\n vCurtain=curtain;')
    s.fragmentShader =
      'uniform float uFocus;\nvarying float vCurtain;\n' +
      s.fragmentShader
        .replace(
          'void main() {',
          `void main() {
     if(vCurtain>0. && vCurtain>fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))discard;
   `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
     if(uFocus>0. && vCurtain>=0.){
       float y=dot(outgoingLight,vec3(.222,.704,.074));
       outgoingLight=mix(outgoingLight,.48*outgoingLight+.34*vec3(y)+vec3(.012,.016,.017),uFocus*.73);
     }
     #include <opaque_fragment>
   `,
        )
  }
}

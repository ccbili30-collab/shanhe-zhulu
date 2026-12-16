import { Sculpt, ink, gold, livery, tint, type V } from './sculpt'
import type { Lens } from './camera'
import type { Batches } from './paint'
import type { World } from '../game/world'
import { dist2, mix } from '../game/land'
import { isKnown, type Flock } from '../game/grazing'

export function sheep(side: 0 | 1 | 2, ram: boolean, low: boolean) {
  const m = new Sculpt(815)
  const fleece = ram ? 0xe0caa4 : 0xffefd0,
    face = ram ? 0x51392d : 0x85634a,
    feet = 0x47322a
  m.blob(0, 0.389, -0.014, 0.214, 0.224, 0.361, fleece, 0.055, low ? -1 : 0)
  if (!low) {
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 7; i++) {
        const a = -0.487 + i * 0.69,
          y = 0.411 + 0.11 * Math.sin(a)
        const col = tint(fleece, (0.851 + y * 0.272) * (0.927 + 0.081 * m.rng()))
        m.blob(0.139 * Math.cos(a), y, (1 - j) * 0.189, 0.097, 0.128, 0.145, col, 0.068, -1)
      }
    }
    m.blob(0, 0.369, -0.296, 0.149, 0.196, 0.118, tint(fleece, 0.867), 0.08, -1)
    m.joint(27, 0.412, -0.332, 0.387, () => m.blob(0, 0.388, -0.378, 0.056, 0.104, 0.073, fleece, 0.075, -1))
  }
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      m.joint(4, 0.299, z * 0.198, x * z * 0.435, () => {
        if (low) m.box(0.102 * x, 0.156, 0.194 * z, 0.061, 0.302, 0.057, face)
        else {
          m.beam([0.1 * x, 0.324, 0.183 * z], [0.111 * x, 0.149, 0.211 * z], 0.064, tint(fleece, 0.828), 6, 0.032)
          m.beam([0.111 * x, 0.16, 0.211 * z], [0.109 * x, 0.048, 0.202 * z], 0.034, face, 5, 0.022)
          m.box(0.109 * x, 0.035, 0.216 * z, 0.068, 0.055, 0.091, feet, 0.816)
        }
      })
    }
  m.joint(26, 0.416, 0.158, 1, () => {
    m.beam([0, 0.414, 0.159], [0, 0.551, 0.311], 0.149, fleece, low ? 4 : 8, 0.101)
    m.blob(0, 0.514, 0.389, 0.117, 0.146, 0.149, face, 0.05, low ? -1 : 0)
    if (side) {
      const c = livery(side)
      m.beam([0, 0.489, 0.253], [0, 0.52, 0.287], 0.154, c, low ? 5 : 11, 0.149)
      if (!low) m.drum(0, 0.374, 0.367, 0.032, 0.063, gold, 0.016, 6)
    }
    if (low) return
    m.blob(0, 0.46, 0.478, 0.084, 0.076, 0.083, tint(face, 0.79), 0.02, -1)
    m.blob(0, 0.608, 0.362, 0.136, 0.08, 0.137, fleece, 0.13, -1)
    for (const s of [-1, 1]) {
      m.blob(0.096 * s, 0.53, 0.465, 0.019, 0.024, 0.02, ink, 0.02, -1)
      m.blob(0.102 * s, 0.539, 0.477, 0.008, 0.009, 0.008, 0xfff6e2, 0.01, -1)
      m.beam([0.078 * s, 0.568, 0.341], [0.216 * s, 0.499, 0.328], 0.044, face, 6, 0.018)
      m.beam([0.122 * s, 0.563, 0.369], [0.204 * s, 0.51, 0.343], 0.027, 0xc5856c, 5, 0.009)
      m.blob(0.025 * s, 0.458, 0.553, 0.009, 0.009, 0.008, ink, 0.01, -1)
      if (ram) {
        let h: V = [0.079 * s, 0.623, 0.341]
        for (let j = 0; j < 10; j++) {
          const t = j * 0.53 - 0.569,
            r = 0.126 - j * 0.0057
          const next: V = [(0.13 + 0.007 * j) * s, 0.553 + Math.cos(t) * r, 0.355 - Math.sin(t) * r]
          m.beam(h, next, 0.045 - 0.003 * j, j % 2 ? 0xac7a44 : 0xcb9c5d, 5, 0.042 - 0.003 * j)
          h = next
        }
      }
    }
  })
  return m.build(true)
}
// Presentation only. Weak keys keep time travel and switching worlds isolated.
// Use the interpolated simulation clock so paused formations hold their shape.
type Offset = { x: number; z: number; yaw: number; at: number }
const poses = new WeakMap<Flock, Offset[]>()
function offset(group: Offset[], j: number, x: number, z: number, yaw: number, at: number) {
  let v = group[j]
  if (!v || at < v.at || at - v.at > 6) return (group[j] = { x, z, yaw, at })
  const dt = (at - v.at) * 0.1
  const turn = Math.atan2(Math.sin(yaw - v.yaw), Math.cos(yaw - v.yaw))
  v.yaw += turn * (1 - Math.exp(-dt * 9))
  const k = 1 - Math.exp(-dt * (5.8 - j * 0.31))
  v.x = mix(v.x, x, k)
  v.z = mix(v.z, z, k)
  v.at = at
  return v
}
/** The moving head is authoritative. Other sheep bunch up as they cross
 * narrow paths. Their offsets never open up unexplored territory. */
export function drawFlocks(w: World, l: Lens, b: Batches, time: number, alpha: number) {
  const p = w.pasture
  if (!p) return
  for (const [i, f] of p.flocks.entries()) {
    if (!isKnown(w, f)) continue
    const x = mix(f.previous.x, f.x, alpha),
      z = mix(f.previous.z, f.z, alpha)
    if (!l.inView(x, w.geo.height(x, z) + 0.35, z, 2.56) || (l.third && dist2(f, l) > 2400)) continue
    const stride = Math.sqrt(dist2(f.previous, f))
    const moving = stride > 0.0005
    const pace = Math.min(1, stride * 7.74)
    const walk = (f.walk - (1 - alpha) * stride) * 10
    const far = l.third ? dist2(f, l) > 158 : l.size > 28
    const low = far || l.size > 58
    const c = Math.cos(f.angle),
      s = Math.sin(f.angle)
    let group = poses.get(f)
    if (!group) {
      group = []
      poses.set(f, group)
    }
    for (let j = 0; j < (l.size > 68 && !l.third ? 1 : f.head); j++) {
      const phase = i * 3.987 + j * 1.583
      const col = j % 2 ? 1 : -1
      const a = j * 2.399 + i * 0.786
      const radius = j ? 0.43 + Math.sqrt(j) * 0.473 : 0
      const row = Math.ceil(j / 2) * 0.818
      const across = col * (j ? 0.422 : 0)
      const dx = moving && f.leader ? across * c - row * s : Math.cos(a) * radius
      const dz = moving && f.leader ? -across * s - row * c : Math.sin(a) * radius
      const pose = offset(group, j, dx, dz, moving ? f.angle : a, w.tick + alpha)
      let d = 1
      while (d > 0 && !w.nav.line({ x, z }, { x: x + pose.x * d, z: z + pose.z * d }, f.side || 1)) d -= 0.15625
      d = Math.max(0, d)
      const px = x + pose.x * d,
        pz = z + pose.z * d,
        py = w.geo.height(px, pz)
      const ram = j === 0,
        juvenile = j >= 4
      const scale = ram ? 1.08 : juvenile ? 0.678 + 0.057 * (j % 3) : 0.931
      const yaw = pose.yaw + (moving ? 0 : 1) * 0.085 * Math.sin(time * 0.963 + phase)
      b.add(
        'wool' + f.side + ram + low,
        () => sheep(f.side, ram, low),
        px,
        py,
        pz,
        yaw,
        scale,
        scale,
        scale,
        b.paint.moving,
        !far,
        phase + walk,
        pace,
        phase + time,
      )
    }
  }
}

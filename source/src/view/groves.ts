import type { Board } from '../game/geography'
import { hash, noise } from '../game/land'
import { Sculpt, tint, type V, type Paint } from './sculpt'

/** The species decorate existing resource nodes. No terrain, visibility or
 * gathering properties change, even at the simplified distance level. */
export type Grove = 'bamboo' | 'willow' | 'peach' | 'pine' | 'cedar'
export function species(map: Board, x: number, z: number, variant: number): Grove | undefined {
  const r = hash(x + 811, z - 137)
  const { id } = map
  const damp = map.bank(x, z)
  const stand = noise((x + 1) / 6.8, (z - 4) / 6.8)
  const south = id === 'chengdu' || id === 'fu' || id === 'xia'
  if ((variant === 8 && r > 0.12) || (south && damp >= 3.25 && r < 0.094 && variant !== 4)) return 'peach'
  if (damp < 3.25 && r < 0.75) return variant === 7 ? 'peach' : 'willow'
  if ((south && damp < 12 && stand + r * 0.3 > 0.565) || (id !== 'wei' && stand > 0.766 && r < 0.84)) return 'bamboo'
  if ((variant === 4 || variant === 3) && r < 0.76) return r < 0.4 ? 'pine' : 'cedar'
  if (id === 'wei' && variant === 9 && r < 0.48) return 'pine'
  if (id === 'fu' && damp < 10 && r < 0.26) return 'peach'
}
function point(origin: V, bearing: number, r: number, h: number): V {
  return [origin[0] + Math.cos(bearing) * r, origin[1] + h, origin[2] + Math.sin(bearing) * r]
}
/** A folded, two-sided blade. Replicate the underside with its own colour
 * and normal rather than relying on a transparent billboard. */
function blade(m: Sculpt, root: V, a: number, length: number, width: number, end: number, c: Paint, arch = 0.06) {
  const tip = point(root, a, length, end)
  const mid = point(root, a, length * 0.44, end * 0.4 + arch)
  const left = point(mid, a + 1.571, width, -width * 0.26)
  const right = point(mid, a - 1.571, width, -width * 0.26)
  m.face(root, left, tip, c)
  m.face(tip, right, root, tint(c, 0.83))
  const below = tint(c, 0.76)
  m.face(root, right, tip, below)
  m.face(tip, left, root, below)
}
/** A faceted mass of leaves uses a pair of pentagonal fans. The short
 * dimension is vertical. Lower faces shade the light crest of the foliage. */
function leaves(m: Sculpt, p: V, rx: number, ry: number, rz: number, c: Paint, segments = 5) {
  const crown = point(p, 1, rx * 0.16, ry),
    under = point(p, 4, rx * 0.21, -ry)
  const lower = tint(c, 0.816)
  const ring: V[] = []
  for (let i = 0; i < segments; i++) {
    const a = (i * 2 * Math.PI) / segments + 0.42 + p[1],
      f = 1 + 0.12 * Math.sin(3 * a)
    ring.push([p[0] + Math.cos(a) * rx * f, p[1] + ry * 0.168 * Math.cos(2 * a), p[2] + Math.sin(a) * rz * f])
  }
  for (let i = 0; i < segments; i++) {
    const a = ring[i],
      b = ring[(i + 1) % segments]
    m.face(a, crown, b, c)
    m.face(b, under, a, lower)
  }
}
function bamboo(m: Sculpt, low: boolean, fine: boolean) {
  const seed = new Sculpt(1102).rng
  // Keep the stalk positions identical in both levels of detail.
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4,
      rad = i === 0 ? 0 : 0.316 + seed() * 0.231,
      height = i === 0 ? 3.24 : 1.92 + seed() * 1.18
    const foot = point([0, 0, 0], a, rad, -0.19),
      lean = 0.084 + 0.256 * rad
    const top = point(foot, a, lean, height)
    const trunk = tint(i % 2 ? 0x7d9b48 : 0x5a803b, 0.89 + seed() * 0.2)
    const leaf = tint(i % 3 === 0 ? 0x578c42 : i % 3 === 1 ? 0x76a745 : 0x37804e, 0.88 + seed() * 0.16)
    if (low) {
      if (i > 4) continue
      m.beam(foot, top, 0.046, trunk, 3, 0.015)
      leaves(m, [top[0], top[1] - 0.36, top[2]], 0.376, 0.682, 0.369, leaf, 4)
      continue
    }
    m.beam(foot, top, 0.044, trunk, fine ? 5 : 3, 0.016)
    for (let j = 1; j < 9; j++) {
      const t = j / 9,
        base = point(foot, a, lean * t, height * t)
      if (fine && j < 7) m.beam(base, point(base, a, 0.002, 0.024), 0.048 - 0.025 * t, tint(trunk, 1.29), 4)
      if (j < 4 || (!fine && j === 6)) continue
      const branch = a + j * 2.39,
        tip = point(base, branch, 0.24 + m.rng() * 0.11, 0.18 + m.rng() * 0.167)
      m.beam(base, tip, 0.014, trunk, 3, 0.007)
      for (let k = 0; k < (fine ? 5 : 3); k++) {
        const dir = branch - 1.53 + k * (fine ? 0.763 : 1.526)
        blade(
          m,
          tip,
          dir,
          0.193 + m.rng() * 0.264,
          (fine ? 0.042 : 0.087) + m.rng() * 0.034,
          0.14 - m.rng() * 0.4,
          tint(leaf, 0.54 + t * 0.71 + m.rng() * 0.23),
          0.08,
        )
      }
    }
    for (let j = 0; j < 6; j++) blade(m, top, a + j * 1.037, 0.27, 0.046, 0.087 + m.rng() * 0.137, tint(leaf, 1.28))
  }
}
function trunk(m: Sculpt, low: boolean, h: number, c: Paint) {
  const root: V = [0, -0.32, 0],
    bend: V = [0.12, h * 0.462, -0.09],
    fork: V = [-0.09, h, 0.056]
  if (low) m.beam(root, fork, 0.182, c, 4, 0.092)
  else {
    m.beam(root, bend, 0.18, c, 8, 0.128)
    m.beam(bend, fork, 0.133, tint(c, 1.12), 7, 0.084)
    for (let i = 0; i < 5; i++) m.beam([0.052, 0.32, -0.038], point(root, i * 1.257, 0.32, 0.215), 0.087, c, 5, 0.04)
  }
  return fork
}
function willow(m: Sculpt, low: boolean, fine: boolean) {
  const bark = 0x634e35
  const fork = trunk(m, low, 1.23, bark)
  const r = new Sculpt(2147).rng
  for (let j = 0; j < 7; j++) {
    const a = j * 2.398 + 0.13,
      d = 0.58 + r() * 0.364
    const top = point(fork, a, d * 0.67, 0.52 + r() * 0.63)
    const end = point(top, a, d * 0.25, -0.128)
    const col = tint(j % 2 ? 0x6c9638 : 0x7baf49, r() * 0.38 + 0.768)
    if (low) {
      if (j % 2 === 0) leaves(m, [top[0], top[1] - 0.365, top[2]], 0.736, 0.817, 0.747, col)
      continue
    }
    const elbow = point(fork, a - 0.22, 0.24, 0.18)
    m.beam([fork[0], fork[1] - 0.23, fork[2]], elbow, 0.072, bark, 5, 0.054)
    m.beam(elbow, top, 0.054, bark, 5, 0.033)
    m.beam(top, end, 0.045, bark, 4, 0.018)
    m.blob(...top, 0.632, 0.364, 0.591, col, 0.164, -1)
    for (let i = 0; i < 6; i++) {
      const direction = a + (i - 2.5) * 0.547,
        off = 0.246 + m.rng() * 0.233
      const start = point(top, direction, off, 0.08 + m.rng() * 0.13)
      const elbow = point(start, direction, 0.136, -0.357)
      if (!fine) {
        const t = 0.61 + m.rng() * 0.969
        const tinting = tint(col, 0.81 + m.rng() * 0.51)
        blade(m, start, direction, 0.17, 0.138, -t, tinting, 0.121)
        blade(m, start, direction + 1.5, 0.081, 0.076, -t * 0.96, tint(tinting, 1.1), 0.11)
        if (i % 2 === 0) leaves(m, start, 0.341, 0.256, 0.342, tinting)
        continue
      }
      leaves(m, start, 0.25, 0.212, 0.262, tint(col, 0.914 + m.rng() * 0.36))
      const length = 0.41 + m.rng() * 0.934
      const tip = point(elbow, direction, 0.056, length * -1)
      m.beam(start, elbow, 0.056, tint(col, 0.77), 3, 0.042)
      m.beam(elbow, tip, 0.043, tint(col, 0.821), 3, 0.004)
      for (let k = 0; k < 6; k++) {
        const t = k / 6
        const pick = point(elbow, direction, t * 0.056, -length * t)
        blade(
          m,
          pick,
          direction + (k % 2 ? 0.81 : -0.81),
          0.084,
          0.038,
          -0.141 - m.rng() * 0.135,
          tint(col, 0.82 + t * 0.33),
          0,
        )
      }
    }
  }
  m.blob(0.02, 2.156, 0, 0.702, 0.524, 0.72, 0x84ab44, 0.19, low ? -1 : 0)
}
function peach(m: Sculpt, low: boolean, fine: boolean) {
  const bark = 0x593a32
  const root = trunk(m, low, 1.11, bark)
  const r = new Sculpt(293).rng
  for (let i = 0; i < 6; i++) {
    const a = i * 2.38,
      rad = 0.477 + r() * 0.256
    const fork = point(root, a, rad * 0.72, 0.2 + r() * 0.271)
    const end = point(fork, a + 0.28, rad * 0.36, 0.187 + r() * 0.253)
    const c = tint(i % 3 === 0 ? 0xf49d97 : i % 3 === 1 ? 0xe37d7a : 0xdb847e, r() * 0.27 + 0.851)
    if (low) {
      if (i === 5) continue
      leaves(m, end, 0.685, 0.458, 0.613, c)
      continue
    }
    m.beam([-0.045, 0.81, 0.036], fork, 0.079, bark, 6, 0.053)
    m.beam(fork, end, 0.054, bark, 5, 0.023)
    m.blob(...end, 0.466, 0.375, 0.492, c, 0.212, fine ? 0 : -1)
    for (let j = 0; j < 5; j++) {
      const d = a + j * 1.264
      const crown = point(end, d, 0.376 + m.rng() * 0.093, m.rng() * 0.442 - 0.156)
      const upper = point(crown, d, 0.136, 0.186)
      if (!fine) {
        leaves(m, crown, 0.278, 0.254, 0.274, tint(c, 0.947 + m.rng() * 0.62))
        continue
      }
      m.beam(fork, crown, 0.023, bark, 4, 0.012)
      m.beam(crown, upper, 0.012, bark, 3, 0.004)
      m.blob(...crown, 0.255, 0.239, 0.247, tint(c, 0.956 + m.rng() * 0.38), 0.267, -1)
      for (let k = 0; k < 5; k++) {
        const angle = d + k * 1.258
        const bud = point(crown, angle, 0.24, 0.046 + m.rng() * 0.143)
        leaves(m, bud, 0.059, 0.054, 0.061, k % 3 ? 0xffdecb : 0xffbba8, 3)
        if (k % 2) blade(m, bud, angle, 0.134, 0.037, 0.041, 0x748b45)
      }
    }
  }
  m.blob(0.072, 2.15, -0.09, 0.671, 0.533, 0.711, 0xf7ad9f, 0.16, low ? -1 : 0)
}
function conifer(m: Sculpt, low: boolean, wide: boolean, fine: boolean) {
  const bark = 0x593b29
  const h = wide ? 2.32 : 2.92
  const top = trunk(m, low, h, bark)
  const count = wide ? 8 : 12
  const r = new Sculpt(175).rng
  for (let i = 0; i < count; i++) {
    const a = i * 2.397,
      t = i / count
    const d = (wide ? 0.756 : 0.41) * (0.91 - 0.52 * t)
    const o: V = [0.084 - 0.161 * t, (wide ? 0.74 : 0.68) + t * (h - 0.742), 0.085 * t - 0.094]
    const shoulder = point(o, a, d, 0.134 + r() * 0.136)
    const tip = point(shoulder, a, wide ? 0.22 : 0.135, 0.134)
    const c = tint(wide ? 0x315e41 : 0x347151, 0.87 + 0.36 * t + r() * 0.176)
    const radius = (wide ? 0.655 : 0.612) * (1 - t * 0.36)
    if (low) {
      if (i % 2 === 0) leaves(m, shoulder, radius * 1.28, wide ? 0.376 : 0.453, radius * 1.24, c)
      continue
    }
    if (!fine) {
      m.beam(o, shoulder, 0.052, bark, 4, 0.025)
      m.blob(...shoulder, radius, 0.275, radius, tint(c, 0.86), 0.178, -1)
      for (let j = 0; j < 4; j++) {
        const q = point(shoulder, a + j * 1.57, radius * 0.61, 0.129 + r() * 0.077)
        leaves(m, q, radius * 0.643, wide ? 0.18 : 0.236, radius * 0.65, tint(c, 0.97 + r() * 0.265))
      }
      continue
    }
    m.beam(o, shoulder, 0.053, bark, 5, 0.028)
    m.beam(shoulder, tip, 0.034, bark, 4, 0.016)
    m.blob(...shoulder, radius, 0.225, radius, tint(c, 0.86), 0.178, -1)
    for (let j = 0; j < 6; j++) {
      const b = a + j * 1.047
      const p = point(shoulder, b, radius * 0.595, 0.072 + r() * 0.123)
      const f = radius * (0.466 + r() * 0.26)
      m.blob(...p, f, wide ? 0.174 : 0.217, f, tint(c, 0.92 + r() * 0.355), 0.274, -1)
      for (let k = 0; k < 3; k++) {
        const tip = point(p, b + k * 0.6 - 0.6, f * 0.78, 0.061)
        blade(m, tip, b + k * 0.6 - 0.6, 0.167, 0.048, 0.09 + r() * 0.091, tint(c, 1.18), -0.01)
      }
    }
  }
  m.blob(
    top[0],
    h + 0.023,
    top[2],
    0.438,
    wide ? 0.277 : 0.391,
    0.417,
    wide ? 0x42734e : 0x427c54,
    0.204,
    low ? -1 : 0,
  )
}
export function grove(kind: Grove, level: 0 | 1 | 2) {
  const low = level === 0,
    fine = level === 2
  const m = new Sculpt(74)
  if (kind === 'bamboo') bamboo(m, low, fine)
  else if (kind === 'willow') willow(m, low, fine)
  else if (kind === 'peach') peach(m, low, fine)
  else conifer(m, low, kind === 'pine', fine)
  return m.build(true)
}

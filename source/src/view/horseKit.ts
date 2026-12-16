import { Sculpt, type V, type Paint, cream, tint } from './sculpt'
import { firstLeg, segmentLengths, links, legs, locks, rootNeck, poll, seat } from './mountBones'
const dark = 0x241c19

/** Limbs are built down local Y, so the animated segment can rotate about
 * its proximal socket while the distal end still meets the next socket. */
export function horseLegs(m: Sculpt, coat: Paint, close: boolean) {
  const sock = tint(coat, 0.61)
  for (let i = 0; i < legs.length; i++) {
    const front = i < 2
    const id = firstLeg + i * links.length
    const [a, b, c, d] = segmentLengths[front ? 0 : 1]
    const origin: V = [0, 0, 0]
    m.joint(id, 0, 0, 0, () => {
      m.blob(
        0,
        -0.027,
        0,
        front ? 0.109 : 0.126,
        front ? 0.141 : 0.182,
        front ? 0.122 : 0.147,
        coat,
        0.016,
        close ? 1 : 0,
      )
      m.beam(origin, [0, -a, 0], front ? 0.119 : 0.127, coat, 8, front ? 0.073 : 0.087)
    })
    m.joint(id + 1, 0, 0, 0, () => {
      m.blob(0, 0, 0, front ? 0.072 : 0.086, 0.088, front ? 0.077 : 0.094, coat, 0.017, 0)
      m.beam(origin, [0, -b * 0.62, 0], front ? 0.076 : 0.084, coat, 8, 0.057)
      m.beam([0, -b * 0.62, 0], [0, -b, 0], 0.057, coat, 7, 0.043)
    })
    m.joint(id + 2, 0, 0, 0, () => {
      m.blob(0, 0, 0, 0.052, 0.057, 0.061, sock, 0.018, 0)
      m.beam(origin, [0, -c, 0], 0.045, sock, 7, 0.026)
      if (close) m.beam([0, -0.044, 0], [0, -0.057, 0], 0.046, tint(sock, 1.18), 7, 0.044)
    })
    const foot = close && !front ? cream : sock
    m.joint(id + 3, 0, 0, 0, () => {
      m.blob(0, 0, 0, 0.038, 0.039, 0.041, foot, 0.013, 0)
      m.beam(origin, [0, -d, 0], 0.034, foot, 7, 0.04)
    })
    m.joint(id + 4, 0, 0, 0, () => {
      m.drum(0, 0.001, 0, 0.057, 0.063, dark, 0.042, 8, 1.32)
      if (close) m.drum(0, -0.028, 0, 0.06, 0.013, 0x514537, 0.059, 8, 1.28)
    })
  }
}
export function horseTail(m: Sculpt, close: boolean, mane: Paint) {
  const count = close ? 7 : 3
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count - 0.5
    const pts: V[] = [
      [0.07 * t, 0.773, -0.547],
      [0.154 * t, 0.64, -0.708],
      [0.173 * t, 0.34, -0.766 - 0.012 * (i % 3)],
      [t * 0.187, 0.148 + 0.073 * Math.abs(t) + 0.038 * (i % 3), -0.896 + 0.02 * (i % 4)],
    ]
    const col = tint(mane, 0.83 + (i % 3) * 0.235)
    const widths = [0.056, 0.049, 0.041, 0.005]
    for (let j = 0; j < 3; j++)
      m.joint(3 + j, ...locks[j], () => {
        m.beam(pts[j], pts[j + 1], widths[j], col, 6, widths[j + 1])
        if (j && close) m.blob(...pts[j], widths[j], widths[j], widths[j], col, 0.01, -1)
      })
  }
}
// Anchor each end of the reins to the adjacent piece. A rigid bridle
// swinging off the muzzle becomes very obvious during a sharp head toss.
export function reins(m: Sculpt, s: number, c: Paint) {
  const start = m.verts.length
  m.beam([s * 0.125, 0.979, 0.65], [s * 0.206, 0.923, 0.397], 0.011, c, 5)
  m.beam([s * 0.206, 0.923, 0.397], [s * 0.187, 0.955, 0.188], 0.011, c, 5)
  const roots = [seat, rootNeck, poll]
  for (let n = start; n < m.verts.length; n += 3) {
    const z = m.verts[n + 2]
    const id = z > 0.52 ? 2 : z > 0.26 ? 1 : 0
    const j = (n / 3) * 4
    m.attrs[j] = id
    for (let i = 0; i < 3; i++) m.attrs[j + 1 + i] = roots[id][i]
  }
}

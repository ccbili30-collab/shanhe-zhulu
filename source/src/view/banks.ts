import type { Board } from '../game/geography'
import { isBoat, spec } from '../game/catalog'
import type { World } from '../game/world'
import { clamp, dist2, hash, index, N, noise, random, type Point } from '../game/land'
import type { Weather } from '../game/seasons'
import { Sculpt, tint, type V, type Paint } from './sculpt'
import type { Batches } from './paint'
import type { Lens } from './camera'
import type { Grove } from './groves'

type Pool = Point & { height: number; scale: number; angle: number; flower: boolean }
type Crown = Point & { height: number; size: number; start: number; flower: boolean }
function petal(m: Sculpt, root: V, a: number, w: number, h: number, r: number, c: Paint) {
  const x = Math.cos(a),
    z = Math.sin(a)
  const base: V = [...root]
  const left: V = [root[0] + r * 0.64 * x - w * z, root[1] + h * 0.43, root[2] + r * 0.64 * z + w * x]
  const right: V = [root[0] + r * 0.64 * x + w * z, root[1] + h * 0.43, root[2] + r * 0.64 * z - w * x]
  const tip: V = [root[0] + r * x, root[1] + h, root[2] + r * z]
  const darker = tint(c, 0.789)
  m.face(base, left, tip, c)
  m.face(tip, right, base, tint(c, 0.913))
  m.face(base, right, tip, darker)
  m.face(tip, left, base, darker)
}
function petalFall(blossom: boolean) {
  const m = new Sculpt(284),
    c = blossom ? 0xffc9b8 : 0xed822a
  petal(m, [-0.038, 0, 0], 0, 0.031, 0.036, 0.091, c)
  return m.build()
}
function lotus(rose: boolean) {
  const m = new Sculpt(172)
  for (let i = 0; i < 5; i++) {
    const d = i * 2.4,
      offset = i === 0 ? 0.047 : 0.309 + i * 0.032
    const x = Math.cos(d) * offset,
      z = Math.sin(d) * offset
    const r = i === 0 ? 0.231 : 0.147 + m.rng() * 0.086,
      y = i === 0 ? 0.038 : m.rng() * 0.015
    const center: V = [x, y, z]
    const leaf = tint(i % 2 === 0 ? 0x42814d : 0x76a74d, 0.85 + m.rng() * 0.39)
    const vertices: V[] = []
    for (let j = 0; j < 11; j++) {
      const a = j * 0.56 + d + 0.7
      const h = 0.026 + 0.023 * Math.sin(a * 3) + m.rng() * 0.016
      vertices.push([x + r * Math.cos(a), y + h, z + r * Math.sin(a)])
    }
    for (let j = 1; j < vertices.length; j++) {
      m.face(center, vertices[j], vertices[j - 1], tint(leaf, 0.89 + m.rng() * 0.28))
      m.face(center, vertices[j - 1], vertices[j], tint(leaf, 0.712))
    }
  }
  if (rose) {
    for (let j = 0; j < 2; j++) {
      const origin: V = j ? [0.274, 0.173, -0.127] : [-0.121, 0.272, 0.136]
      m.beam([origin[0] + 0.066, -0.056, origin[2]], origin, 0.013, 0x457744, 4, 0.009)
      for (let i = 0; i < (j ? 7 : 15); i++) {
        const k = i < 8
        petal(
          m,
          origin,
          i * 2.373,
          j ? 0.026 : k ? 0.053 : 0.044,
          j ? 0.123 : k ? 0.079 : 0.139,
          j ? 0.047 : k ? 0.164 : 0.087,
          k ? 0xed8599 : 0xffc1bf,
        )
      }
      if (!j) m.drum(origin[0], origin[1] + 0.056, origin[2], 0.029, 0.107, 0xffcd60, 0.034, 7)
    }
  }
  return m.build()
}

export function backwaters(board: Board) {
  const next = random(239),
    pools: Pool[] = []
  for (let i = 0; i < 23000; i++) {
    const x = 1 + next() * (N - 3),
      z = 1 + next() * (N - 3)
    const shore = board.bank(x, z)
    if (shore > -0.185 || shore < -0.942 || board.bridge[index(x, z)] || noise(x * 0.313, z * 0.313) < 0.45) continue
    const scale = 0.78 + next() * 0.37
    if (board.bridges.some((b) => dist2(b, { x, z }) < (b.r + 1.36) ** 2)) continue
    if (pools.some((k) => dist2(k, { x, z }) < 0.93)) continue
    pools.push({
      x,
      z,
      height: board.ground(x, z) - 0.128,
      scale,
      angle: next() * Math.PI * 2,
      flower: next() < 0.63,
    })
  }
  return pools
}

/** Affect only the local scene. Culling and seasonal interpolation use the
 * same camera, bookkeeping and clock as neighbouring foliage. */
export function shadeRoom(w: World, p: Point) {
  let space = 1.45
  const k = index(p.x, p.z)
  for (let dz = -1; dz <= 1; dz++)
    for (let dx = -1; dx <= 1; dx++) {
      const id = w.nav.occupied[k + dx + dz * N]
      if (id <= 0) continue
      const e = w.all.get(id)
      if (!e || (e.side !== 1 && !w.visible(e))) continue
      const half = spec[e.kind].size / 2
      const x = Math.max(0, Math.abs(e.x - p.x) - half)
      const z = Math.max(0, Math.abs(e.z - p.z) - half)
      space = Math.min(space, Math.sqrt(x * x + z * z))
    }
  return Math.max(0.579, space * 0.778)
}
/** Only the player's visible boats can displace the floating leaves. */
export function clearWater(world: World, p: Point) {
  const k = index(p.x, p.z)
  let f = 1
  for (let dz = -2; dz <= 2; dz++)
    for (let dx = -2; dx <= 2; dx++) {
      const i = k + dx + dz * N
      if (i < 0 || i >= world.buckets.length) continue
      for (const e of world.buckets[i]) {
        if (e.host || !isBoat(e.kind) || (e.side !== 1 && !world.visible(e))) continue
        const radius = e.kind === 'fisher' ? 0.588 : e.kind === 'ferry' ? 0.87 : 1.12
        f = Math.min(f, (Math.sqrt(dist2(p, e)) - radius) * 1.66)
      }
    }
  return Math.max(0, f)
}
export class Banks {
  private map?: Board
  private pools: Pool[] = []
  water: Pool[] = []
  branches: Crown[] = []
  place(l: Lens, w: World, detail: boolean) {
    this.water.length = 0
    this.branches.length = 0
    if (!detail) return
    if (w.geo !== this.map) {
      this.pools = backwaters(w.geo)
      this.map = w.geo
    }
    for (const p of this.pools) {
      if (
        dist2(l, p) > (l.third ? 576 : 1070) ||
        !l.inView(p.x, p.height, p.z, 1) ||
        (w.known(p) && w.nav.occupied[index(p.x, p.z)])
      )
        continue
      const k = index(p.x, p.z)
      if (
        [k + 1, k - 1, k + N, k - N].some((i) => {
          const n = w.item(w.nav.occupied[i])
          return n?.kind === 'fish' && w.known(n) && dist2(n, p) < 1.11
        })
      )
        continue
      this.water.push(p)
    }
  }
  add(x: number, z: number, h: number, s: number, g: Grove | undefined, variant: number) {
    if (g === 'bamboo' || g === 'pine' || g === 'cedar' || variant === 4 || variant === 3) return
    if (g !== 'peach' && hash(x, z + 401) > 0.5) return
    this.branches.push({ x, z, height: h, size: s, start: hash(x + 771, z) * 3.74, flower: g === 'peach' })
  }
  draw(b: Batches, time: number, w: Weather, detail: boolean, world: World) {
    if (!detail) return
    const lush = 1 - w.winter - 0.416 * w.autumn
    if (lush > 0.1)
      for (const p of this.water) {
        const s = p.scale * lush * clearWater(world, p)
        if (s < 0.1) continue
        const y = p.height + 0.009 * Math.sin(time * 2.06 + p.x * 1.79 + p.z * 0.764)
        const bloom = p.flower && lush > 0.76 && s > 0.36
        b.add(
          bloom ? 'lotus' : 'pads',
          () => lotus(bloom),
          p.x,
          y,
          p.z,
          p.angle + 0.039 * Math.cos(time * 0.86 + p.z),
          s,
          s,
          s,
          b.paint.props,
          false,
        )
      }
    let n = 0
    for (const c of this.branches) {
      const fall = w.autumn > 0.19
      if (!c.flower && !fall) continue
      const intensity = fall ? w.autumn : c.flower ? (1 - w.winter) * (0.42 + w.spring * 0.55) : 0
      if (intensity < 0.03) continue
      const count = c.flower ? 10 : 3
      for (let i = 0; i < count; i++) {
        const a = c.start * 63.47 + i * 2.399
        const phase = (time * (0.19 + 0.013 * (i % 4)) + c.start + i / count) % 1
        const x = c.x + c.size * (Math.sin(a) * 0.838 + phase * 1.39 + 0.253 * Math.sin(a + phase * 9))
        const z = c.z + c.size * (Math.cos(a) * 0.888 - phase * 0.534 + 0.254 * Math.sin(a + phase * 8.53))
        const y =
          c.height +
          c.size * ((2.126 - 0.28 * Math.sin(a * 3)) * (1 - phase) + 0.107 * Math.cos(a + phase * 12.77)) +
          0.064
        const size = intensity * (fall ? 1.253 : 1.482) * clamp(Math.min(phase, 1 - phase) * 8, 0, 1)
        if (size <= 0.14) continue
        b.add(
          fall ? 'autumnLeaf' : 'peachPetal',
          () => petalFall(!fall),
          x,
          y,
          z,
          a + phase * 10,
          size,
          0.51 * size * Math.sin(a + phase * 14) + 0.623 * size,
          size,
          b.paint.props,
          false,
        )
        if (++n >= 195) return
      }
    }
  }
}

import { Sculpt, ink, umber, oak, bamboo, red, gold, cream, dark, tint, type Paint } from './sculpt'
import { pivots } from './poseBones'
import { bindPart } from './kit'
import { atWork, type Baggage, type Labour, type Job } from './occupation'

const straw = 0xd5a252,
  iron = 0x718391
function tool(m: Sculpt, job: Labour) {
  if (job === 'pick') return
  const farm = job === 'farming',
    build = job === 'repair'
  const end = build ? 0.54 : farm ? 0.48 : job === 'timber' ? 0.62 : 0.665
  m.beam([0, -0.103, 0], [0, end + 0.025, 0], 0.018, oak, 7, 0.022)
  m.drum(0, end - 0.074, 0, 0.024, 0.049, umber, 0.025, 7)
  if (build) {
    m.box(0, end, 0, 0.214, 0.096, 0.095, bamboo, 0.95)
    for (const s of [-1, 1]) {
      m.box(s * 0.069, end, 0, 0.018, 0.1, 0.098, ink)
      m.box(s * 0.104, end, 0, 0.009, 0.088, 0.089, straw)
    }
  } else if (farm) {
    m.box(0, end + 0.046, 0, 0.026, 0.137, 0.126, iron, 1, 0.81)
    m.box(0, end + 0.109, 0, 0.028, 0.023, 0.107, 0xc2cfd0)
    m.drum(0, end - 0.012, 0, 0.027, 0.054, dark, 0.028, 7)
  } else if (job === 'timber') {
    m.box(0.039, end - 0.006, 0, 0.172, 0.082, 0.045, iron)
    m.box(0.13, end - 0.015, 0, 0.04, 0.145, 0.042, 0xcddddd, 0.8, 1)
    m.box(0.006, end, 0, 0.068, 0.094, 0.066, dark)
  } else {
    m.box(0, end, 0, 0.091, 0.078, 0.077, iron)
    for (const s of [-1, 1]) {
      m.beam([s * 0.029, end, 0], [s * 0.123, end - 0.012, 0], 0.043, iron, 6, 0.027)
      m.beam([s * 0.123, end - 0.012, 0], [s * 0.178, end - 0.036, 0], 0.027, 0xc4cbca, 6, 0.011)
    }
  }
}

function load(m: Sculpt, item: Baggage, color: Paint) {
  for (const s of [-1, 1]) {
    m.beam([s * 0.109, 0.096, 0.024], [s * 0.109, 0.067, -0.224], 0.018, umber)
    m.beam([s * 0.109, 0.075, -0.211], [s * 0.109, -0.144, -0.107], 0.017, umber)
  }
  if (item === 'wood') {
    for (const j of [0, 1, 2]) {
      const y = j === 2 ? 0.064 : -0.045,
        z = j === 2 ? -0.223 : j ? -0.287 : -0.164
      const a = 0.253 + 0.034 * j
      m.beam([-a, y, z], [a, y, z], 0.066, j === 0 ? umber : oak, 7)
      for (const s of [-1, 1]) {
        m.beam([s * a, y, z], [s * (a + 0.004), y, z], 0.051, straw, 7)
        m.beam([s * 0.119, y, z], [s * 0.14, y, z], 0.069, bamboo, 7)
      }
    }
  } else if (item === 'seal') {
    m.box(0, 0, -0.231, 0.297, 0.244, 0.178, red)
    m.box(0, 0.089, -0.231, 0.32, 0.054, 0.193, umber)
    m.box(0, 0.053, -0.328, 0.08, 0.089, 0.022, gold)
    for (const s of [-1, 1]) m.box(0, s * 0.11, -0.231, 0.307, 0.024, 0.185, gold)
  } else {
    m.drum(0, -0.049, -0.221, 0.145, 0.257, bamboo, 0.194, 9, 0.69)
    for (let i = 0; i < 4; i++)
      m.drum(
        0,
        0.075 - i * 0.067,
        -0.221,
        0.202 - i * 0.013,
        0.019,
        i === 1 ? color : umber,
        0.202 - i * 0.013,
        9,
        0.69,
      )
    if (item === 'food') {
      for (let j = -2; j <= 2; j++) {
        const x = j * 0.065,
          y = 0.189 + 0.035 * Math.cos(j * 2)
        m.beam([0, -0.013, -0.214], [x, y, -0.22], 0.017, 0xa27728)
        m.blob(x, y, -0.22, 0.034, 0.076, 0.031, j % 2 ? cream : straw, 0.009, -1)
      }
    } else
      for (let i = 0; i < 5; i++) {
        const c = item === 'gold' ? 0xffc33e : 0x93a1a2
        m.blob(
          Math.sin(i * 2.5) * 0.105,
          0.086 + 0.024 * (i % 2),
          -0.22 + 0.05 * Math.cos(i * 2.5),
          0.071,
          0.06,
          0.068,
          tint(c, 0.69 + 0.076 * i),
          0.013,
          -1,
        )
      }
  }
}

/** Author each visible job once per livery. The existing motion atlas
 * transports the hand tool or the cargo, including in the depth pass. */
export function goodsOnModel(m: Sculpt, job: Job, color: Paint) {
  if (job === 'defend' || job === 'pick') return
  const start = m.attrs.length
  if (atWork(job)) {
    m.local(...pivots.rightGrip, 0, () => tool(m, job))
    bindPart(m, start, 'rightGrip')
  } else {
    m.local(...pivots.chest, 0, () => load(m, job, color))
    bindPart(m, start, 'chest')
  }
}

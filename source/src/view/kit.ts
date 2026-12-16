import { archer, isHero, type Unit } from '../game/catalog'
import { seatedJoints } from './mountBones'
import { shieldBearer, insignia } from './insignia'
import { pivots, arrowLength, boneId, longSleeve, rangerSleeve, slidingGrip, type Limb } from './poseBones'
import { Sculpt, type V, type Paint, ink, umber, oak, bamboo, dark, red, gold, cream, tint } from './sculpt'

export const twoHands = (k: Unit) => k === 'pike' || k === 'zhao' || k === 'zhang' || k === 'huan' || k === 'rider'
export const reachOf = (k: Unit) => (twoHands(k) ? 1.153 : isHero(k) ? 0.918 : 0.742)
const skin = 0xe5a66e,
  steel = 0xd2e6ee
// Position, normal and shadow vertices for a piece all share its pivot. The
// original models also have a simpler far-distance rig, with different IDs.
export function bindPart(m: Sculpt, start: number, part: Limb, cloth = false) {
  const id = boneId(part) + (cloth ? 16 : 0)
  const [x, y, z] = pivots[part]
  for (let i = start; i < m.attrs.length; i += 4) {
    m.attrs[i] = id
    m.attrs[i + 1] = x
    m.attrs[i + 2] = y
    m.attrs[i + 3] = z
  }
}
function equipment(m: Sculpt, k: Unit, c: Paint, left: boolean, sage: boolean) {
  if (k === 'ranger') {
    if (left) return
    m.box(0, 0.046, 0.099, 0.057, 0.059, 0.521, oak, 0.86, 0.94)
    m.box(0, 0.008, 0.005, 0.049, 0.111, 0.047, umber)
    for (const s of [-1, 1]) {
      m.beam([0, 0.051, 0.305], [s * 0.192, 0.061, 0.307], 0.026, ink, 6, 0.021)
      m.beam([s * 0.192, 0.061, 0.307], [s * 0.311, 0.078, 0.232], 0.022, oak, 6, 0.015)
      m.blob(s * 0.311, 0.078, 0.232, 0.023, 0.02, 0.022, gold, 0.008, -1)
      m.box(s * 0.028, 0.047, 0.092, 0.009, 0.031, 0.303, c)
    }
    for (const z of [-0.108, 0.205, 0.318]) m.box(0, 0.044, z, 0.071, 0.062, 0.028, gold)
    return
  }
  if (archer(k)) {
    if (!left) return
    for (const s of [-1, 1]) {
      m.beam([0, 0, 0], [0.034, 0, s * 0.197], 0.023, umber, 6, 0.019)
      m.beam([0.034, 0, s * 0.197], [0.149, 0, s * 0.359], 0.021, bamboo, 6, 0.013)
      m.beam([0.149, 0, s * 0.359], [0.118, 0, s * 0.408], 0.012, gold)
    }
    return
  }
  if (left) {
    if (shieldBearer(k)) insignia(m, k, c, 0, true, true)
    if (k === 'guard')
      m.local(0, 0, 0.069, 0, () => {
        m.box(0, 0, 0, 0.327, 0.457, 0.057, umber, 0.88)
        m.box(0, 0, 0.037, 0.268, 0.405, 0.03, c, 0.88)
        for (const a of [-1, 1]) {
          m.beam([a * 0.124, -0.169, 0.051], [a * 0.112, 0.173, 0.051], 0.011, cream, 5)
          for (const b of [-1, 1]) m.beam([0, a * 0.123, 0.052], [b * 0.094, 0, 0.052], 0.012, gold, 5)
        }
        m.blob(0, 0, 0.071, 0.068, 0.067, 0.04, gold, 0.023)
      })
    return
  }
  if (sage) {
    for (let j = -3; j <= 3; j++) {
      const d = 0.39 - 0.009 * j * j
      m.beam([0, 0.022, 0], [j * 0.052, d, 0], 0.023, j % 2 ? cream : 0xf6f5d6, 6, 0.032)
      m.beam([j * 0.052, d, 0], [j * 0.058, d + 0.061, 0], 0.03, 0xfff6d9, 6, 0.002)
    }
    m.beam([0, -0.11, 0], [0, 0.112, 0], 0.018, bamboo)
    m.drum(0, 0.083, 0, 0.057, 0.032, c, 0.069, 6)
    return
  }
  const tip = reachOf(k)
  if (twoHands(k)) {
    m.beam([0, -0.384, 0], [0, tip - 0.186, 0], 0.021, k === 'zhao' ? ink : oak, 7)
    m.drum(0, -0.379, 0, 0.029, 0.069, gold, 0.025, 7)
    m.drum(0, tip - 0.254, 0, 0.029, 0.11, red, 0.037, 7)
    m.drum(0, tip - 0.208, 0, 0.043, 0.037, gold, 0.04, 7)
    m.drum(0, tip - 0.111, 0, 0.061, 0.222, steel, 0.003, 5, 0.57)
    for (const a of [-1, 1])
      m.beam([a * 0.033, tip - 0.203, 0], [a * 0.096, tip - 0.408, 0.02], 0.028, red, 5, 0.003)
  } else {
    const edge = tip - 0.056
    m.drum(0, -0.015, 0, 0.023, 0.249, umber, 0.022, 7)
    m.drum(0, -0.133, 0, 0.038, 0.039, gold, 0.03, 8)
    m.box(0, 0.089, 0, 0.172, 0.039, 0.071, gold, 0.8)
    m.drum(0, (edge + 0.104) * 0.5, 0, 0.046, edge - 0.101, steel, 0.035, 4, 0.5)
    m.drum(0, tip - 0.029, 0, 0.035, 0.059, 0xf7fbff, 0.001, 4, 0.5)
    m.box(0, 0.112, 0, 0.066, 0.037, 0.049, ink)
    if (isHero(k)) {
      m.beam([0, -0.145, 0], [0.047, -0.252, 0.084], 0.024, red, 5, 0.014)
      m.blob(0, 0.086, 0.033, 0.019, 0.017, 0.013, c, 0.013, -1)
    }
  }
}
// Skin the tips to the curved stave and the middle to the virtual
// attachment shared by both hands. The shot starts at the very same marker.
function bowstring(m: Sculpt, c: Paint, ranger = false) {
  const [x, y, z] = pivots.nock
  const start = m.attrs.length
  const end = ranger ? 'rightGrip' : 'leftGrip'
  for (const s of [-1, 1]) m.beam([x, y, z], [x, y, z + s * (ranger ? 0.311 : 0.408)], 0.0047, cream, 4, 0.0036)
  bindPart(m, start, 'nock')
  for (let i = start; i < m.attrs.length; i += 4) {
    const j = (i / 4) * 3
    if (Math.abs(m.verts[j + 2] - z) < 0.25) continue
    m.attrs[i] = boneId(end)
    m.attrs[i + 1] = pivots[end][0]
    if (ranger) {
      const dx = m.verts[j] - x,
        dz = m.verts[j + 2] - z
      m.verts[j] = pivots[end][0] + dz
      m.verts[j + 1] += 0.078
      m.verts[j + 2] = pivots[end][2] + 0.232 - dx
    }
  }
  const mark = m.attrs.length
  m.local(x, y, z, 0, () => {
    m.beam([0, 0, 0], [-arrowLength + 0.061, 0, 0], 0.0106, bamboo, 6, 0.0084)
    m.beam([-arrowLength + 0.079, 0, 0], [-arrowLength, 0, 0], 0.033, steel, 5, 0.001)
    m.beam([-0.022, 0, 0], [-0.139, 0, 0], 0.023, c, 4, 0.01)
    for (const s of [-1, 1]) m.beam([-0.011, s * 0.022, 0], [-0.114, 0, 0], 0.012, cream, 4, 0.009)
  })
  bindPart(m, mark, 'nock', true)
}
export function joints(
  m: Sculpt,
  k: Unit,
  c: Paint,
  coat: Paint,
  riding: boolean,
  sage: boolean,
  armor: boolean,
  elite: boolean,
  empty = false,
) {
  const trim = isHero(k) || elite ? gold : cream
  const part = (name: Limb, model: () => void) => {
    const i = m.attrs.length
    model()
    bindPart(m, i, name)
    if (name === 'leftGrip' || name === 'leftElbow') {
      const flag = twoHands(k) ? longSleeve : k === 'ranger' ? rangerSleeve : 0
      if (flag) for (let j = i; j < m.attrs.length; j += 4) m.attrs[j] += flag
    }
  }
  const point = (name: Limb): V => [...pivots[name]]
  for (const hand of ['right', 'left'] as const) {
    const a = hand === 'left' ? 1 : -1
    const hip = point((hand + 'Thigh') as Limb),
      knee = point((hand + 'Knee') as Limb),
      ankle = point((hand + 'Foot') as Limb)
    const arm = point((hand + 'Arm') as Limb),
      elbow = point((hand + 'Elbow') as Limb),
      grip = point((hand + 'Grip') as Limb)
    if (!riding) {
      part(`${hand}Thigh`, () => {
        m.beam(hip, knee, 0.076, coat, 7, 0.057)
        m.blob(...knee, 0.061, 0.063, 0.059, ink, 0.018, -1)
      })
      part(`${hand}Knee`, () => {
        m.beam(knee, ankle, 0.062, ink, 7, 0.048)
        m.drum(knee[0], knee[1] - 0.038, 0.015, 0.067, 0.029, umber, 0.066, 7)
        m.drum(knee[0], knee[1] - 0.071, 0.011, 0.066, 0.012, c, 0.064, 7)
      })
      part(`${hand}Foot`, () => {
        m.box(ankle[0], ankle[1], 0.018, 0.105, 0.087, 0.174, dark, 0.89, 0.72)
        m.box(ankle[0], ankle[1] - 0.041, 0.018, 0.112, 0.019, 0.184, ink)
      })
    }
    part(`${hand}Arm`, () => {
      m.beam(arm, elbow, 0.078, coat, 7, 0.063)
      m.blob(...arm, 0.089, 0.081, 0.1, armor ? c : coat, 0.018)
      if (armor || isHero(k)) {
        m.beam([0.207 * a, 0.648, 0], [0.266 * a, 0.648, 0], 0.091, tint(coat, 1.22), 7, 0.098)
        m.beam([0.257 * a, 0.648, 0], [0.271 * a, 0.648, 0], 0.1, trim, 7, 0.102)
      }
      m.blob(...elbow, 0.061, 0.062, 0.063, coat, 0.035, -1)
    })
    part(`${hand}Elbow`, () => {
      m.beam(elbow, grip, 0.066, sage ? coat : c, 7, 0.046)
      m.beam([a * 0.39, 0.648, -0.003], [a * 0.485, 0.648, 0.002], 0.061, armor ? ink : coat, 7, 0.052)
      m.beam([a * 0.468, 0.648, 0], [a * 0.489, 0.648, 0.002], 0.056, trim, 7, 0.054)
    })
    part(`${hand}Grip`, () => {
      m.blob(...grip, 0.056, 0.058, 0.055, skin, 0.02)
    })
    if (!empty) {
      const first = m.attrs.length
      part(`${hand}Grip`, () => m.local(...grip, 0, () => equipment(m, k, c, hand === 'left', sage)))
      if (hand === 'right' && twoHands(k)) for (let i = first; i < m.attrs.length; i += 4) m.attrs[i] = slidingGrip
    }
  }
  if (archer(k)) bowstring(m, c, k === 'ranger')
}
export function seated(m: Sculpt, coat: Paint) {
  for (const s of [-1, 1]) {
    const { hip, knee, ankle } = seatedJoints(s)
    m.beam(hip, knee, 0.076, coat, 6, 0.062)
    m.blob(...knee, 0.068, 0.073, 0.068, coat, 0.024, -1)
    m.beam(knee, ankle, 0.061, ink, 6, 0.047)
    m.box(ankle[0], ankle[1], 0.02, 0.099, 0.094, 0.17, dark)
    m.box(ankle[0], ankle[1] - 0.049, 0.049, 0.116, 0.023, 0.08, gold)
  }
}

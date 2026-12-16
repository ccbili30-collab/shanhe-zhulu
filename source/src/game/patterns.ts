import type { World, Side } from './world'
import type { Unit } from './catalog'
import { rule, type Script, type Gate, type Test, type Effect, type Outcome, type Rule } from './playbook'
import { cell, clamp, dist2, index, inside, N, pos, type Point } from './land'
import { calendar } from './seasons'

export const scripts = ['ride', 'larder', 'defend', 'treaty', 'watch'] as const
export type Pattern = (typeof scripts)[number]
const toward = (a: Point, b: Point, f: number) => ({
  x: Math.round(a.x + (b.x - a.x) * f),
  z: Math.round(a.z + (b.z - a.z) * f),
})
export function capital(w: World, s: Side) {
  return pos(w.structures.find((b) => b.side === s && b.hp > 0 && b.kind === 'hall') ?? w.capital(s))
}
export function pin(p: Point) {
  return { x: clamp(Math.round(p.x), 0, N - 1), z: clamp(Math.round(p.z), 0, N - 1) }
}
function nearest(w: World, p: Point) {
  return w.towns.map((t, i) => ({ i, d: dist2(t, p) })).sort((a, b) => a.d - b.d)[0]?.i ?? 0
}
export function condition(w: World, type: Test, p: Point): Gate {
  const side = 1
  switch (type) {
    case 'clock':
      return { type, n: 60 }
    case 'stock':
      return { type, side, n: 1000, res: 'food', less: false }
    case 'area':
      return { type, side, n: 4, kind: 'army', p: pin(p), r: 6, less: false }
    case 'count':
      return { type, side, n: 3, kind: 'house', less: false }
    case 'population':
      return { type, side, n: 45, less: false }
    case 'seals':
      return { type, side, n: 2, less: false }
    case 'commerce':
      return { type, side, n: 1200, less: false }
    case 'age':
      return { type, side, n: 2, less: false }
    case 'town':
      return { type, side, town: nearest(w, p) }
    case 'study':
      return { type, side, book: 'till' }
    case 'season':
      return { type, season: calendar(w).phase }
  }
}
export function outcome(w: World, type: Effect, p: Point): Outcome {
  switch (type) {
    case 'news':
      return { type, p: pin(p) }
    case 'grant':
    case 'take':
      return { type, side: 1, res: 'wood', n: 250 }
    case 'army':
      return { type, side: 1, n: 6, unit: 'guard', p: pin(p) }
    case 'move':
      return { type, side: 2, p: pin(capital(w, 2)), r: 18, kind: 'army', to: pin(p) }
    case 'climate':
      return { type, season: 'winter', sky: 'snow', fixed: false }
    case 'victory':
      return { type, side: 1 }
  }
}
const time = (n: number): Gate => ({ type: 'clock', n })
const held = (kind: 'hall' | 'liubei', side: Side = 1): Gate => ({ type: 'count', side, kind, n: 0, less: true })
const losing: Outcome = { type: 'victory', side: 2 },
  winning: Outcome = { type: 'victory', side: 1 }
const food = (n: number): Gate => ({ type: 'stock', res: 'food', side: 1, less: false, n })
export const custom = (p: Point): Rule => rule('军情送达', time(60), { type: 'news', p: pin(p) })
export const emptyScript = (p: Point): Script => ({ title: '新编战记', intro: '', rules: [custom(p)] })
/** The defaults are editable. Use actual towns and capitals in the current
 * copy, never hard-code the Chengdu coordinates into another board. */
export function pattern(w: World, k: Pattern): Script {
  const home = capital(w, 1),
    rival = capital(w, 2)
  const town = nearest(w, home),
    target = w.towns[town] ?? w.geo.RIVAL,
    at = pin(target)
  const g = toward(home, rival, 0.35)
  const grain = Math.floor(w.teams[1].stock.food) + 600
  const destroyed = rule('府衙失守', held('hall'), losing)
  const deadline = (n: number) => rule('时限已过', time(n), losing)
  if (k === 'ride') {
    const next =
      w.towns
        .filter((t) => t !== target && dist2(t, rival) > 300)
        .sort((a, b) => Math.abs(Math.sqrt(dist2(a, at)) - 72) - Math.abs(Math.sqrt(dist2(b, at)) - 72))[0] ??
      w.geo.HOME
    return {
      title: '一骑报信',
      intro:
        '指挥刘备或按 V 亲临。先到' +
        target.name +
        '取信，驻留三秒。再前往' +
        next.name +
        '停留五秒。共限三分钟，刘备退阵则任务失败。',
      rules: [
        rule('主公退阵', held('liubei'), losing),
        rule('骤雨过山', time(24), { type: 'climate', season: 'summer', sky: 'rain', fixed: false }),
        rule(
          '在' + target.name + '取信',
          { type: 'area', kind: 'liubei', n: 1, less: false, p: at, r: 7, side: 1 },
          { type: 'news', p: pin(next) },
          { hold: 3 },
        ),
        rule(
          '军报送至' + next.name,
          { type: 'area', kind: 'liubei', n: 1, less: false, p: pin(next), r: 7, side: 1 },
          winning,
          { hold: 5, chain: true },
        ),
        deadline(180),
      ],
    }
  }
  if (k === 'larder') {
    return {
      title: '秋收济城',
      intro: '新粮入库可换来木材。六分钟内备足 ' + grain + ' 粮，并建成五座稻田。秋后转冬，农收会随物产规则变化。',
      rules: [
        destroyed,
        rule('开仓迎秋', time(1), { type: 'climate', season: 'autumn', sky: 'clear', fixed: false }),
        rule('县中送来木料', food(grain - 340), { type: 'grant', side: 1, res: 'wood', n: 170 }),
        rule('粮仓充实，五田丰登', food(grain), winning, {
          also: { type: 'count', side: 1, kind: 'field', less: false, n: 5 },
        }),
        deadline(360),
      ],
    }
  }
  if (k === 'defend') {
    const raid = (text: string, n: number, unit: Unit, count: number): Rule =>
      rule(text, time(n), { type: 'army', side: 2, p: g, to: home, n: count, unit })
    return {
      title: '孤城待援',
      intro: '守住至少一座府衙四分钟。前线三次来袭，守到第二分钟可获援军。城外仍有原局的部队和物产。',
      rules: [
        destroyed,
        raid('前哨传报，赤旗初至', 25, 'guard', 7),
        raid('赤骑入境', 88, 'rider', 9),
        rule('守军来援', time(120), { type: 'army', side: 1, p: home, n: 8, unit: 'pike' }),
        raid('赤旗大队逼城', 162, 'guard', 16),
        rule('城门犹在，援军已抵', time(240), winning),
      ],
    }
  }
  if (k === 'treaty' && w.towns.length) {
    return {
      title: '与县为盟',
      intro:
        '派兵前往' +
        target.name +
        '，可配合郡县政令赢得支持。八分钟内控制县城满二十秒，取得商队资助后再让六名军士驻在附近三十秒。',
      rules: [
        destroyed,
        rule(
          '乡里献金',
          { type: 'town', side: 1, town },
          { type: 'grant', side: 1, res: 'gold', n: 350 },
          { hold: 20 },
        ),
        rule('乡约已成', { type: 'area', kind: 'army', p: at, side: 1, r: 8, less: false, n: 6 }, winning, {
          hold: 30,
          chain: true,
          also: { type: 'town', side: 1, town },
        }),
        deadline(480),
      ],
    }
  }
  return {
    title: '两城风物',
    intro: '开放推演。两城各获百姓，随后秋雨生粮，冬日开仓。可以在造境中开启双方自治，观察各自的发展。',
    rules: [
      ...([1, 2] as const).map((s) =>
        rule((s === 1 ? '青' : '赤') + '旗招徕流民', time(10), {
          type: 'army',
          side: s,
          n: 4,
          p: capital(w, s),
          unit: 'worker',
        }),
      ),
      rule('秋雨绵绵', time(20), { type: 'climate', season: 'autumn', sky: 'rain', fixed: true }),
      rule(
        '两地收粮',
        { type: 'season', season: 'autumn' },
        { type: 'grant', side: 1, res: 'food', n: 110 },
        { gap: 30, times: 3 },
      ),
      rule(
        '赤旗收粮',
        { type: 'season', season: 'autumn' },
        { type: 'grant', side: 2, res: 'food', n: 110 },
        { gap: 30, times: 3 },
      ),
      rule('岁末降雪', time(106), { type: 'climate', season: 'winter', sky: 'snow', fixed: true }),
      rule('春风解冻', time(196), { type: 'climate', season: 'spring', sky: 'auto', fixed: false }),
    ],
  }
}
// Pick an open cell rather than an occupied civic centre. The marker is the
// centre of an area, so the final cell can be within the gate radius.
export function arrivalCell(w: World, p: Point, r: number, s: Side, from: Point) {
  const net = w.nav.network(s),
    home = net[w.nav.nearest(from, s)]
  if (!home) return
  let best: number | undefined,
    d = Infinity
  for (let z = Math.ceil(p.z - r); z <= p.z + r; z++)
    for (let x = Math.ceil(p.x - r); x <= p.x + r; x++) {
      if (!inside(x, z, 1)) continue
      const k = index(x, z),
        a = dist2(cell(k), p)
      if (a <= r * r && a < d && net[k] === home) {
        best = k
        d = a
      }
    }
  return best === undefined ? undefined : cell(best)
}

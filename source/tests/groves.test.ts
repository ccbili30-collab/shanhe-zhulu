import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Game } from '../src/game/game'
import { boardFor, regions } from '../src/game/geography'
import { dist2, index } from '../src/game/land'
import { fingerprint } from '../src/game/chronicle'
import { backwaters, clearWater, shadeRoom } from '../src/view/banks'
import { grove, species } from '../src/view/groves'

test('foliage uses a bounded three-level geometry budget with compatible silhouettes', () => {
  for (const k of ['willow', 'bamboo', 'peach', 'cedar', 'pine'] as const) {
    const n: number[] = []
    const tops: number[] = []
    for (const l of [0, 1, 2] as const) {
      const g = grove(k, l)
      const positions = g.getAttribute('position')
      n.push(positions.count / 3)
      g.computeBoundingBox()
      tops.push(g.boundingBox!.max.y)
      for (const key of ['color', 'normal', 'position']) {
        const a = g.getAttribute(key)
        assert(a.array.every(Number.isFinite))
        assert.equal(a.count, positions.count)
      }
      g.dispose()
    }
    assert(n[0] <= 100 && n[1] <= 1300 && n[2] <= 3400 && n[0] < n[1] && n[1] < n[2], k + ': ' + n)
    assert(Math.max(...tops) - Math.min(...tops) < 0.68, k + ': ' + tops)
  }
})
test('backwaters prefer the shallow river edges and leave room around all bridges', () => {
  for (const region of regions) {
    const map = boardFor(region),
      water = backwaters(map)
    assert(water.length > 8 && water.length < 540)
    assert.deepEqual(backwaters(map), water)
    for (const [i, p] of water.entries()) {
      assert(map.bank(p.x, p.z) < -0.18 && map.bank(p.x, p.z) > -1)
      assert(!map.bridge[index(p.x, p.z)])
      assert.equal(p.height, map.ground(p.x, p.z) - 0.128)
      assert(map.bridges.every((b) => dist2(b, p) >= (b.r + 1.36) ** 2))
      assert(water.slice(i + 1).every((q) => dist2(q, p) > 0.926))
    }
  }
})
test('boats out of sight do not displace river plants and species choices do not touch simulation state', () => {
  const w = new Game()
  const pond = backwaters(w.geo).find((t) => !w.visible(t) && !w.at(t) && w.geo.water[index(t.x, t.z)])!
  const e = w.spawn(2, 'ferry', pond)
  w.reindex()
  assert.equal(clearWater(w, pond), 1)
  w.sight[index(e.x, e.z)] = 1
  assert.equal(clearWater(w, pond), 0)
  const before = fingerprint(w)
  for (const n of w.landscape())
    if (n.kind === 'tree') {
      species(w.geo, n.x, n.z, 0)
      shadeRoom(w, n)
    }
  assert.equal(fingerprint(w), before)
})

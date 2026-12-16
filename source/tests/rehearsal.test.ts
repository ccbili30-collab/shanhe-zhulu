import { test } from 'node:test'
import assert from 'node:assert/strict'
import { exerciseKeys, exercises, Rehearsal, fps, subframes, isExercise, describeCue } from '../src/game/rehearsal'
import { isHero, type Unit } from '../src/game/catalog'
import { Projector } from '../src/view/projector'
import { TICK } from '../src/game/time'

test('practice films contain only ordinary units, and index real events to the first render subframe', () => {
  assert(!isExercise('toString') && !isExercise(null) && isExercise('bow'))
  assert.equal(fps, subframes * TICK)
  for (const key of exerciseKeys) {
    const r = new Rehearsal(key)
    const first = r.frames[0].units
    assert.equal(
      first.length,
      { field: 100, flank: 3, brace: 2, clash: 2, foot: 2, side: 2, bow: 2, saddle: 6, volley: 12 }[key],
    )
    assert.equal(r.last + 1, exercises[key].ticks * subframes)
    assert(r.cues.length >= 2)
    for (const shot of r.frames)
      for (const p of shot.units) {
        assert(!isHero(p.kind as Unit))
        assert(r.board.nav.clear(p.x, p.z, p.side))
      }
    for (const cue of r.cues) {
      assert.equal(cue.frame % subframes, 0)
      const frame = r.frames[cue.frame / subframes]
      if (cue.label === '疾步') assert(frame.units[0].rhythm?.burst)
      else
        assert(
          frame.effects.some((f) => f.start === cue.frame / subframes + 1 && describeCue(f)?.label === cue.label),
        )
    }
    if (key === 'foot') {
      assert.deepEqual(
        r.cues.slice(0, 2).map((c) => [c.frame, c.label]),
        [
          [24, '守正'],
          [60, '回击'],
        ],
      )
    }
    if (key === 'saddle') assert(r.cues.some((c) => c.label === '落马'))
    if (key === 'bow')
      assert.deepEqual(
        r.cues.slice(0, 2).map((c) => c.label),
        ['离手', '命中'],
      )
  }
})
test('a scrub across a dismount restores the same actors and excludes an already retired rider', () => {
  const r = new Rehearsal('saddle')
  const row = r.cues.find((c) => c.label === '落马')!.frame
  const original = r.board.all.get(r.opponent)
  const signature = () => JSON.stringify({ tick: r.board.tick, units: r.board.units, effects: r.board.effects })
  const initial = signature()
  assert(original)
  assert.equal(r.setFrame(row), 0)
  const fall = signature()
  assert(!r.board.all.has(original.id))
  assert(Math.abs(r.setFrame(row - 1) - (subframes - 1) / subframes) < 1e-12)
  assert.equal(r.board.all.get(original.id), original)
  r.setFrame(Infinity)
  assert.equal(r.board.tick, exercises.saddle.ticks)
  r.setFrame(row)
  assert.equal(signature(), fall)
  r.setFrame(-24)
  assert.equal(signature(), initial)
  assert(r.board.units.every((p) => r.board.all.get(p.id) === p && r.board.people.includes(p)))
})
test('rapid jumps keep the prescribed camera and order track, even when the lead changes direction', () => {
  for (const key of ['foot', 'side'] as const) {
    const m = new Projector(key)
    const trace = m.path.map((p) => ({ ...p })),
      pose = structuredClone(m.tape.frames)
    for (const f of [5, 22, 1, 142, 199, 0, 12, 51, 18]) {
      m.tape.setFrame(f)
      m.orbit(-100, 95)
      m.scale(0.6)
    }
    m.reset()
    assert.equal(m.zoom, 1)
    assert.equal(m.elevation, 0)
    assert.equal(m.azimuth, 0)
    assert.deepEqual(m.path, trace)
    assert.deepEqual(m.tape.frames, pose)
    for (let i = 1; i < trace.length; i++) {
      const a = trace[i - 1],
        b = trace[i]
      assert(Math.abs(b.yaw - a.yaw) < 0.088, key + ' turn ' + i)
      assert(Math.abs(b.height - a.height) < 0.12)
    }
  }
})

import { expect, test } from 'bun:test'
import { framebuffer, loadArt, loadBlood } from './blood-abi'
import { race, runRace } from './physics'
import { summarize } from './stats'

const bytes = await Bun.file('src/bin/logo-physics.wasm').arrayBuffer()
await loadBlood(bytes)
await loadArt(Uint8Array.from(Bun.gunzipSync(await Bun.file('src/bin/track-art.bin.gz').bytes())).buffer)

test('the framebuffer is opaque, deterministic, and changes with both camera and hull controls', () => {
  expect(WebAssembly.Module.imports(new WebAssembly.Module(bytes))).toEqual([])
  const sim = race(314159, 'track')
  try {
    const { ptr, read } = framebuffer()(728, 430)
    const paint = (flags: number) => {
      sim.render(ptr, 728, 430, 1, 1, flags)
      return read().slice()
    }
    const first = paint(0)
    const distinct = new Set(new Uint32Array(first.buffer))
    expect(distinct.size).toBeGreaterThan(100)
    expect([...distinct].every(px => (px >>> 24) === 255)).toBe(true)
    expect(paint(0)).toEqual(first)
    expect(paint(1)).not.toEqual(first)
    expect(paint(2)).not.toEqual(first)
  } finally { sim.dispose() }
})

test('spectator timing, standings and direct worker racing finish the same replay', () => {
  const sim = race(314159, 'track')
  try {
    let view = sim.spectate(0, 1, false, false)
    expect(Array.from(view.ids, id => sim.entrants[id].lane)).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    for (let i = 0; i < 650 && !view.complete; i++) view = sim.spectate(1 / 60, 4, true, false)
    expect(view.complete).toBe(true)
    expect(view.finished).toBe(8)
    const actual = sim.results(), expected = runRace(314159, 'track')
    for (const [i, result] of actual.entries()) {
      expect(result.finish!).toBeCloseTo(expected[i].finish!, 5)
      expect(result.lane).toBe(expected[i].lane)
    }
    expect(view.ids[0]).toBe(7)
  } finally { sim.dispose() }
})

test('Blood reports exact ties, no-winner runs, even medians and per-sector durations', () => {
  const fixture = (seed: number, a: number, b: number) => ({ seed, results: Array.from({ length: 8 }, (_, lane) => {
    const finish = lane === 2 ? a : lane === 5 ? b : -1
    return { lane, finish: finish < 0 ? null : finish, turns: Math.max(0, finish) * 2, peakSpeed: lane,
      splits: finish < 0 ? [] : [1, 2, 3, 4, 5, finish] }
  }) })
  const result = summarize([fixture(42, 6, 6), fixture(43, 12, 8), fixture(44, -1, -1), fixture(45, -1, 9)])
  expect(result.noWinner).toBe(1)
  expect(result.record).toEqual({ id: 2, seed: 42, seconds: 6 })
  expect(result.logos[2]).toMatchObject({ wins: 1, finish: 9, finished: 2, spin: 2 })
  expect(result.logos[2].splits[5]).toEqual({ count: 2, seconds: 4 })
  expect(result.logos[5].wins).toBe(2)
  expect(result.pairs[2 * 8 + 5]).toBe(1)
  expect(result.pairs[5 * 8 + 2]).toBe(2)
  expect(result.decisions[5 * 8 + 2]).toBe(3)
})

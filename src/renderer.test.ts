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
    // Read the live WASM view before a second race can grow memory and detach it.
    const winner = view.ids[0]
    const actual = sim.results(), expected = runRace(314159, 'track')
    for (const [i, result] of actual.entries()) {
      expect(result.finish!).toBeCloseTo(expected[i].finish!, 5)
      expect(result.lane).toBe(expected[i].lane)
    }
    expect(winner).toBe(7)
  } finally { sim.dispose() }
})

test('Blood reports exact ties, no-winner runs, even medians and per-sector durations', () => {
  const fixture = (seed: number, a: number, b: number) => ({ seed, results: Array.from({ length: 8 }, (_, lane) => {
    const finish = lane === 2 ? a : lane === 5 ? b : -1
    return { lane, finish: finish < 0 ? null : finish, turns: Math.max(0, finish) * 2, peakSpeed: lane, impacts: 0,
      splits: finish < 0 ? [] : [1, 2, 3, 4, 5, finish] }
  }) })
  const result = summarize([fixture(42, 6, 6), fixture(43, 12, 8), fixture(44, -1, -1), fixture(45, -1, 9)])
  expect(result.noWinner).toBe(1)
  expect(result.record).toEqual({ id: 2, seed: 42, seconds: 6 })
  expect(result.logos[2]).toMatchObject({ wins: 1, finish: 9, finished: 2, spin: 2 })
  expect(result.logos[2].splits[5]).toEqual({ count: 2, seconds: 4 })
  expect(result.logos[5].wins).toBe(2)
  expect(result.pairs[2 * 10 + 5]).toBe(1)
  expect(result.pairs[5 * 10 + 2]).toBe(2)
  expect(result.decisions[5 * 10 + 2]).toBe(3)
})

test('chaos is seeded, race-changing and shared by the spectator and worker', () => {
  const seed = 314159
  const baseline = runRace(seed, 'track')
  const batch = runRace(seed, 'track', true)
  expect(batch).toEqual(runRace(seed, 'track', true))
  expect(batch.map(x => x.lane)).toEqual(baseline.map(x => x.lane))
  expect(baseline.every(x => x.impacts === 0)).toBe(true)
  expect(batch.reduce((all, x) => all | x.impacts, 0)).toBe(7)
  expect(batch.map(x => x.finish)).not.toEqual(baseline.map(x => x.finish))
  const sim = race(seed, 'track', true)
  try {
    const codes = new Set<number>()
    for (let i = 0; i < 450; i++) {
      const now = sim.spectate(1 / 60, 4, true, false)
      if (now.event) codes.add(now.event)
      if (now.complete) break
    }
    expect([...codes].sort()).toEqual([1, 2, 3])
    sim.results().forEach((x, i) => {
      expect(x.impacts).toBe(batch[i].impacts)
      if (x.finish === null) expect(batch[i].finish).toBeNull()
      else expect(x.finish).toBeCloseTo(batch[i].finish!, 5)
    })
    const report = summarize([{ seed, results: batch }])
    for (let i = 0; i < 3; i++) {
      expect(report.hits[i]).toBe(batch.filter(x => x.impacts & (1 << i)).length)
      expect(report.hitDNFs[i]).toBe(batch.filter(x => (x.impacts & (1 << i)) && x.finish === null).length)
    }
  } finally { sim.dispose() }
})

test('the expanded ten-logo grid delivers ten distinct lanes, collisions and reports', () => {
  const seed = 314159
  const sim = race(seed, 'track', true, 10)
  try {
    const start = sim.spectate(0, 1, false, false)
    expect(Array.from(start.ids, id => sim.entrants[id].lane)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(sim.roundness(8)).toBeGreaterThan(0.25)
    expect(sim.roundness(9)).toBeGreaterThan(0.25)
    const { ptr, read } = framebuffer()(390, 450)
    sim.render(ptr, 390, 450, 1, 1, 0)
    expect(new Set(new Uint32Array(read().slice().buffer)).size).toBeGreaterThan(100)
    const outcomes = runRace(seed, 'track', true, 10)
    expect(outcomes.length).toBe(10)
    expect(outcomes.filter(x => x.finish !== null).length).toBeGreaterThan(8)
    expect(outcomes).toEqual(runRace(seed, 'track', true, 10))
    expect(outcomes.reduce((hits, x) => hits | x.impacts, 0)).toBe(7)
    const summary = summarize([{ seed, results: outcomes }], 10)
    expect(summary.lanes.length).toBe(10)
    expect(summary.logos.length).toBe(10)
    expect(summary.decisions[8 * 10 + 9]).toBe(1)
  } finally { sim.dispose() }
})

import { loadBlood } from "./blood-abi"
import { expect, test } from 'bun:test'
import { race, runRace, trialSeed } from './physics'
import { rollTest } from './rig'
import { interval, summarize } from './stats'
import shapes from './shapes.json'

await loadBlood(await Bun.file("src/bin/logo-physics.wasm").arrayBuffer())

const DEFAULT_SEED = 314159

test('identical settings and seed reproduce complete trajectories and all split times', () => {
  const a = race(DEFAULT_SEED, 'track'), b = race(DEFAULT_SEED, 'track')
  while (!a.done()) {
    a.step(); b.step()
    if (Math.round(a.seconds * 120) % 30 === 0) {
      expect(a.snapshot()).toEqual(b.snapshot())
    }
  }
  expect(a.results()).toEqual(b.results())
  expect(a.results()).toEqual(runRace(DEFAULT_SEED, 'track'))
  for (const entrant of a.results()) {
    expect(entrant.splits.length).toBe(6)
    expect(entrant.splits.toSorted((x, y) => x - y)).toEqual(entrant.splits)
    expect(entrant.finish).toBe(entrant.splits[5])
  }
  a.dispose(); b.dispose()
})

test('shuffle uses every lane once and places every entrant in every slot over the sample', () => {
  const slots = Array.from({ length: 8 }, () => new Set<number>())
  for (let i = 0; i < 96; i++) {
    const simulation = race(trialSeed(DEFAULT_SEED, i), 'track')
    const { entrants } = simulation
    const lanes = entrants.map(e => e.lane)
    expect(new Set(lanes).size).toBe(8)
    lanes.forEach((lane, id) => slots[id].add(lane))
    simulation.dispose()
  }
  expect(slots.map(s => s.size)).toEqual(Array(8).fill(8))
})

test('default grip rolls the round control and the actual OpenAI outline, not just a circle substitute', () => {
  for (const id of [undefined, 7] as const) {
    const ice = rollTest('ice', id), grip = rollTest('track', id)
    expect(grip.samples).toBeGreaterThan(30)
    expect(grip.slip).not.toBeNull()
    expect(grip.slip!).toBeLessThan(0.075)
    expect(ice.slip!).toBeGreaterThan(0.72)
  }
  const world = race(DEFAULT_SEED, 'track')
  expect(world.roundness(7)).toBeGreaterThan(world.roundness(5))
  world.dispose()
  expect(new Set(shapes.map(x => JSON.stringify(x.hull))).size).toBe(10)
})

test('normal surface sends most bodies across the model without scripted rescues', () => {
  const sample = Array.from({ length: 40 }, (_, i) => runRace(trialSeed(DEFAULT_SEED, i), 'track'))
  expect(sample.flat().filter(e => e.finish !== null).length).toBeGreaterThan(300)
  expect(summarize(sample.map((results, seed) => ({ seed, results }))).logos.filter(l => l.wins > 0).length).toBeGreaterThan(4)
})

test('DNFs have no invented times; pairwise excludes both-DNF and intervals are bounded', () => {
  const results = runRace(DEFAULT_SEED, 'track')
  results[0].finish = null; results[1].finish = null
  const report = summarize([{ seed: DEFAULT_SEED, results }])
  expect(report.logos[0].finish).toBeNull()
  expect(report.decisions[1]).toBe(0)
  expect(report.pairs[2] + report.pairs[20]).toBe(1)
  expect(report.lanes.reduce((a, b) => a + b, 0)).toBe(1)
  expect(summarize([]).logos.every(l => l.finish === null)).toBe(true)
  expect(interval(0, 100)[0]).toBe(0)
  expect(interval(100, 100)[1]).toBe(1)
})

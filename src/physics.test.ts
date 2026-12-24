import { expect, test } from 'bun:test'
import { N, chaosSchedule, race, runRace, trialSeed } from './physics'
import { chaosFromURL, fieldFromURL } from './replay'
import { rollTest } from './rig'
import { circularity, interval, order, summarize, quantile } from './stats'
import shapes from './shapes.json'

const DEFAULT_SEED = 314159

test('chaos schedule and each race replay are deterministic, while classic runs stay untouched', () => {
  const schedule = chaosSchedule(DEFAULT_SEED)
  expect(schedule).toEqual([
    { code: 1, tick: 309, targetDraw: 0.2999643471557647 },
    { code: 2, tick: 492, targetDraw: 0.10295821214094758 },
    { code: 3, tick: 816, targetDraw: 0.3009556415490806 },
  ])
  expect(schedule.map(event => event.code).toSorted()).toEqual([1, 2, 3])
  expect(schedule.map(event => event.tick)).toEqual(schedule.map(event => event.tick).toSorted((a, b) => a - b))
  expect(schedule[0].tick).toBeGreaterThanOrEqual(180)
  expect(schedule[0].tick).toBeLessThanOrEqual(334)
  expect(schedule[1].tick).toBeGreaterThanOrEqual(458)
  expect(schedule[1].tick).toBeLessThanOrEqual(612)
  expect(schedule[2].tick).toBeGreaterThanOrEqual(736)
  expect(schedule[2].tick).toBeLessThanOrEqual(890)
  const chaosResults = runRace(DEFAULT_SEED, 'track', true)
  expect(chaosResults).toEqual(runRace(DEFAULT_SEED, 'track', true))
  expect(chaosResults.reduce((bits, result) => bits | result.interference, 0)).toBe(7)
  expect(runRace(DEFAULT_SEED, 'track').every(result => result.interference === 0)).toBe(true)
})

test('replay URLs default fresh visits to chaos and preserve classic seed links', () => {
  expect(chaosFromURL(new URLSearchParams())).toBe(true)
  expect(chaosFromURL(new URLSearchParams('surface=ice'))).toBe(true)
  expect(chaosFromURL(new URLSearchParams('seed=314159'))).toBe(false)
  expect(chaosFromURL(new URLSearchParams('seed=314159&chaos=1'))).toBe(true)
  expect(chaosFromURL(new URLSearchParams('chaos=0'))).toBe(false)
  expect(fieldFromURL(new URLSearchParams(), 10)).toBe(10)
  expect(fieldFromURL(new URLSearchParams('seed=314159'), 10)).toBe(8)
  expect(fieldFromURL(new URLSearchParams('field=8'), 10)).toBe(8)
  expect(fieldFromURL(new URLSearchParams('field=10'), 10)).toBe(10)
})

test('identical settings and seed reproduce complete trajectories and all split times', () => {
  const a = race(DEFAULT_SEED, 'track'), b = race(DEFAULT_SEED, 'track')
  while (!a.done()) {
    a.step(); b.step()
    if (Math.round(a.seconds * 120) % 30 === 0) {
      expect(a.entrants.map(({ body }) => [body.getPosition().x, body.getPosition().y, body.getAngle()]))
        .toEqual(b.entrants.map(({ body }) => [body.getPosition().x, body.getPosition().y, body.getAngle()]))
    }
  }
  expect(a.results()).toEqual(b.results())
  expect(a.results()).toEqual(runRace(DEFAULT_SEED, 'track'))
  for (const entrant of a.results()) {
    expect(entrant.splits.length).toBe(6)
    expect(entrant.splits.toSorted((x, y) => x - y)).toEqual(entrant.splits)
    expect(entrant.finish).toBe(entrant.splits[5])
  }
})

test('shuffle uses every lane once and places every entrant in every slot over the sample', () => {
  const slots = Array.from({ length: 8 }, () => new Set<number>())
  for (let i = 0; i < 96; i++) {
    const { entrants } = race(trialSeed(DEFAULT_SEED, i), 'track', false, 8)
    const lanes = entrants.map(e => e.lane)
    expect(new Set(lanes).size).toBe(8)
    lanes.forEach((lane, id) => slots[id].add(lane))
  }
  expect(slots.map(s => s.size)).toEqual(Array(8).fill(8))
})

test('ten-logo runs and legacy eight-logo runs use their own roster and slot counts', () => {
  expect(N).toBe(10)
  expect(race(DEFAULT_SEED, 'track', false, 8).entrants).toHaveLength(8)
  expect(race(DEFAULT_SEED, 'track', false, 10).entrants).toHaveLength(10)
  expect(runRace(DEFAULT_SEED, 'track').length).toBe(10)
})

test('default grip rolls the round control and the actual OpenAI outline, not just a circle substitute', () => {
  for (const id of [undefined, 7]) {
    const ice = rollTest('ice', id), grip = rollTest('track', id)
    expect(grip.samples).toBeGreaterThan(30)
    expect(grip.slip).not.toBeNull()
    expect(grip.slip!).toBeLessThan(0.075)
    expect(ice.slip!).toBeGreaterThan(0.75)
  }
  expect(circularity[7]).toBeGreaterThan(circularity[5])
  expect(new Set(shapes.map(x => JSON.stringify(x.hull))).size).toBe(N)
})

test('normal surface sends most bodies across the model without scripted rescues', () => {
  const sample = Array.from({ length: 40 }, (_, i) => runRace(trialSeed(DEFAULT_SEED, i), 'track'))
  expect(sample.flat().filter(e => e.finish !== null).length).toBeGreaterThan(300)
  expect(new Set(sample.map(e => order(e)[0])).size).toBeGreaterThan(4)
})

test('DNFs have no invented times; pairwise excludes both-DNF and intervals are bounded', () => {
  const results = runRace(DEFAULT_SEED, 'track')
  results[0].finish = null; results[1].finish = null
  results[0].interference = (1 << 0) | (1 << 1)
  results[1].interference = 1 << 0
  const report = summarize([{ seed: DEFAULT_SEED, results }])
  expect(report.times[0]).toEqual([])
  expect(report.decisions[0][1]).toBe(0)
  expect(report.pairs[0][2] + report.pairs[2][0]).toBe(1)
  expect(report.lanes.reduce((a, b) => a + b, 0)).toBe(1)
  expect(report.interference[0][0]).toEqual({ hits: 1, dnfsAfterTouch: 1 })
  expect(report.interference[0][1]).toEqual({ hits: 1, dnfsAfterTouch: 1 })
  expect(report.interferenceTotals[0].hits).toBe(2)
  expect(report.interferenceTotals[0].dnfsAfterTouch).toBe(2)
  expect(quantile([], 0.5)).toBeNull()
  expect(interval(0, 100)[0]).toBe(0)
  expect(interval(100, 100)[1]).toBe(1)
})

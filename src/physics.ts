import { FRAME_WIDTH, SHAPE_WIDTH, STEP, TRIAL_CUTOFF, bloodWorld } from './blood-abi'
import { GRIP, bats, sections, type Surface } from './course'
import { layout, logos, raceFixtures } from './rigid-layout'

export const DT = STEP
export const LIMIT_SECONDS = TRIAL_CUTOFF * STEP
export const N = logos.length
const TAU = Math.PI * 2
const gates = Float64Array.from(sections.map(({ end }) => end))
const { config, state } = layout(raceFixtures)

export function trialSeed(first: number, index: number) { return (first + Math.imul(0x9e3779b9, index)) >>> 0 }
export type Result = { lane: number; splits: number[]; finish: number | null; turns: number; peakSpeed: number }

export function race(seed: number, surface: Surface) {
  const world = bloodWorld(config, state, gates, N, N + bats.length, GRIP[surface])
  world.seed(seed)
  let tick = 0
  const done = () => tick >= TRIAL_CUTOFF || entrants.every(e => e.finish !== null)
  const body = (id: number) => {
    const p = id * FRAME_WIDTH, c = id * SHAPE_WIDTH
    return {
      getWorldCenter() { const frame = world.frame(); return { x: frame[p], y: frame[p + 1] } },
      getPosition() {
        const frame = world.frame(), a = frame[p + 4]
        const cx = config[c + 4], cy = config[c + 5]
        return { x: frame[p] - cx * Math.cos(a) + cy * Math.sin(a), y: frame[p + 1] - cx * Math.sin(a) - cy * Math.cos(a) }
      },
      getAngle: () => world.frame()[p + 4],
    }
  }
  const entrants = logos.map((_, id) => ({ body: body(id), lane: world.frame()[id * FRAME_WIDTH + 6], get finish() {
    const t = world.frame()[id * FRAME_WIDTH + 10]
    return t < 0 ? null : t
  } }))
  return {
    entrants, rotors: bats.map((_, i) => body(N + i)), get seconds() { return tick * STEP }, done,
    step(steps = 1) { if (!done()) tick = world.advance(tick, steps) },
    results(): Result[] {
      const frame = world.frame()
      return entrants.map(({ lane, finish }, i) => {
        const p = i * FRAME_WIDTH
        return { lane, finish, splits: Array.from(frame.slice(p + 11, p + 11 + frame[p + 7])), turns: frame[p + 8] / TAU, peakSpeed: frame[p + 9] }
      })
    },
    dispose: world.dispose,
  }
}

export function runRace(seed: number, surface: Surface) {
  const simulation = race(seed, surface)
  try {
    simulation.step(TRIAL_CUTOFF)
    return simulation.results()
  } finally { simulation.dispose() }
}

import { FRAME_WIDTH, STEP, TRIAL_CUTOFF, bloodWorld, seedAt } from './blood-abi'
import { GRIP, type Surface } from './course'

export const DT = STEP
export const LIMIT_SECONDS = TRIAL_CUTOFF * STEP
export const N = 8
const TAU = Math.PI * 2

export const trialSeed = seedAt
export type Result = { lane: number; splits: number[]; finish: number | null; turns: number; peakSpeed: number; impacts: number }

export function race(seed: number, surface: Surface, chaos = false) {
  const world = bloodWorld(0, GRIP[surface])
  world.seed(seed, chaos)
  let tick = 0
  const done = () => tick >= TRIAL_CUTOFF || entrants.every(e => e.finish !== null)
  const entrants = Array.from({ length: N }, (_, id) => ({ lane: world.frame()[id * FRAME_WIDTH + 6], get finish() {
    const t = world.frame()[id * FRAME_WIDTH + 10]
    return t < 0 ? null : t
  } }))
  return {
    entrants, get seconds() { return tick * STEP }, done,
    spectate(elapsed: number, speed: number, run: boolean, reduced: boolean) {
      const view = world.spectate(elapsed, speed, run, reduced)
      tick = view[0]
      return { finished: view[2], target: view[3], complete: view[4] > 0, sector: view[5], settling: view[6] > 0,
        time: view[7], ids: view.subarray(8, 16), progress: view.subarray(16, 24), event: view[24] }
    },
    render: world.render, roundness: world.roundness, snapshot: () => world.frame().slice(),
    step(steps = 1) { if (!done()) tick = world.advance(tick, steps) },
    results(): Result[] {
      const frame = world.frame()
      return entrants.map(({ lane, finish }, i) => {
        const p = i * FRAME_WIDTH
        return { lane, finish, splits: Array.from(frame.slice(p + 11, p + 11 + frame[p + 7])), turns: frame[p + 8] / TAU, peakSpeed: frame[p + 9], impacts: frame[p + 19] }
      })
    },
    dispose: world.dispose,
  }
}

export function runRace(seed: number, surface: Surface, chaos = false) {
  const simulation = race(seed, surface, chaos)
  try {
    simulation.step(TRIAL_CUTOFF)
    return simulation.results()
  } finally { simulation.dispose() }
}

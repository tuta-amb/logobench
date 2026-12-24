import { reportRows, wilson } from './blood-abi'
import { N, type Result } from './physics'

export const interval = wilson
export type Trial = { seed: number; results: Result[] }

export function summarize(trials: Trial[]) {
  // One seed, then eight records: finish, lane, rotations, peak speed, six splits, impact bits.
  const rows = new Float64Array(trials.length * 89).fill(-1)
  for (const [t, trial] of trials.entries()) {
    rows[t * 89] = trial.seed
    for (const [id, result] of trial.results.entries()) {
      const at = t * 89 + 1 + id * 11
      rows.set([result.finish ?? -1, result.lane, result.turns, result.peakSpeed, ...result.splits], at)
      rows[at + 10] = result.impacts
    }
  }
  const data = reportRows(rows, trials.length)
  const logos = Array.from({ length: N }, (_, id) => {
    const n = 144 + id * 9, p50 = 216 + id * 9
    const median = (offset: number) => data[n + offset] ? data[p50 + offset] : null
    return { wins: data[id], finished: data[n], finish: median(0), spin: median(1),
      splits: Array.from({ length: 6 }, (_, i) => ({ count: data[n + 3 + i], seconds: median(3 + i) })) }
  })
  return { logos, lanes: Array.from(data.subarray(8, 16)),
    pairs: data.subarray(16, 80), decisions: data.subarray(80, 144),
    record: data[291] < 0 ? null : { id: data[289], seed: data[290], seconds: data[291] },
    noWinner: data[288], count: trials.length, hits: data.subarray(292, 295), hitDNFs: data.subarray(295, 298) }
}

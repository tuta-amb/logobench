import { reportRows, wilson } from './blood-abi'
import { N, type Result, type Field } from './physics'

export const interval = wilson
export type Trial = { seed: number; results: Result[] }

export function summarize(trials: Trial[], field: Field = trials[0]?.results.length === 8 ? 8 : 10) {
  // One seed, then up to ten records: finish, lane, rotations, peak speed, six splits, impact bits.
  const rows = new Float64Array(trials.length * 111).fill(-1)
  for (const [t, trial] of trials.entries()) {
    rows[t * 111] = trial.seed
    for (const [id, result] of trial.results.entries()) {
      const at = t * 111 + 1 + id * 11
      rows.set([result.finish ?? -1, result.lane, result.turns, result.peakSpeed, ...result.splits], at)
      rows[at + 10] = result.impacts
    }
  }
  const data = reportRows(rows, trials.length, field)
  const logos = Array.from({ length: field }, (_, id) => {
    const n = 220 + id * 9, p50 = 310 + id * 9
    const median = (offset: number) => data[n + offset] ? data[p50 + offset] : null
    return { wins: data[id], finished: data[n], finish: median(0), spin: median(1),
      splits: Array.from({ length: 6 }, (_, i) => ({ count: data[n + 3 + i], seconds: median(3 + i) })) }
  })
  return { logos, lanes: Array.from(data.subarray(N, N + field)),
    pairs: data.subarray(20, 120), decisions: data.subarray(120, 220),
    record: data[403] < 0 ? null : { id: data[401], seed: data[402], seconds: data[403] },
    noWinner: data[400], count: trials.length, hits: data.subarray(404, 407), hitDNFs: data.subarray(407, 410) }
}

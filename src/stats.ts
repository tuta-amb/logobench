import { sections } from './course'
import { CHAOS_EFFECTS, N, type Result } from './physics'
import shapes from './shapes.json'

export const quantile = (numbers: number[], q = 0.5) => {
  if (!numbers.length) return null
  const sorted = numbers.toSorted((a, b) => a - b)
  const x = (sorted.length - 1) * q, i = Math.floor(x)
  return sorted[i] + (sorted[Math.ceil(x)] - sorted[i]) * (x - i)
}
export function interval(wins: number, n: number) {
  if (!n) return [0, 1] as const
  const p = wins / n, z = 1.96, denom = 1 + z ** 2 / n
  const center = (p + z ** 2 / (2 * n)) / denom
  const margin = z * Math.sqrt((p * (1 - p) + z ** 2 / (4 * n)) / n) / denom
  return [Math.max(0, center - margin), wins === n ? 1 : Math.min(1, center + margin)] as const
}
export type Trial = { seed: number; results: Result[] }
export const order = (results: ({ lane: number; finish: number | null })[]) =>
  results.map((_, i) => i).sort((a, b) => {
    const x = results[a], y = results[b]
    return ((x.finish ?? Infinity) - (y.finish ?? Infinity)) || x.lane - y.lane
  })

export type TouchCount = { hits: number; dnfsAfterTouch: number }
export function summarize(trials: Trial[]) {
  const n = trials[0]?.results.length ?? N
  const wins = Array<number>(n).fill(0)
  const times = Array.from({ length: n }, (): number[] => [])
  const turns = Array.from({ length: n }, (): number[] => [])
  const peaks = Array.from({ length: n }, (): number[] => [])
  const lanes = Array<number>(n).fill(0)
  const splits = Array.from({ length: n }, () => sections.map((): number[] => []))
  const pairs = Array.from({ length: n }, () => Array<number>(n).fill(0))
  const decisions = Array.from({ length: n }, () => Array<number>(n).fill(0))
  const interference = Array.from({ length: n }, () => CHAOS_EFFECTS.map((): TouchCount => ({ hits: 0, dnfsAfterTouch: 0 })))
  const interferenceTotals = CHAOS_EFFECTS.map((): TouchCount => ({ hits: 0, dnfsAfterTouch: 0 }))
  let noWinner = 0
  let record: { id: number; seed: number; seconds: number } | null = null
  for (const { seed, results } of trials) {
    const id = order(results)[0], finisher = results[id]
    if (finisher.finish !== null) {
      wins[id]++
      lanes[finisher.lane]++
      if (!record || finisher.finish < record.seconds) record = { id, seed, seconds: finisher.finish }
    } else noWinner++
    results.forEach((result, i) => {
      const { finish, peakSpeed, turns: revolutions } = result
      if (finish !== null) { times[i].push(finish); turns[i].push(revolutions / finish) }
      peaks[i].push(peakSpeed)
      result.splits.forEach((t, j) => splits[i][j].push(t - (result.splits[j - 1] ?? 0)))
      CHAOS_EFFECTS.forEach(({ code }, effectIndex) => {
        if (!(result.interference & (1 << (code - 1)))) return
        interference[i][effectIndex].hits++
        interferenceTotals[effectIndex].hits++
        if (finish === null) {
          interference[i][effectIndex].dnfsAfterTouch++
          interferenceTotals[effectIndex].dnfsAfterTouch++
        }
      })
      for (let j = 0; j < i; j++) {
        const other = results[j]
        if (finish === null && other.finish === null) continue
        decisions[i][j]++
        decisions[j][i]++
        const victor = finish === null ? j : other.finish === null ? i
          : finish < other.finish || (finish === other.finish && result.lane < other.lane) ? i : j
        if (victor === i) pairs[i][j]++; else pairs[j][i]++
      }
    })
  }
  return { wins, times, splits, turns, peaks, pairs, decisions, lanes, record, noWinner, count: trials.length, interference, interferenceTotals }
}

export const circularity = shapes.map(({ hull }) => {
  let area2 = 0, perimeter = 0
  hull.forEach(([ax, ay], i) => {
    const [bx, by] = hull[(i + 1) % hull.length]
    area2 += ax * by - ay * bx
    perimeter += Math.hypot(ax - bx, ay - by)
  })
  return 2 * Math.PI * Math.abs(area2) / perimeter ** 2
})

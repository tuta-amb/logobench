import { loadBlood } from "./blood-abi"
import { runRace, trialSeed } from './physics'
import type { Surface } from './course'
import type { Trial } from './stats'

self.onmessage = async ({ data }: MessageEvent<{ base: number; first: number; end: number; stride: number; surface: Surface; chaos: boolean }>) => {
  try { await loadBlood() } catch {
    self.postMessage({ error: 'Blood WASM could not start in a batch worker' })
    return
  }
  const { base, first, end, stride, surface, chaos } = data
  let pending: Trial[] = []
  for (let i = first; i < end; i += stride) {
    const seed = trialSeed(base, i)
    pending.push({ seed, results: runRace(seed, surface, chaos) })
    if (pending.length >= 16) { self.postMessage({ trials: pending, done: false }); pending = [] }
  }
  self.postMessage({ trials: pending, done: true })
}

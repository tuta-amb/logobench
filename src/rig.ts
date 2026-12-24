import { bloodWorld } from './blood-abi'
import { GRIP, type Surface } from './course'
export function rollTest(surface: Surface, id?: 7) {
  const sim = bloodWorld(id === undefined ? 1 : 2, GRIP[surface])
  try {
    sim.advance(0, 225, true)
    const frame = sim.frame()
    return { slip: frame[18] ? frame[17] / frame[18] : null, samples: frame[18], turns: Math.abs(frame[4]) / (2 * Math.PI) }
  } finally { sim.dispose() }
}

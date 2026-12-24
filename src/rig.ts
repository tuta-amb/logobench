import { bloodWorld } from './blood-abi'
import { GRIP, type Surface } from './course'
import { layout, logos, railFixture } from './rigid-layout'

export function rollTest(surface: Surface, id?: number) {
  const slope = 5.6 / 11.54
  const { config, state } = layout([
    id === undefined ? { at: [0.3, -0.58], radius: 0.52, mass: 1 } : { ...logos[id], at: [0.3, -0.58] },
    railFixture([26, 26 * slope], [0, 0]),
  ])
  const sim = bloodWorld(config, state, new Float64Array(), 1, 1, GRIP[surface])
  try {
    sim.advance(0, 225, true)
    const frame = sim.frame()
    return { slip: frame[18] ? frame[17] / frame[18] : null, samples: frame[18], turns: Math.abs(frame[4]) / (2 * Math.PI) }
  } finally { sim.dispose() }
}

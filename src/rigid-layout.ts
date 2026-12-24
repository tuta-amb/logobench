import { BAT_RADIUS, HEIGHT, WIDTH, bats, bumpers, rails, wedges, type Point } from './course'
import { FRAME_WIDTH, SHAPE_WIDTH } from './blood-abi'
import shapes from './shapes.json'

const TAU = Math.PI * 2
const origin = [0, 0] as const
export type Fixture = { hull?: readonly Point[]; radius?: number; at: Point; spin?: number; mass?: number; restitution?: number }

export function centerAndInertia(hull: readonly Point[]) {
  let area = 0, cx = 0, cy = 0, moment = 0
  hull.forEach(([x, y], i) => {
    const [u, v] = hull[(i + 1) % hull.length]
    const d = x * v - u * y
    area += d
    cx += d * (x + u); cy += d * (y + v)
    moment += d * (x*x + x*u + u*u + y*y + y*v + v*v)
  })
  cx /= 3 * area; cy /= 3 * area
  return { cx, cy, moment: moment / (area * 6) - cx * cx - cy * cy }
}

export function capsule(length: number, r: number): Point[] {
  const reach = length / 2 - r
  return Array.from({ length: 12 }, (_, i) => {
    const head = i < 6, angle = (head ? -Math.PI / 2 : Math.PI / 2) + (i % 6) * (TAU / 10)
    return [(head ? reach : -reach) + r * Math.cos(angle), r * Math.sin(angle)]
  })
}

export function railFixture(a: Point, b: Point, thickness = 0.15): Fixture {
  const dx = b[0] - a[0], dy = b[1] - a[1]
  // The range is small, and explicit arithmetic avoids CPU-dependent Math.hypot rounding in generated fixtures.
  const d = Math.sqrt(dx * dx + dy * dy)
  const nx = thickness * dy / d, ny = -thickness * dx / d
  const halfThickness = 0.018
  return { at: origin, hull: [[a[0] - halfThickness * nx, a[1] - halfThickness * ny], [b[0] - halfThickness * nx, b[1] - halfThickness * ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]], restitution: 0.07 }
}

export const logos = shapes.map(({ hull }) => ({ at: origin, hull: hull.map(([x, y]): Point => [x, y]), mass: 1, restitution: 0.05 }))
export const raceFixtures: Fixture[] = [
  ...logos,
  ...bats.map(({ x, y, length, spin }): Fixture => ({ at: [x, y], hull: capsule(length, BAT_RADIUS), spin, restitution: 0.24 })),
  ...rails.flatMap(rail => rail.slice(1).map((b, i) => {
    const a = rail[i]
    // Put the thickness below the top face, whichever direction the rail was authored.
    return a[0] > b[0] ? railFixture(a, b) : railFixture(b, a)
  })),
  ...wedges.map((hull): Fixture => ({ at: origin, hull, restitution: 0.07 })),
  ...bumpers.map(({ x, y, r }): Fixture => ({ at: [x, y], radius: r, restitution: 0.42 })),
  railFixture([0, HEIGHT], [0, -2]), railFixture([WIDTH, -2], [WIDTH, HEIGHT]), railFixture([WIDTH, 46.65], [0, 46.65]),
]

export function layout(fixtures: readonly Fixture[]) {
  const config = new Float64Array(fixtures.length * SHAPE_WIDTH), state = new Float64Array(fixtures.length * FRAME_WIDTH)
  fixtures.forEach(({ hull, radius, at, spin, mass, restitution }, id) => {
    const c = id * SHAPE_WIDTH, p = id * FRAME_WIDTH
    const geom = hull && mass ? centerAndInertia(hull) : { cx: 0, cy: 0, moment: (radius ?? 0) ** 2 / 2 }
    config.set([hull?.length ?? 0, radius ?? 0, mass ? 1 / mass : 0, mass ? 1 / (geom.moment * mass) : 0, geom.cx, geom.cy, restitution ?? 0, 0], c)
    hull?.forEach(([x, y], j) => config.set([x - geom.cx, y - geom.cy], c + 8 + 2 * j))
    state[p] = at[0]; state[p + 1] = at[1]; state[p + 5] = spin ?? 0; state[p + 10] = -1
  })
  return { config, state }
}

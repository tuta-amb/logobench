import { Circle, Edge, Vec2, World } from 'planck'
import { GRIP, type Surface } from './course'
import { DT, markShape } from './physics'

// Match the Launch slope. Count only moving, touching samples; no free-fall speed in the denominator.
export function rollTest(surface: Surface, id?: number) {
  const friction = GRIP[surface], slope = 5.6 / 11.54
  const norm = Math.hypot(1, slope), tx = 1 / norm, ty = slope / norm
  const world = new World(Vec2(0, 15))
  world.createBody().createFixture(Edge(Vec2(0, 0), Vec2(26, 26 * slope)), { friction })
  const body = world.createDynamicBody({ position: Vec2(0.3, -0.58), bullet: true })
  body.createFixture(id === undefined ? Circle(0.52) : markShape(id), { friction, density: 1 })
  let slip = 0, samples = 0
  for (let i = 0; i < 225; i++) {
    world.step(DT, 8, 3)
    const contact = body.getContactList()?.contact
    if (!contact?.isTouching()) continue
    const manifold = contact.getWorldManifold(null)
    const { x, y } = body.getLinearVelocity()
    const speed = Math.abs(tx * x + ty * y)
    if (speed < 0.6 || !manifold?.pointCount) continue
    const point = manifold.points[0]
    const atContact = body.getLinearVelocityFromWorldPoint(point)
    slip += Math.abs(tx * atContact.x + ty * atContact.y) / speed
    samples++
  }
  return { slip: samples ? slip / samples : null, samples, turns: Math.abs(body.getAngle()) / (2 * Math.PI) }
}

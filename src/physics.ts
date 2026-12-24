import { type Body, Box, Circle, Edge, Polygon, Vec2, World } from 'planck'
import { BAT_RADIUS, GRIP, HEIGHT, WIDTH, bats, bumpers, rails, sections, wedges, type Point, type Surface } from './course'
import shapes from './shapes.json'

export const DT = 1 / 120
export const LIMIT_SECONDS = 28
export const N = shapes.length
const FULL_TURN = 2 * Math.PI
const CHAOS_SEED_XOR = 0xa53c6e21
const toVector = ([x, y]: Point) => Vec2(x, y)
export const markShape = (id: number) => Polygon(shapes[id].hull.map(([x, y]) => Vec2(x, y)))

export const CHAOS_EFFECTS = [
  { code: 1, key: 'tung-tung-tung-sahur', name: 'Tung Tung Tung Sahur' },
  { code: 2, key: 'rate-limit', name: 'Rate Limit' },
  { code: 3, key: 'context-overflow', name: 'Context Overflow' },
] as const
export type ChaosCode = typeof CHAOS_EFFECTS[number]['code']
export type ChaosMarker = { code: ChaosCode; tick: number; x: number; y: number; side: number }
type ScheduledChaos = { code: ChaosCode; tick: number; targetDraw: number }

// An unsigned 32-bit seed is enough for replays and independently reproducible batches.
export function random(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let v = Math.imul(state ^ (state >>> 15), state | 1)
    v = (v + Math.imul(v ^ (v >>> 7), v | 61)) ^ v
    return ((v ^ (v >>> 14)) >>> 0) / 0x100000000
  }
}

export function trialSeed(first: number, index: number) { return (first + Math.imul(0x9e3779b9, index)) >>> 0 }

export function chaosSchedule(seed: number): ScheduledChaos[] {
  const rng = random((seed ^ CHAOS_SEED_XOR) >>> 0)
  const codes: ChaosCode[] = [1, 2, 3]
  for (let i = codes.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1)); [codes[i], codes[j]] = [codes[j], codes[i]]
  }
  return codes.map((code, i) => ({
    code,
    tick: 180 + 278 * i + Math.floor(155 * rng()),
    targetDraw: rng(),
  }))
}

export type Entrant = {
  body: Body; lane: number; splits: number[]; eligibleSection: number;
  previousY: number; previousAngle: number; motion: number; peakSpeed: number; finish: number | null;
  interference: number
}
export type Result = { lane: number; splits: number[]; finish: number | null; turns: number; peakSpeed: number; interference: number }

export function race(seed: number, surface: Surface, chaos = false, field = N) {
  const rng = random(seed)
  const friction = GRIP[surface]
  const world = new World({ gravity: Vec2(0, 15), allowSleep: true })
  const ground = world.createBody()
  const track = { friction, restitution: 0.07 }
  for (const rail of rails) {
    rail.slice(1).forEach((point, i) => {
      const edge = Edge(toVector(rail[i]), toVector(point))
      ground.createFixture(edge, track)
    })
  }
  for (const wedge of wedges) ground.createFixture(Polygon(wedge.map(toVector)), track)
  for (const { x, y, r } of bumpers) ground.createFixture(Circle(Vec2(x, y), r), { friction, restitution: 0.42 })
  for (const points of [[0, -2, 0, HEIGHT], [WIDTH, -2, WIDTH, HEIGHT], [0, 46.65, WIDTH, 46.65]]) {
    const [ax, ay, bx, by] = points
    ground.createFixture(Edge(Vec2(ax, ay), Vec2(bx, by)), track)
  }
  const rotors = bats.map(({ x, y, length, spin }) => {
    const body = world.createKinematicBody({ position: Vec2(x, y), angle: rng() * FULL_TURN, angularVelocity: spin })
    body.createFixture(Box(length / 2 - BAT_RADIUS, BAT_RADIUS), { friction, restitution: 0.24 })
    for (const sign of [-1, 1]) body.createFixture(Circle(Vec2(sign * (length / 2 - BAT_RADIUS), 0), BAT_RADIUS), { friction, restitution: 0.24 })
    return body
  })
  const lanes = Array.from({ length: field }, (_, i) => i)
  for (let i = lanes.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1)); [lanes[i], lanes[j]] = [lanes[j], lanes[i]]
  }
  const entrants: Entrant[] = lanes.map((lane, id) => {
    const x = 1.05 + lane * (WIDTH - 2.1) / (field - 1) + (rng() - 0.5) * 0.16
    const y = 0.78 + rng() * 0.26
    const angle = rng() * FULL_TURN
    const body = world.createDynamicBody({ position: Vec2(x, y), angle, bullet: true, angularDamping: 0.018, linearDamping: 0.013 })
    const fixture = body.createFixture(markShape(id), { density: 1, friction, restitution: 0.05 })
    // Equal mass, same grip and damping. Rotational inertia keeps its shape dependence.
    fixture.setDensity(1 / body.getMass())
    body.resetMassData()
    return { body, lane, eligibleSection: 0, splits: [], previousY: body.getWorldCenter().y, previousAngle: angle, motion: 0, peakSpeed: 0, finish: null, interference: 0 }
  })
  const schedule = chaos ? chaosSchedule(seed) : []
  const markers: ChaosMarker[] = []
  let nextChaos = 0, ticks = 0, finished = 0
  const done = () => finished === field || ticks >= Math.round(LIMIT_SECONDS / DT)
  function applyChaos(event: ScheduledChaos) {
    const unfinished = entrants.filter(entrant => entrant.finish === null)
    if (!unfinished.length) return
    const target = unfinished[Math.floor(event.targetDraw * unfinished.length)]
    const center = target.body.getWorldCenter()
    const side = center.x < WIDTH / 2 ? 1 : -1
    const radius = event.code === 1 ? 1.2 : event.code === 2 ? 2.3 : 3
    markers.push({ code: event.code, tick: ticks, x: center.x, y: center.y, side })
    for (const entrant of unfinished) {
      const at = entrant.body.getWorldCenter()
      const dx = at.x - center.x, dy = at.y - center.y
      const distance = Math.hypot(dx, dy)
      if (distance >= radius) continue
      const weight = 1 - 0.7 * distance / radius
      const velocity = entrant.body.getLinearVelocity()
      let vx = velocity.x, vy = velocity.y, angular = entrant.body.getAngularVelocity()
      if (event.code === 1) {
        vx += side * 9.5 * weight
        vy = vy * 0.35 - 3 * weight
        angular += side * 8.5 * weight
      } else if (event.code === 2) {
        const brake = 1 - 0.9 * weight
        vx *= brake; vy *= brake; angular *= 1 - 0.85 * weight
      } else {
        const scatterSide = entrant === target ? -side : dx < 0 ? -1 : 1
        vx += scatterSide * 6.2 * weight
        vy -= 7 * weight
        angular -= scatterSide * 5 * weight
      }
      entrant.body.setLinearVelocity(Vec2(vx, vy))
      entrant.body.setAngularVelocity(angular)
      entrant.interference |= 1 << (event.code - 1)
    }
  }
  return {
    entrants, rotors, get seconds() { return ticks * DT }, get tick() { return ticks },
    chaos, done,
    get chaosMarks() { return markers.filter(mark => ticks - mark.tick < 130) },
    step() {
      if (done()) return
      while (nextChaos < schedule.length && schedule[nextChaos].tick <= ticks) applyChaos(schedule[nextChaos++])
      world.step(DT, 8, 3)
      for (const e of entrants) {
        if (e.finish !== null) continue
        const y = e.body.getWorldCenter().y
        const v = e.body.getLinearVelocity()
        const angle = e.body.getAngle()
        e.peakSpeed = Math.max(e.peakSpeed, Math.hypot(v.x, v.y))
        e.motion += Math.abs(angle - e.previousAngle)
        while (e.eligibleSection < sections.length && y >= sections[e.eligibleSection].end) {
          const gate = sections[e.eligibleSection++].end
          const fraction = Math.min(1, Math.max(0, (gate - e.previousY) / (y - e.previousY)))
          const at = (ticks + (Number.isFinite(fraction) ? fraction : 1)) * DT
          e.splits.push(at)
          if (e.eligibleSection === sections.length) { e.finish = at; finished++ }
        }
        e.previousY = y
        e.previousAngle = angle
      }
      ticks++
    },
    results(): Result[] {
      return entrants.map(({ lane, splits, finish, motion, peakSpeed, interference }) => ({ lane, splits: [...splits], finish, turns: motion / FULL_TURN, peakSpeed, interference }))
    },
  }
}

export function runRace(seed: number, surface: Surface, chaos = false, field = N) {
  const simulation = race(seed, surface, chaos, field)
  while (!simulation.done()) simulation.step()
  return simulation.results()
}

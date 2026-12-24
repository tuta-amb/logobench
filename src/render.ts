import { HEIGHT, WIDTH, bats, bumpers, rails, sections, wedges, type Point } from './course'
import type { race } from './physics'
import { roster } from './roster'
import shapes from './shapes.json'

export const asset = (name: string) => `${import.meta.env.BASE_URL}logos/${name}.svg`
export const images = roster.map(({ asset: name }) => {
  const image = new Image()
  image.src = asset(name)
  return image
})

const base = '#e3e6cf', ink = '#292e23', live = '#cde969'

export function painter(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  function path(points: readonly Point[]) {
    ctx.beginPath()
    points.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y))
  }
  function line(points: readonly Point[], color: string, width: number) {
    path(points); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke()
  }
  function circle(x: number, y: number, r: number, fill: string, stroke?: string) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fillStyle = fill; ctx.fill()
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 0.035; ctx.stroke() }
  }
  function background(top: number, bottom: number, mini: boolean) {
    ctx.fillStyle = base
    ctx.fillRect(0, 0, WIDTH, HEIGHT)
    ctx.save()
    ctx.beginPath(); ctx.rect(0, 0, WIDTH, HEIGHT); ctx.clip()
    ctx.fillStyle = '#aeb39b'
    for (let y = Math.max(1, Math.floor(top)); y < Math.min(HEIGHT, bottom + 1); y++) {
      for (let x = 1; x < WIDTH; x++) { ctx.fillRect(x, y, 0.04, 0.04) }
    }
    ctx.font = `${mini ? 0.68 : 0.33}px monospace`
    ctx.textBaseline = 'middle'
    sections.slice(0, -1).forEach(({ id, end }) => {
      ctx.setLineDash([0.11, 0.12])
      line([[0, end], [WIDTH, end]], '#a0a68c', 0.021)
      ctx.setLineDash([])
      ctx.fillStyle = '#59634b'
      if (!mini) ctx.fillText(`SECTOR ${id}  •  SPLIT`, 0.4, end - 0.28)
    })
    line([[0, 0], [0, HEIGHT]], ink, 0.09)
    line([[WIDTH, 0], [WIDTH, HEIGHT]], ink, 0.09)
    // The exact center-crossing timing beam is at y=45.
    if (bottom >= 45) {
      for (let i = 0; i < 56; i++) for (let j = 0; j < 2; j++) {
        ctx.fillStyle = (i + j) % 2 === 0 ? ink : '#fbfbec'
        ctx.fillRect(i * 0.25, 44.75 + j * 0.25, 0.25, 0.25)
      }
      ctx.fillStyle = ink; ctx.fillText('FINISH / TIMING BEAM', 0.4, 45.55)
    }
    line([[0, 46.65], [WIDTH, 46.65]], ink, 0.14)
    ctx.restore()
  }
  function structures(sim: ReturnType<typeof race>) {
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'
    for (const rail of rails) {
      const foot = rail.map(([x, y]): Point => [x, y + 0.12])
      line(foot, '#8f9781', 0.29)
      line(rail, ink, 0.18)
      const [x, y] = rail.at(-1)!
      circle(x, y, 0.099, live, ink)
    }
    wedges.forEach(points => {
      path(points); ctx.closePath(); ctx.fillStyle = '#bbc1a7'; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 0.065; ctx.stroke()
    })
    bumpers.forEach(({ x, y, r }) => {
      circle(x, y, r, live, ink); circle(x, y, r * 0.27, ink)
    })
    sim.rotors.forEach((body, i) => {
      const { length } = bats[i], { x, y } = body.getPosition(), angle = body.getAngle()
      ctx.save(); ctx.translate(x, y); ctx.rotate(angle)
      line([[-length / 2 + 0.11, 0], [length / 2 - 0.11, 0]], '#a44225', 0.22)
      circle(0, 0, 0.2, '#f6b16f', ink); circle(0, 0, 0.054, ink)
      ctx.restore()
    })
  }
  function roundedRect(x: number, y: number, w: number, h: number, r: number) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r)
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath()
  }
  function chaos(sim: ReturnType<typeof race>) {
    for (const mark of sim.chaosMarks) {
      const age = sim.tick - mark.tick
      ctx.save(); ctx.globalAlpha = Math.max(0.15, 1 - age / 155)
      circle(mark.x, mark.y, 0.72 + age / 130 * 0.25, 'rgba(246, 177, 111, .12)', '#7f4931')
      if (mark.code === 1) {
        ctx.save(); ctx.translate(mark.x - mark.side * 0.48, mark.y - 0.55); ctx.rotate(-mark.side * 0.18)
        ctx.strokeStyle = '#4c3526'; ctx.lineWidth = 0.12; ctx.beginPath(); ctx.moveTo(-0.28, -0.12); ctx.lineTo(0.36, -0.72); ctx.stroke()
        circle(0.37, -0.73, 0.12, '#d1a56b', '#4c3526')
        roundedRect(-0.48, -0.2, 0.9, 0.36, 0.16); ctx.fillStyle = '#8c552f'; ctx.fill(); ctx.strokeStyle = '#4c3526'; ctx.lineWidth = 0.045; ctx.stroke()
        circle(-0.2, -0.02, 0.038, '#fff5de'); circle(0.03, -0.02, 0.038, '#fff5de')
        circle(-0.2, -0.02, 0.015, '#241d17'); circle(0.03, -0.02, 0.015, '#241d17')
        ctx.strokeStyle = '#241d17'; ctx.lineWidth = 0.025; ctx.beginPath(); ctx.arc(-0.08, 0.08, 0.1, 0.12, Math.PI - 0.12); ctx.stroke()
        ctx.restore()
      } else if (mark.code === 2) {
        roundedRect(mark.x - 0.48, mark.y - 0.2, 0.96, 0.4, 0.11); ctx.fillStyle = '#f4d34e'; ctx.fill(); ctx.strokeStyle = '#533c23'; ctx.lineWidth = 0.05; ctx.stroke()
        ctx.fillStyle = '#312a20'; ctx.font = 'bold 0.24px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('429', mark.x, mark.y + 0.01)
        ctx.strokeStyle = '#d64e35'; ctx.lineWidth = 0.07; ctx.beginPath(); ctx.arc(mark.x, mark.y, 0.68, 0, Math.PI * 2); ctx.stroke()
      } else {
        const bits = [[-0.58, -0.37, '#d9ed83'], [0.36, -0.53, '#f4d34e'], [-0.48, 0.28, '#e69977'], [0.4, 0.34, '#8bb3a8']] as const
        for (const [dx, dy, color] of bits) {
          ctx.save(); ctx.translate(mark.x + dx, mark.y + dy); ctx.rotate((dx - dy) * 0.45)
          ctx.fillStyle = color; ctx.fillRect(-0.13, -0.16, 0.26, 0.32)
          ctx.strokeStyle = '#403c32'; ctx.lineWidth = 0.025; ctx.strokeRect(-0.13, -0.16, 0.26, 0.32)
          ctx.restore()
        }
        ctx.fillStyle = '#342f28'; ctx.font = 'bold 0.16px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('CTX', mark.x, mark.y)
      }
      ctx.restore()
    }
  }
  function world(sim: ReturnType<typeof race>, camera: number, scale: number, w: number, h: number, hulls: boolean, miniature: boolean) {
    const left = (w - WIDTH * scale) / 2
    ctx.save(); ctx.translate(left, -camera * scale); ctx.scale(scale, scale)
    const bottom = camera + h / scale
    background(camera, bottom, miniature)
    structures(sim)
    chaos(sim)
    sim.entrants.forEach(({ body, finish }, i) => {
      const { x, y } = body.getPosition()
      if (y < camera - 1.5 || y > bottom + 1.5) return
      const [ix, iy, iw, ih] = shapes[i].image
      const image = images[i]
      ctx.save(); ctx.translate(x, y); ctx.rotate(body.getAngle())
      ctx.globalAlpha = finish === null ? 1 : 0.74
      if (image.complete && image.naturalWidth) {
        ctx.shadowColor = '#f9fbed'; ctx.shadowBlur = miniature ? 1 : 3
        ctx.drawImage(image, ix, iy, iw, ih)
        ctx.shadowBlur = 0
      } else { path(shapes[i].hull.map(([x, y]) => [x, y])); ctx.fillStyle = roster[i].ink; ctx.fill() }
      if (hulls && !miniature) {
        path(shapes[i].hull.map(([x, y]) => [x, y])); ctx.closePath(); ctx.strokeStyle = '#263c18'; ctx.lineWidth = 0.03; ctx.stroke()
      }
      ctx.restore()
    })
    ctx.restore()
  }
  return (sim: ReturnType<typeof race>, target: number, overview: boolean, hulls: boolean) => {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio, 2)
    const w = Math.round(r.width), h = Math.round(r.height)
    if (w < 1 || h < 1) return
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr)
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.fillStyle = '#2e3428'; ctx.fillRect(0, 0, w, h)
    const side = w >= 640 ? 52 : 0
    const viewWidth = w - side * 2
    const scale = Math.min(viewWidth / WIDTH, h / (overview ? HEIGHT : 13.1))
    const show = h / scale
    const camera = overview ? Math.min(0, (HEIGHT - show) / 2) : Math.max(0, Math.min(HEIGHT - show, target - show * 0.44))
    world(sim, camera, scale, w, h, hulls, false)
    if (side > 0 && !overview) {
      const mapScale = Math.min(2.56, (h - 48) / HEIGHT)
      const mapRouteWidth = mapScale * WIDTH
      ctx.save(); ctx.translate(w - side + (side - mapRouteWidth) / 2, 23)
      world(sim, 0, mapScale, mapRouteWidth, HEIGHT * mapScale, false, true)
      ctx.lineWidth = 1; ctx.strokeStyle = '#d9ee79'; ctx.strokeRect(-1, camera * mapScale, mapRouteWidth + 2, Math.min(show, HEIGHT) * mapScale)
      ctx.restore()
    }
  }
}

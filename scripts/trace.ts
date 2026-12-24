import { Resvg } from '@resvg/resvg-js'
import { PNG } from 'pngjs'
import { roster } from '../src/roster'

type Point = [number, number]
const cross = ([ax, ay]: Point, [bx, by]: Point, [cx, cy]: Point) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
function chain(points: Point[]) {
  const output: Point[] = []
  for (const point of points) {
    while (output.length > 1 && cross(output.at(-2)!, output.at(-1)!, point) <= 0) output.pop()
    output.push(point)
  }
  return output.slice(0, -1)
}

const shapes = await Promise.all(roster.map(async ({ asset }) => {
  const svg = await Bun.file(`public/logos/${asset}.svg`).text()
  const view = svg.match(/viewBox=['"]([^'"]+)['"]/i)?.[1].trim().split(/[ ,]+/).map(Number)
  if (!view || view.length !== 4 || !view.every(Number.isFinite)) throw new Error(`Invalid viewBox: ${asset}`)
  const [, , w, h] = view
  const fixedSize = svg.replace(/<svg\b[^>]*>/i, tag => tag.slice(0, -1)
    .replace(/\s(?:height|width)=(['"])[^'"]*\1/g, '') + ` width="${w}" height="${h}">`)
  const rendered = new Resvg(fixedSize, { fitTo: { mode: 'width', value: 768 } }).render()
  const { data, width, height } = PNG.sync.read(Buffer.from(rendered.asPng()))
  const points: Point[] = []
  for (let y = 0; y < height; y++) {
    let first = width, last = -1
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] >= 128) { first = Math.min(first, x); last = x }
    }
    if (last >= first) points.push([first + 0.5, y + 0.5], [last + 0.5, y + 0.5])
  }
  if (points.length < 6) throw new Error(`Blank mark: ${asset}`)
  points.sort(([ax, ay], [bx, by]) => ax - bx || ay - by)
  const hull = [...chain(points), ...chain(points.reverse())]
  // Decimate by the smallest lost triangular area. Retain some extra vertices on curved marks.
  while (hull.length > 12 || (hull.length > 4 && hull.some((p, i) => cross(hull.at(i - 1)!, p, hull[(i + 1) % hull.length]) < 26))) {
    let min = Infinity, index = 0
    for (let i = 0; i < hull.length; i++) {
      const area = cross(hull.at(i - 1)!, hull[i], hull[(i + 1) % hull.length])
      if (area < min) { min = area; index = i }
    }
    hull.splice(index, 1)
  }
  const xs = points.map(point => point[0]), ys = points.map(point => point[1])
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2
  const scale = 1.04 / Math.max(maxX - minX, maxY - minY)
  const rounded = (n: number) => Number(n.toFixed(5))
  return {
    image: [-cx * scale, -cy * scale, width * scale, height * scale].map(rounded),
    hull: hull.map(([x, y]) => [rounded((x - cx) * scale), rounded((y - cy) * scale)]),
  }
}))
await Bun.write('src/shapes.json', JSON.stringify(shapes) + '\n')
console.log(shapes.map((shape, i) => `${roster[i].name}: ${shape.hull.length} vertices`).join('\n'))

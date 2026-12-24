import { Resvg } from '@resvg/resvg-js'
import { PNG } from 'pngjs'
import { bats, bumpers, rails, wedges } from '../src/course'
import { roster } from '../src/roster'
import shapes from '../src/shapes.json'

// Renderer protocol: one sprite rectangle per logo, three bat lengths, then scenery commands. RGBA pixels follow: logos, then Sahur.
const commands = [
  ...shapes.map(({ image }) => image),
  ...bats.map(({ length }) => [length]),
  ...rails.flatMap(points => points.slice(1).map((b, i) => [1, ...points[i], ...b, Number(i === points.length - 2)])),
  ...wedges.map(points => [2, ...points.flat()]),
  ...bumpers.map(({ x, y, r }) => [3, x, y, r]),
]
const ssize = 64
const sprites = await Promise.all(roster.map(async ({ asset }) => {
  const source = await Bun.file(`public/logos/${asset}.svg`).text()
  const viewBox = source.match(/viewBox=['"]([^'"]+)['"]/i)?.[1]
  if (!viewBox) throw new Error(`Missing viewBox: ${asset}`)
  const square = source.replace(/<svg\b[^>]*>/i, tag => tag.slice(0, -1)
    .replace(/\s(?:height|width|preserveAspectRatio)=(['"])[^'"]*\1/g, '')
    + ` width="${ssize}" height="${ssize}" preserveAspectRatio="none">`)
  const image = new Resvg(square).render()
  if (image.width !== ssize || image.height !== ssize) throw new Error(`Invalid sprite size: ${asset}`)
  return PNG.sync.read(Buffer.from(image.asPng())).data
}))
const sahur = PNG.sync.read(Buffer.from(await Bun.file('art/sahur.png').bytes()))
if (sahur.width !== 70 || sahur.height !== 160) throw new Error('Invalid Sahur sprite size')
const header = Buffer.alloc(8 + commands.length * 9 * 8)
header.writeUInt32LE(commands.length * 9)
header.writeUInt32LE(ssize, 4)
for (const [i, args] of commands.entries()) for (const [j, n] of args.entries()) header.writeDoubleLE(n, 8 + (i * 9 + j) * 8)
await Bun.write('src/bin/track-art.bin.gz', Bun.gzipSync(Buffer.concat([header, ...sprites, sahur.data])))

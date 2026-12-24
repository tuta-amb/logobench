import { framebuffer } from './blood-abi'
import type { race } from './physics'

export const asset = (name: string) => `${import.meta.env.BASE_URL}logos/${name}.svg`

export function painter(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d', { alpha: false })!
  const buffer = framebuffer()
  let image: ImageData | undefined
  return (sim: ReturnType<typeof race>, target: number, overview: boolean, hulls: boolean) => {
    const rect = canvas.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) return
    const dpr = Math.min(devicePixelRatio, 1.5, 4096 / Math.max(rect.width, rect.height))
    const w = Math.round(rect.width * dpr), h = Math.round(rect.height * dpr)
    if (!image || image.width !== w || image.height !== h) {
      canvas.width = w; canvas.height = h
      image = ctx.createImageData(w, h)
    }
    const { ptr, read } = buffer(w, h)
    sim.render(ptr, w, h, dpr, target, Number(overview) | (Number(hulls) << 1))
    image.data.set(read())
    ctx.putImageData(image, 0, 0)
  }
}

import { fixtureSizes } from './fixtures'

export const SHAPE_WIDTH = 32
export const FRAME_WIDTH = 23
export const TRIAL_CUTOFF = 3360
export const STEP = 1 / 120

type Exports = {
  memory: WebAssembly.Memory
  __wasm_call_ctors(): void
  blood_alloc(bytes: number, alignment: number): number
  blood_free(ptr: number, bytes: number): void
  logo_seed(base: number, index: number): number
  logo_wilson(wins: number, n: number, high: number): number
  logo_report(rp: number, rl: number, sp: number, sl: number, op: number, ol: number, field: number): number
  logo_roundness(cp: number, cl: number, id: number): number
  logo_render(pp: number, pl: number, ap: number, al: number, ip: number, il: number, cp: number, cl: number,
    fp: number, fl: number, gp: number, gl: number, w: number, h: number, scale: number, target: number, flags: number, hp: number, hl: number, tick: number, field: number): number
  logo_spectate(cp: number, cl: number, fp: number, fl: number, gp: number, gl: number, vp: number, vl: number,
    friction: number, elapsed: number, speed: number, run: number, reduced: number, hp: number, hl: number, field: number): number
  logo_chaos(hp: number, hl: number, seed: number, enabled: number): number
  logo_setup(cp: number, cl: number, fp: number, fl: number, gp: number, gl: number, mode: number): number
  logo_init(ptr: number, length: number, seed: number, field: number): number
  logo_advance(cp: number, cl: number, fp: number, fl: number, gp: number, gl: number, first: number, steps: number,
    dynamic: number, moving: number, total: number, friction: number, measure: number, hp: number, hl: number): number
}
let engine: Exports | undefined
let art: { ptr: number; words: number; sprites: number; pixels: number } | undefined
let pending: Promise<void> | undefined

export function loadBlood(bytes?: ArrayBuffer) {
  if (engine) return Promise.resolve()
  if (pending) return pending
  return pending = (async () => {
    const data = bytes ?? await (async () => {
      const response = await fetch(new URL("./bin/logo-physics.wasm", import.meta.url))
      if (!response.ok) throw new Error(`Blood WASM download failed: ${response.status}`)
      return response.arrayBuffer()
    })()
    const { instance } = await WebAssembly.instantiate(data, {})
    engine = instance.exports as unknown as Exports
    engine.__wasm_call_ctors()
  })().catch(error => { pending = undefined; throw error })
}

function exports() {
  if (!engine) throw new Error('Blood WASM not loaded')
  return engine
}

export const seedAt = (base: number, index: number) => exports().logo_seed(base, index) >>> 0
export const wilson = (wins: number, n: number) => [exports().logo_wilson(wins, n, 0), exports().logo_wilson(wins, n, 1)] as const

export function reportRows(rows: Float64Array, count: number, field: 8 | 10) {
  const wasm = exports(), scratch = count * 90, output = 410
  const bytes = (rows.length + scratch + output) * 8
  const ptr = wasm.blood_alloc(bytes, 16)
  if (!ptr) throw new Error('Blood report allocation failed')
  try {
    const work = ptr + rows.byteLength, out = work + 8 * scratch
    new Float64Array(wasm.memory.buffer, ptr, rows.length).set(rows)
    if (wasm.logo_report(ptr, rows.length, work, scratch, out, output, field) !== 1) throw new Error('Blood report unavailable')
    return new Float64Array(wasm.memory.buffer, out, output).slice()
  } finally { wasm.blood_free(ptr, bytes) }
}

export async function loadArt(bytes?: ArrayBuffer) {
  if (!engine || art) return
  if (!bytes) {
    const response = await fetch(new URL('./bin/track-art.bin.gz', import.meta.url))
    if (!response.ok) throw new Error(`Race art download failed: ${response.status}`)
    if (!response.body) throw new Error('Race art response was empty')
    bytes = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  }
  const header = new DataView(bytes)
  const words = header.getUint32(0, true), size = header.getUint32(4, true)
  const pixels = 10 * size ** 2 + 70 * 160
  if (words < 117 || words % 9 || size !== 64 || bytes.byteLength !== 8 + 8 * words + 4 * pixels) throw new Error('Invalid race art')
  const ptr = engine.blood_alloc(bytes.byteLength - 8, 16)
  if (!ptr) throw new Error('Race art allocation failed')
  new Uint8Array(engine.memory.buffer, ptr, bytes.byteLength - 8).set(new Uint8Array(bytes, 8))
  art = { ptr, words, sprites: ptr + words * 8, pixels }
}

export function framebuffer() {
  let ptr = 0, capacity = 0
  return (w: number, h: number) => {
    const bytes = w * h * 4
    if (!engine || !bytes) throw new Error('Blood framebuffer unavailable')
    if (bytes > capacity) {
      if (ptr) engine.blood_free(ptr, capacity)
      capacity = Math.ceil(bytes / 65536) * 65536
      ptr = engine.blood_alloc(capacity, 16)
      if (!ptr) { capacity = 0; throw new Error('Blood framebuffer allocation failed') }
    }
    return { ptr, read: () => new Uint8ClampedArray(engine!.memory.buffer, ptr, bytes) }
  }
}

export function bloodWorld(mode: 0 | 1 | 2 | 3, friction: number) {
  const wasm = exports()
  const [config, state, gates] = fixtureSizes[mode]
  const active = mode === 3 ? 10 : mode === 0 ? 8 : 1, moving = active === 1 ? 1 : active + 3
  const viewLength = 29, hazardLength = 14
  const size = (config + state + gates + viewLength + hazardLength) * 8
  const ptr = wasm.blood_alloc(size, 16)
  if (!ptr) throw new Error('Blood WASM allocation failed')
  const stateAt = ptr + config * 8, gatesAt = stateAt + state * 8
  if (wasm.logo_setup(ptr, config, stateAt, state, gatesAt, gates, mode) !== 1) {
    wasm.blood_free(ptr, size)
    throw new Error('Blood fixture setup failed')
  }
  const viewAt = gatesAt + gates * 8
  const hazardAt = viewAt + viewLength * 8
  new Float64Array(wasm.memory.buffer, hazardAt, hazardLength).fill(0)
  const view = () => new Float64Array(wasm.memory.buffer, viewAt, viewLength)
  view().fill(0); view()[3] = 1
  let disposed = false
  return {
    roundness: (id: number) => wasm.logo_roundness(ptr, config, id),
    frame: () => new Float64Array(wasm.memory.buffer, stateAt, state),
    seed(value: number, chaos: boolean) {
      if (wasm.logo_init(stateAt, state, value, active) !== 1 || wasm.logo_chaos(hazardAt, hazardLength, value, Number(chaos)) !== 1) throw new Error('Blood seed init failed')
    },
    advance(tick: number, steps: number, measure = false) {
      return wasm.logo_advance(ptr, config, stateAt, state, gatesAt, gates,
        tick, steps, active, moving, config / SHAPE_WIDTH, friction, Number(measure), hazardAt, hazardLength)
    },
    spectate(elapsed: number, speed: number, run: boolean, reduced: boolean) {
      if (wasm.logo_spectate(ptr, config, stateAt, state, gatesAt, gates, viewAt, viewLength,
        friction, elapsed, speed, Number(run), Number(reduced), hazardAt, hazardLength, active) !== 1) throw new Error('Blood spectator unavailable')
      return view()
    },
    render(pixels: number, w: number, h: number, scale: number, target: number, flags: number) {
      if (!art || wasm.logo_render(pixels, w * h, art.sprites, art.pixels, art.ptr, art.words, ptr, config,
        stateAt, state, gatesAt, gates, w, h, scale, target, flags, hazardAt, hazardLength, view()[0], active) !== 1) throw new Error('Blood renderer unavailable')
    },
    dispose() { if (!disposed) { wasm.blood_free(ptr, size); disposed = true } },
  }
}

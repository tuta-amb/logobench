export const SHAPE_WIDTH = 32
export const FRAME_WIDTH = 23
export const TRIAL_CUTOFF = 3360
export const STEP = 1 / 120

type Exports = {
  memory: WebAssembly.Memory
  __wasm_call_ctors(): void
  blood_alloc(bytes: number, alignment: number): number
  blood_free(ptr: number, bytes: number): void
  logo_init(ptr: number, length: number, seed: number): number
  logo_advance(cp: number, cl: number, fp: number, fl: number, gp: number, gl: number, first: number, steps: number,
    dynamic: number, moving: number, total: number, friction: number, measure: number): number
}
let engine: Exports | undefined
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

export function bloodWorld(config: Float64Array, state: Float64Array, gates: Float64Array, active: number, moving: number, friction: number) {
  if (!engine) throw new Error('Load the Blood engine before creating a race')
  const wasm = engine
  const size = config.byteLength + state.byteLength + gates.byteLength
  const ptr = wasm.blood_alloc(size, 16)
  if (!ptr) throw new Error('Blood WASM allocation failed')
  const stateAt = ptr + config.byteLength, gatesAt = stateAt + state.byteLength
  new Float64Array(wasm.memory.buffer, ptr, config.length).set(config)
  new Float64Array(wasm.memory.buffer, stateAt, state.length).set(state)
  new Float64Array(wasm.memory.buffer, gatesAt, gates.length).set(gates)
  let disposed = false
  return {
    frame: () => new Float64Array(wasm.memory.buffer, stateAt, state.length),
    seed(value: number) { if (wasm.logo_init(stateAt, state.length, value) !== 1) throw new Error('Blood seed init failed') },
    advance(tick: number, steps: number, measure = false) {
      return wasm.logo_advance(ptr, config.length, stateAt, state.length, gatesAt, gates.length,
        tick, steps, active, moving, config.length / SHAPE_WIDTH, friction, Number(measure))
    },
    dispose() { if (!disposed) { wasm.blood_free(ptr, size); disposed = true } },
  }
}

# Blood experiment: v0.0.21

The [live site](https://tuta-amb.github.io/logobench/) still uses the TypeScript/Planck solver from `main`. This branch replaces Planck with a standalone [Blood](https://github.com/anomalyco/blood/releases/tag/v0.0.21) WebAssembly module, rather than wrapping Planck. Blood handles the seeded starts, 120 Hz integration, separating-axis outline collisions, angular impulses, contact friction, times and cutoff. Blood also handles the spectator clock, follow camera and live ranks, draws the whole course to an RGBA framebuffer, and computes the batch report. TypeScript fetches the bytes, forwards browser input, blits the buffer with `putImageData`, binds accessible HTML controls and tables, and manages workers, clipboard and CSV downloads. The shared source geometry and SVGs are preprocessed at build time. The solvers are deliberately not claimed to match numerically.

## Build and test

The checked-in WASM lets `bun install --frozen-lockfile && bun run dev` start without a compiler. Use the 0.0.21 Blood release and a Clang 16+ toolchain with a wasm32 target and `wasm-ld` to regenerate it. I used the portable [WASI SDK 35](https://github.com/WebAssembly/wasi-sdk/releases/tag/wasi-sdk-35). Keep the compiler beside its archive's `std-store/`.

```sh
bun scripts/build-fixtures.ts
bun scripts/build-art.ts
BLOOD=/path/to/blood BLOOD_CC=/path/to/clang BLOOD_WASM_LD=/path/to/wasm-ld sh scripts/build-blood.sh
(cd blood && /path/to/blood test --engine vm)
bun test
bun run build
```

The final binary is about 75 kB (25 kB gzip), with no host imports; the same module runs in the main page and batch workers. The round-control and marked-body rig use the same collision loop as the race. In the frame sample, the OpenAI hull’s mean contact slip was 81.6% on Ice versus 1.8% on Track. Classic eight-logo seed 314159 on Track completed all eight, with OpenAI first in 8.05 s. Chromium passed the visible watch controls, replay link, worker batch, reports and CSV. This is a discrete contact solver for one course, not a general-purpose replacement for Box2D. It uses a single representative contact point per pair, no continuous time-of-impact solver, and two ordered impulse passes per step.

## Browser boundary

- `render.blood` owns the camera viewport, track geometry drawing, outlines, label pixels, logo sampling and compositing, minimap and checkerboard. `spectator.blood` owns the fixed-step time budget, camera easing and live ordering. `report.blood` owns seed strides, winner and slot counts, pairwise outcomes, split and finish medians, roundness and Wilson intervals.
- The renderer blits one RGBA buffer per frame. The DOM does not draw any pieces of the course. Browser text outside the canvas stays HTML so that controls, standings and result tables remain accessible. The build-time sprite atlas is about 12 kB compressed.
- Compared with the prior Blood experiment, combined minified page and worker JavaScript is about 21 kB instead of 32 kB. The remaining browser code is the host interface, markup, event handling and result/CSV serialization. This is a byte count, not a claim that every part of the website was replaced with Blood.

## Issues encountered

- **Two tools are required beyond the Blood archive.** On this Linux host `blood --version`, `blood check` and the VM tests ran directly. WASM codegen got as far as `could not start clang`; providing Clang alone then reached `could not start wasm-ld`. The linker was not auto-discovered next to Clang when only `BLOOD_CC` was set. Setting both paths to the portable SDK fixed the build. These dependencies are documented, not compiler defects. The missing-linker wrapper said `native link failed` despite the wasm32 target.
- **The guide's `--export-memory` notation is easy to read as a CLI flag.** The 0.0.21 `blood guide ffi` mentions it in parentheses after `--emit cdylib`; passing it to `blood build` returns `unknown flag '--export-memory'`. The minimal working cdylib command omits it. The compiler already exported memory for this module; if an actual linker option is needed, put it under the manifest's `Ffi` `ld_flags`, not on the command line.
- **The browser bridge is manual.** The public FFI guide documents mutable slices, but they are lowered to raw `(pointer, element count)` pairs. The host owns allocation, keeps slices disjoint, calls exported constructors, and renews array views from the current memory buffer. This passed the mutable `f64` slice probe and the race tests. No generated JS bindings were used.
- **The large-copy linter flags our `Pose` shape.** The lint correctly reports 328 bytes. Our contact solver uses fixed-size pose arrays and explicit per-contact copies; this is an optimization opportunity in our code, not a Blood failure.
- **Vite worker packaging needed a real bundler-resolved WASM URL.** Treating the module as a relative public file risks resolving it under `/assets/` from a worker. The port uses Vite's `new URL(..., import.meta.url)` asset transform and ES module workers. This is browser/bundler glue, not a Blood defect.

- **Generated fixture numbers need stable host math.** `Math.hypot` differed in the last bit for one rail vertex between the local and CI Bun runs. The generator now uses explicit square, add and square root for these small coordinates. This is a host-side build reproducibility issue, not a Blood compiler bug.
- **Pixel buffers make the slice ABI more visible.** Width/height, packed RGBA channel order, slice element counts and byte offsets are explicit. Allocating a larger framebuffer can grow WASM memory; cached JS typed-array views can then detach, so the blitter reads the current buffer after allocations. The browser copies pixels into its own reusable `ImageData`. These are WASM/browser constraints, not a Blood compiler bug.

No new compiler crash or wrong code was observed in the renderer, spectator or statistics builds. This experiment tested the x86-64 release compiling to wasm32 on Linux and ran it under Chromium and Bun; it says nothing about Blood’s other targets or production readiness.

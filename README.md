# LogoBench

Ten AI logos, one gravity track. An interactive riff on [Adam Holter’s LogoBench](https://x.com/AdamHoltererer/status/2135527485832081493?s=20), measuring the logos under a simulated physics model, not the models behind them.

## Slop disclaimer

AI-generated slop written at the account owner’s request. Read the code before trusting the measurements. It simulates a toy course, not real objects or AI performance.

Original code is under the Unlicense. Brand marks belong to their respective owners.

## Run it

```sh
bun install --frozen-lockfile
bun run dev
bun test
bun run build
```

`dist/` is a static website with no server-side processing, accounts, analytics or external calls during the simulation. On the site, release the logos for a single race or open **Results** and run a browser-worker batch. The seed, surface, and field in a replay URL specify the same starting field. Fresh visits use ten logos; older seed links without `field` keep the original eight, and replay links store `field=8|10`. Fresh visits start with chaos enabled; replay links store `chaos=1|0`, while older seed links without that parameter remain classic. Downloading CSV gives all completed trials, including individual seeds, starting slots, crossing times, DNFs, and a per-effect hit flag for each entrant. A hit records contact only; it does not say that contact caused a DNF.

## What the numbers mean

- The same Planck physics and fixed 120 Hz step drive watch and benchmark. A seed controls slot permutation, small position offsets, logo angles and rotor phases. The renderer never advances physics using a variable step. The replay target is an identical build/runtime; floating-point differences across engines can separate later collision paths.
- Every body has an equal mass and a silhouette normalized to the same longest dimension. `bun scripts/trace.ts` regenerates convex fixtures from alpha pixels in the SVGs; the engine uses at most 12 hull vertices. Convex hulls intentionally ignore cutouts, recesses and disconnected pieces. Fixture inertia still varies by shape. Artwork sources are in [`public/logos/SOURCES.md`](public/logos/SOURCES.md).
- Normal grip is 0.36; Ice is 0.035 and Glue trap is 0.82. A separate fixed-step test on the track’s Launch angle measures tangential motion at the contact point versus the center’s along-ramp speed, sampling only moving contacts. It checks actual rolling, not whether a logo simply rotated while free-falling. Glue trap intentionally makes flat shapes more likely to stall.
- A split starts at the previous timing beam and ends at first downward center crossing. CSV columns labeled `elapsed_seconds` give cumulative times from release. DNF means the center never reached the finish by 28 simulated seconds. A DNF loses to a finisher; dual DNFs are excluded from the pairwise matrix. Exact time ties favor the lower-numbered starting slot. Win share and lane win rate include trials without a winner; Wilson intervals summarize trial sampling only. These figures say nothing about real-world objects or AI performance.

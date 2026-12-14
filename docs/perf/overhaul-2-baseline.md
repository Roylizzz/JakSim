# Overhaul 2: baseline and first findings (14 December 2026)

Branch `perf/overhaul-2`, baseline commit `ae026ee` (main at the time).
Apple M4, Chrome 158.0.8127.108 headless, ANGLE Metal, production Vite build,
`scripts/e2e/run.mjs` unless stated. Machine idle (load average under 2) for
every number below; see "Method notes" for why that matters.

## Matched baseline (`node scripts/e2e/run.mjs --browsers chrome --profiles iphone,desktop --scenes default,cbd,street --label base2`)

| | iPhone 15 emulation (393x659, buffer 353x593, MSAA 2) | Desktop 1440x900 DSF 2 (buffer 1512x945, MSAA 2) |
|---|---|---|
| Loader / hydrated | 9,360 / 21,507 ms | 11,262 / 28,043 ms |
| Stalls during boot | 55, 10,893 ms total, worst 922 ms | 79, 17,298 ms total, worst 884 ms |
| Default p50 / p95 | 16.7 / 18.3 ms (59.9 fps) | 38.7 / 68.9 ms (25.8 fps) |
| Default CPU / GPU | 4.6 / 16.8 ms | 20.4 / 57.4 ms |
| CBD p50 / p95 | 16.8 / 18.1 ms | 36.1 / 49.6 ms |
| Street jump p50 / p99 / max | 16.9 / 602 / 4,380 ms | 28.7 / 826 / 4,514 ms |
| Calls / triangles (default) | 728 / 2.9 M | 1,059 / 4.6 M |
| Programs | 196 | 214 |
| `usedJSHeapSize` peak / steady | 2,967 / 1,071 MB | 3,256 / 1,529 MB |

Phone emulation is Chrome on an M4. It proves nothing about iPhone memory
limits, thermal throttling or WebKit; those need physical hardware.

## Findings

1. **Heap peak is mostly uncollected garbage.** Sampling `usedJSHeapSize`
   every 100 ms on the iPhone profile peaks at 3,252 MB (23.8 s). Forcing
   `gc()` before each sample (every 400 ms) gives a live peak of 1,502 MB and
   ~1,215 MB after hydration. Live memory after hydration, by allocating
   function (CDP sampling heap profiler, 32 KB interval): `initOsmBuildings`
   207 MB, `initRoads` 115 MB, `initTraffic` 110 MB, vegetation 96 MB, then a
   long tail. No single owner; reducing it needs JS object graphs replaced by
   compiled binary buffers (mandate section 03), not one fix.
2. **Desktop is GPU-bound in the main scene pass.** Disabling passes one at a
   time (`?noaq`, GPU timer EMA after 150 settle frames): scene pass off
   58 -> 9 ms; volumetric off 58 -> 44 ms; cloud, bloom, bokeh and grade each
   within noise. Halving resolution (`?dpr=0.5`, 4.4x fewer pixels) gives
   60 -> 32 ms, so roughly 24 ms is per-frame geometry/fixed cost and 36 ms
   scales with pixels. `?msaa=0` saves about 7 ms.
3. **Per-object GPU ablation** (hide a material class, re-measure, noise about
   +/-6 ms): only ground (`gnd*`, roads, sidewalks; 784 meshes) is clearly
   above noise, 16-22 ms at 08:00. At 12:00 the same camera costs 4-6 ms
   less for ground; the time-of-day puddle branch is part, not most, of it.
4. **Main-pass geometry** at the default camera: 4.57 M triangles. Largest:
   `archSolidMerged` 0.90 M, `monasMarble` 0.52 M (24 draws), vehicles
   0.47 M, `parkLamp` 0.19 M (9 draws), `fenceBar` 0.12 M.
5. **Static sun shadow re-renders in 60 of 120 frames** about 18 s after
   hydration with a still camera (2.75 M triangles per render). 27 triggers
   came from `shadowRegistry.appendRealBldg -> syncNewRealBldg` (streamed
   buildings still attaching), the rest from static-visibility signature
   changes. **Not a GPU cost on M4**: forcing zero re-renders changed GPU time
   by less than noise (58.6 vs 60.8 ms). Left alone; it may matter on phones.
6. **Face cleaner** (`cleanCoplanarAndInternalFaces`) built a string per
   triangle. Exact numeric keys: 2.0 s -> 0.73 s on a 3,000-building synthetic
   city with byte-identical output (commits `0c4afd2`, `3de4f4a`).

## Method notes and failed measurements

- **Contention invalidates numbers.** The first run of the same command, while
  other agents had Chrome open, reported hydration 133 s and 113 s of stalls;
  on an idle machine it was 21.5 s and 10.9 s. Benchmarks must run alone.
- **The CPU sampling profiler misattributes.** With 500 us sampling it put
  3.9 s on `initAudio`/`createAcousticGIS`. `performance.now()` marks around
  the same code measured 37 ms for the GIS and 43 ms for the audio step.
  Profiles rank candidates; only marks or A/B timings size them.
- **Per-pass GPU timers inflate on a tile-based GPU.** With `?prof` the pass
  timers summed to 125 ms against a 52 ms total; queries split render passes.
  Use ablation for marginal cost.
- Deferring the acoustic GIS was rejected after reading the code: it reads
  `REC`, `ROADS` and `TREES`, which mobile clears at hydration
  (`src/main.js:501`, `src/world/roads.js:3762`).

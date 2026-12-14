# JakSim performance review, 14 December 2026

Branch perf/overhaul-3, base 1ecf14953a37167929cc6a4e7052add86df775c0.
Runtime through f0baa00, clean-clone pretest fix 60645cd. **Partial, compiled and tested in Node. No rendered release sign-off.**

The original checkout was clean. Its Git metadata was read-only. The same edits were committed in an independent clone. No remote was updated. The baseline production build completed before the first source edit. A second clean build from the base commit excluded ignored local canonical packs. Timings below are Apple M4, arm64, Node 26.12.1. No browser, viewport, DPR, GL allocation, GPU timing or physical phone is represented in these samples.

## Matched experiments

Raw inputs and samples live under [run3](run3/). CPU [before](run3/before.svg) and [after](run3/after.svg) flame charts and the .cpuprofile files cover the entire cold-store Node process, including setup and GC. Sampled separately from the reported timings. The identical baseline harnesses can be copied into a checkout of 1ecf149. Build the default core variant with npm run build on each revision.

| Workload | Base | Candidate | Interpretation |
|---|---:|---:|---|
| Core + surf, mobile 2× stride, median CPU | 183 ms | 31 ms | 5.90× |
| Same, mobile 4× stride | 157 ms | 8 ms | 19.63× |
| Compressed bytes, 2× / 4× | 31,271,853 each | 9,461,754 / 2,785,324 | Additional deployed assets total 12,247,078 bytes per core build |
| Inflated bytes, 2× / 4× | 85,957,832 each | 21,475,780 / 5,367,888 | Sum across two packs, not peak memory |
| Cold update, 512 / 4096 / 16384 parked meshes, p50 ms | .00742 / .04446 / .18946 | .00104 / .00117 / .00221 | 85.7× at largest size |
| Cold update, 16384, p95 / p99 / max ms | .23837 / .36712 / 1.6355 | .00233 / .00296 / 1.27488 | Periodic broad scan remains |
| Stationary mobile query, 1024 / 16384 / 65536 synthetic chunks, p50 ms | .004125 / .027125 / .140834 | .000667 / .000667 / .000708 | 199× at largest size, saves 0.140 ms |
| Mobile grid construction, 65536, single observation | 2.493 ms | 9.729 ms | Regression, plus persistent grid memory |
| Worst pump over ten replays, 2000 / 10000 squares | 3.792 / 4.844 ms | 1.345 / 2.628 ms | Still over 0.8 ms nominal budget |
| Spawn selection, 2048 draws, 64 / 512 / 5000 edges | .101 / .419 / 3.520 ms | .143 / .130 / .163 ms | Smallest pool regresses |
| Same, 15000 / 45000 edges | 10.245 / 30.254 ms | .152 / .207 ms | Up to 146× on synthetic static pools |

Other regressions include cold-store maxima at 512 and 4096 (.199 to .208 ms and .838 to .943 ms). A separate concurrent integration run saw candidate worst pumps of 18.840 and 13.141 ms. Contention was uncontrolled. Neither those observations nor the matched results establish a hard deadline. No module speedups were multiplied together.

- Run node scripts/compile-mobile-bakes-bench.mjs after compilation. One warmup and five in-memory trials, gzip plus decode and original mobile downsample versus precomputed data. SHA-256 of the retained arrays matched at both strides with mobile shaders. Legacy manifests fall back to full packs. Dependency reuse is per raster source. There is no incremental parcel compiler in this change.
- Run node scripts/bench-cold-locality.mjs on both revisions. Fixed orthographic camera at (0,400,0), 200 m square view, all meshes far away, fake workers, 900 updates including scans every 300. No GPU. Run node --cpu-prof scripts/bench-cold-locality.mjs for samples.
- Run node scripts/bench-mobile-grid.mjs on both. One square per 420 m cell, camera at origin, zoom 3, 300 settling and 1000 measured updates. Both versions retain exactly the same 21 shells. This synthetic scale test deliberately exposes the protected count exceeding 15.
- Run node tests/tile-replay-benchmark.mjs on both. The raw rows give pumps, worst pump, final pump and total time in ms. Two warmups. The 240000-vertex case needs 11 pumps now versus 7 to 9 previously.
- Run node scripts/bench-spawn-weights.mjs for 11 paired trials including index creation. Dynamic traffic candidates retain linear selection. The sparse index adds 8 bytes per 16 edges for static pools of at least 128 edges.
- Run node scripts/source-metrics.mjs 1ecf149 --graph and node scripts/source-metrics.mjs --graph. Graphs include literal imports and worker URLs. Runtime event dispatch and reflective calls need separate review.

## Inventory and deletion ledger

| src/*.js recursively | Base | Candidate |
|---|---:|---:|
| Modules / eager reachable / lazy only | 499 / 357 / 140 | 502 / 360 / 140 |
| Edges / branch nodes | 1744 / 62694 | 1749 / 62735 |
| AST nodes / functions | 2664825 / 12404 | 2664124 / 12417 |
| Lines touched by AST node boundaries | 204175 | 204189 |
| Repeated normalized lines in windows of eight | 952 | 818 |

Duplicate line proxy fell 14.1%. The 50% target would require another 342 lines under this metric. No conclusion about semantic redundancy follows from matching text alone. Worker and synchronous fallback now call one packer, tested with equal attribute bytes, bounds and transfer ownership. Both render-target counters share one enumerator. The old whole-chunk mobile replay helper was replaced with the same resumable builder used by desktop. No geometry evidence was removed. place-pins.js and spatial-contract.js are outside main's import closure, which alone does not establish dead code.

Both production outputs contain 22 JS files. Total JS rose from 13,044,805 to 13,049,338 bytes, or 4,699,431 to 4,701,231 bytes summing individual gzip level 9 streams. These totals include lazy chunks. Disk totals across the two working directories are incomparable because the older working directory also contained ignored canonical assets. The new test prerequisite generates canonical packs as well as core packs. Running build after test will copy both sets into dist.

## Critical path and scope

The source dependency graphs describe potential imports. The boot order below follows src/main.js, without assigning timings from older revisions.

1. DOM and loader telemetry start the tile decode pool. Mobile serializes OSM, prebaked data and parcel launch with one decode worker. Desktop overlaps all three with two workers. Surface and height decoding stays deferred on mobile. capabilities.js sets the original mobile strides.
2. Math and renderer initialize materials, facade modules and ground. Roads precede parcel store and OSM buildings. Landmark toolkit and core landmarks precede vegetation, traffic and surface maps. Aviation, sky, post, camera, audio and shadows then initialize. The initial giant split and cold scan precede frame-loop startup.
3. Central hydration and deferred regional builders yield through the landmark scheduler. The flush still runs splitting, adoption and matrix maintenance. The cold-store index reduces parked entry checks between flushes. It does not remove these traversals.
4. On frames, tile replay competes with mobile building, place and street work and the shader warm queue. Cold store GPU targets are 96, 140 or 896 MiB by profile. The first staged item can exceed the 2.4 or 6 MiB per-frame allowance. These are CPU staging and residency estimates, not bounds on driver allocations.
5. Nine disaster source modules remain statically reachable, including the simulation, runtime, meteor and GPU damage bindings. The systems module and Rapier import are dynamic. No idle overhead claim follows from this graph. The debris benchmark covers active synthetic physics only. Run node scripts/bench-disaster-debris.mjs. The hybrid p95 went from .105 to .132 ms at 128 bodies and .256 to .167 ms at 384. These single runs overlapped other activity and no debris implementation changed. Treat the mixed results as noise. NPCs, rail, aviation, spatial audio and World B retain their prior execution paths.

## Invariants and counterexamples

- **Analytical bound under static transforms.** For each parked sphere of center p and radius r, cell center c and radius R satisfy R ≥ distance(c,p) + r + max(viewPad,casterPad). By the triangle inequality the padded sphere lies inside the cell sphere. A rejecting frustum plane excludes every member. Projection onto XZ cannot increase distance, so a rejected lead circle is also safe. This argument assumes finite coordinates and exact arithmetic. Numerical boundary behavior is tested, not formally verified. Cold updates still visit occupied cells, active records and candidates in intersecting cells. Every 300th scan, diagnostics and eviction can remain global.
- **Mobile lookup bound.** The 420 m grid requires at most (ceil(2r/420)+1)² cells per query, at most 169 for r ≤ 2400. There are at most two queries per update plus mounted-set bookkeeping and eviction ordering. The single private replay can be abandoned on teleport. It retains the original ops for future re-entry. The startup set remains synchronous.
- **Admission.** Tile registration checks both count and supplied bytes before committing and blocks reentrant admission during disposal. Its API has no production caller. The separate mobile cache can exceed its nominal count when shells are protected. Strictly dropping those shells would expose missing architecture. A visual fallback and global peak byte admission are unresolved.
- **Scheduling.** Builder work checks deadlines after groups of eight ops and chunks of at most 8192 vertices in the large finalizer. This bounds iteration counts only. A single polygon, array growth, GC, GPU upload and final attachment have no time bound. Landmark hydration and shadow maintenance still operate outside this budget.
- **Lifecycle tests.** See cold-locality and mobile-replay tests for lead, caster changes, swap removal, reparenting, pre-transfer rejection, teleport, disposal and re-entry. Worker loss after detachment is still a risk. See [five historical families](history-properties.md) and [existing ledger](bug-ledger.md). Seven intentional mutations were detected by node tests/history-mutations.mjs. GitHub issue search for the repository returned no issues. This does not establish complete historical coverage.
- **GPU.** See [target inventory](gpu-review.md). Two unused GTAO depth buffers removed, 2,860,704 nominal bytes saved in the documented configuration. Counters were corrected and are not comparable with historical values. No GPU speed claim. No new HLOD or pass fusion without visual evidence.

## Gates, limits and rollback

npm run check in the original workspace passed 1195 tests with 5 skips, zero failures, strict audit zero violations, geometry audit PASS and production build success. Skips covered three GL tests, a missing site-fidelity script and the one-LSB AA test. The first integration run failed a source-string telemetry check after extraction. The audit now probes distinct sentinel targets and checks the call site. Existing Vite circular chunk and large chunk warnings remain. Full gates were run at integration, not independently at every intermediate commit.

A clean clone exposed 127 failing tests missing canonical assets that were already present in the working directory. The pretest script now compiles both variants with existing staleness checks. This increases first-test setup time. The independent clone rerun passed 1195 of 1200 tests with 5 skips and zero failures, both audits and the production build. The clone used the same installed dependencies via a symlink.

Playwright E2E before and after stopped at localhost listen EPERM. Standalone Chrome stopped with SIGABRT, Playwright WebKit was absent, and visual.mjs did not reach rendering. The earlier [M4 results](overhaul-2-baseline.md) are a different revision. No current frame rate, TTI, shader compilation, complete-frame tail latency, heap snapshot, physical iPhone 16 thermal or unified memory result is available. Pan, orbit, zoom, storms, time scrub, World B, disaster persistence, backgrounding, context restore and visual parity remain unverified. Desktop 60 and mobile 30 FPS, sub-3s TTI, sub-50ms arrivals and full feature parity are open release gates. Static roads, landmark construction, shared upload admission, scene-wide hydration maintenance and distant simulation remain future work.

To review from a clean repository containing the base, fetch the bundle into a separate branch and use a fresh worktree. The original working directory already contains the edits. Avoid applying them twice.

```sh
git bundle verify /path/to/JakSim-overhaul-3.bundle
git fetch /path/to/JakSim-overhaul-3.bundle refs/heads/perf/overhaul-3:refs/heads/perf/overhaul-3
git worktree add ../JakSim-review perf/overhaul-3
cd ../JakSim-review
npm ci
npm run check
node tests/history-mutations.mjs
node scripts/e2e/run.mjs --dist dist --browsers chrome,webkit --profiles desktop,iphone --scenes default,cbd,street --label review
```

Rollback by serving a clean build of 1ecf149 and its matching manifest and packs. To undo individual changes on a downstream branch use git revert in reverse dependency order, reverting the mobile adapter before the shared finalizer. Keep the original dirty checkout separate.

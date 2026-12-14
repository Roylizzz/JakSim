# Deletion and consolidation candidates (src/)

Status: static analysis only. Nothing here was built, rendered, benchmarked, or test-run (another agent held the machine). Every number below comes from node scripts run over `src/`, `scripts/`, `tests/` on branch `perf/overhaul-2` at `0c4afd2` + working tree, 2026-12-14. Goal: remove redundant executable code without removing features. Comments, tests, and moving code into generated files do not count.

## How the numbers were produced

- Executable LOC: a small JS lexer that drops blank lines and lines whose only content is `//` or `/* */` comment text. Strings, template literals (including GLSL inside them) count as code. Regex-literal detection is heuristic, so treat totals as plus or minus 0.5%.
- Import graph: `parseAst` (rollup parser shipped inside vite) over every file. Edges: static `import`, `export ... from`, `export *`, `import('literal')`, and `new URL('literal', import.meta.url)` (workers). The `?curation-only` suffix from `vite.config.js` is stripped before resolving. Entry: `src/main.js` (the only `<script>` in `index.html`). Zero dynamic imports with a computed path were found in `src/`.
- Export usage: named imports by name; namespace and dynamic imports count an export as used if the name appears anywhere in the importing file (conservative, over-counts usage).
- Clone detection: every 6- and 8-line window of normalized executable lines (whitespace collapsed, brace-only lines dropped) hashed with md5; a line counts as redundant when it sits in a window that already occurred earlier.
- Spans for duplicate helpers: AST node start/end lines.

Scripts lived in the session scratchpad and were deleted; rerun recipe is the method above.

## 1. Baseline

| Metric | Value |
|---|---|
| Modules in `src/` (`.js`) | 497 |
| Executable LOC | 213,266 |
| Raw lines (incl. comments/blank) | 250,716 |
| Reachable from `main.js` via static edges | 355 modules / 154,159 LOC |
| Reachable only through a lazy edge (`import()` or worker URL) | 140 modules / 58,796 LOC |
| Unreachable from `main.js` | 2 modules / 311 LOC (both used by scripts/tests, see 2.1) |

Per directory (executable LOC, module count):

| Directory | LOC | Modules |
|---|---|---|
| src/world/landmarks | 120,407 | 296 |
| src/world/buildings (incl. regional-grammars) | 17,489 | 25 |
| src/sim | 14,578 | 16 |
| src/world/streetscape | 9,513 | 35 |
| src/audio | 7,450 | 11 |
| src/world (top-level files) | 7,223 | 10 |
| src/world/arch | 5,189 | 16 |
| src/world/vegetation | 4,742 | 11 |
| src/core | 4,251 | 18 |
| src/disaster | 3,686 | 25 |
| src/post | 3,477 | 2 |
| src/atmosphere | 3,284 | 5 |
| src/loop | 2,934 | 4 |
| src/world-b | 2,591 | 5 |
| src/ui | 1,969 | 4 |
| src/engine | 1,741 | 2 |
| src/data | 1,091 | 4 |
| src/workers | 758 | 6 |
| src/main.js | 657 | 1 |
| src/shaders | 236 | 1 |

Top 30 files (exec LOC / raw lines / reach):

| File | Exec | Raw | Reach |
|---|---|---|---|
| src/world/landmarks/senayan-gbk-dpr.js | 6,404 | 7,789 | static |
| src/sim/traffic.js | 4,073 | 4,385 | static |
| src/world/vegetation/trees-wind-bakes.js | 3,743 | 4,119 | static |
| src/post/pipeline.js | 3,452 | 3,592 | static |
| src/world/roads.js | 3,437 | 3,773 | static |
| src/world/landmarks/central-park.js | 3,300 | 3,967 | lazy |
| src/sim/trains-peds-life.js | 3,139 | 3,371 | static |
| src/world/buildings/jakarta-retail-kits.js | 3,123 | 3,682 | static |
| src/world/buildings/osm-buildings.js | 2,943 | 3,119 | static |
| src/world/streetscape/street-furniture.js | 2,814 | 3,048 | static |
| src/world/landmarks/katedral-istiqlal-hi.js | 2,434 | 2,924 | static |
| src/world/landmarks/jaksel-iconic-venues.js | 2,298 | 2,806 | lazy |
| src/world/landmarks/monas-south-ring.js | 2,245 | 2,749 | lazy |
| src/world/landmarks/thamrin-cfd-showcase.js | 2,069 | 2,537 | static |
| src/audio/spatial-entities.js | 2,046 | 2,406 | static |
| src/world/landmarks/tectonic-grammar.js | 2,023 | 2,446 | static |
| src/world/landmarks/taman-anggrek-trisakti.js | 1,954 | 2,341 | lazy |
| src/world/landmarks/tanah-abang-core.js | 1,884 | 2,269 | lazy |
| src/world/landmarks/podomoro-city.js | 1,808 | 2,172 | lazy |
| src/world/landmarks/tomang-raya-corridor.js | 1,793 | 2,219 | lazy |
| src/world/landmarks/monas-merdeka-corridors.js | 1,783 | 2,079 | static |
| src/world/landmarks/tanah-abang-slipi.js | 1,752 | 2,087 | lazy |
| src/world/landmarks/grogol-trisakti-untar.js | 1,690 | 2,091 | lazy |
| src/world/buildings/place-emitter.js | 1,670 | 1,827 | static |
| src/loop/frame-loop.js | 1,661 | 1,834 | static |
| src/engine/renderer.js | 1,656 | 1,692 | static |
| src/world/landmarks/semanggi-quadrant.js | 1,617 | 2,013 | static |
| src/world/landmarks/toolkit.js | 1,582 | 1,709 | static |
| src/world/landmarks/sudirman-kuningan-gatsu.js | 1,558 | 1,963 | static |
| src/world/landmarks/gbk-precinct-detail.js | 1,547 | 1,886 | static |

"static" means reachable from `main.js` without crossing an `import()`; it says nothing about which Rollup chunk the file lands in.

## 2. Reachability and unused exports

Headline: the codebase has almost no whole-module or whole-function dead code. The big redundancy is duplication (section 4) and runtime fallbacks for compiled assets (section 5), not orphans.

### 2.1 Modules unreachable from any runtime entry

| File:line | LOC | Evidence | Risk | Action |
|---|---|---|---|---|
| src/data/place-pins.js:1 | 116 | No `src/` importer. Imported by `scripts/compile-parcels.mjs`, `scripts/plan-street-lots.mjs`, `scripts/world-compiler/site-retail.mjs` and 6 tests | n/a, compile-time data | Keep (compiler input). Optionally move under `scripts/` since the browser never loads it |
| src/world/arch/spatial-contract.js:1 | 195 | No `src/` importer. Imported by `scripts/world-compiler/site-manifest.mjs`, `tests/spatial-contract.test.mjs` | n/a | Keep (compiler validator, named in AGENTS.md) |

Deletable LOC from this category: 0.

### 2.2 Exports referenced nowhere (src, scripts, tests) and not used inside their own file

1,968 named exports total. 145 are imported nowhere, but 119 of those are still used inside their own module (dropping the `export` keyword saves 0 LOC). 26 are referenced nowhere at all:

| File:line | Symbol | Raw span | Evidence | Risk | Action |
|---|---|---|---|---|---|
| src/world/landmarks/tectonic-grammar.js:1557 | `buildOrganicSkylightPod` | 83 | 0 importers; only other textual hit is a string in `scripts/audit-invariants.mjs:409` that FAILS the audit if `export function buildOrganicSkylightPod` disappears | low runtime, but the audit is a string-keyed keep-alive | Delete function and remove it from the audit's required list in the same change |
| src/world/arch/realworld-registry.js:27 | `EXTRA_BRAND_SLOTS` | 64 (incl. comments) | `grep -rnw EXTRA_BRAND_SLOTS src scripts tests` returns only the definition | low (`BRAND_ATLAS_LOGO_MAP`/`EXTRA_BRAND_DEFS` are the live tables) | Delete; if it is meant as slot documentation, it duplicates `EXTRA_BRAND_DEFS` |
| src/world/buildings/regional-grammars/jakarta-districts.js:282 | `pickDistrictStandaloneBrandId` | 49 | definition only | low | Delete |
| src/data/place-pins.js:28 | `BALITUNG_PIN_EVIDENCE` | 9 | definition only | low | Delete (or keep as evidence record; it is data, not logic) |
| src/world/buildings/civic-taxonomy.js:186 | `INFER_SOURCE_LABEL` | 6 | definition only | low | Delete |
| src/sim/unified-agent-kernel.js:50-57 | `LEG_WALK`..`LEG_POI_ACTIVITY` | 8 | definitions only | low | Delete |
| src/world/buildings/evidence-codes.js:11,14 | `RES_REASON_NAME`, `RDTR_JOIN_NAME` | 2 | definitions only | low (could be meant for HUD labels) | Delete |
| src/world/landmarks/minimarket-plan.js:31 | `trafficFacingNormal` | 1 | definition only | low | Delete |
| src/world/landmarks/monas-park-plan.js:59, plaza-indonesia-mark.js:177, plaza-ne-roof-plan.js:67, prasasti-plan.js:114 | `MONAS_GATES_UNRESOLVED`, `PLAZA_MARK_GLYPHS`, `NE_RETIRED`, `POOL2_RING` | 4 | definitions only | low (`NE_RETIRED` documents removed roof lights; it is a comment in array form) | Delete |
| src/world/landmarks/mega-kuningan.js:6, sudirman-benhil-precinct.js:14 | re-exported `*_CURATION` | 0 | real consumer imports the `-plan.js` file directly with `?curation-only` (`osm-buildings.js:49,53`) | low | Drop the re-export line |

Top-level non-exported declarations referenced nowhere in their file: 1 confirmed, `buildMedicalCrossEmblem` at `src/world/buildings/jakarta-civic-kits.js:422` (9 lines, `grep -cw` = 1). Four other hits from the detector (`_provenancePair`, `arc`, `ringsOf`, `frame`) were false positives (spread or property syntax) and were dropped after manual `grep -w`.

### 2.3 Exports used only by tests

237 exports have importers only in `tests/`. 55 of them are also unreferenced inside their own module (raw span about 245 lines, most are 1-line constants exported so a test can assert geometry). The only sizable ones:

| File:line | Symbol | Span | Test |
|---|---|---|---|
| src/world/arch/geo-audit.js:1523 | `auditPostMergeGeometry` | 29 | tests/geometry-engine-invariants.test.mjs |
| src/world/arch/material-roles.js:62 | `computeBrandNightGainHex` | 19 | tests/arch-geometry.test.mjs |
| src/data/place-pins.js:8 | `GUNAWARMAN_PIN_EVIDENCE` | 18 | 3 gunawarman tests |
| src/world/landmarks/thamrin-precinct-plan.js:28 | `THAMRIN_PLAZA_ANCHORS` | 16 | tests/thamrin-precinct-detail.test.mjs |
| src/world/arch/site-context.js:302 | `queryZoneSiteContexts` | 14 | tests/urban-intelligence-jkp7.test.mjs |

Risk: these are test-only APIs, not dead product code; deleting them means deleting or rewriting the test. Not counted in the estimate. `auditPostMergeGeometry` is the one real candidate: a validator that the runtime never calls.

## 3. URL query switches

48 distinct switches. Several use unanchored regexes (`/prof/`, `/gray/`, `/noaq/`, `/novol/`, `/noshcache/`, `/nosmaa/` against `location.search`), so `?profile=x` turns on `prof` and any value containing `gray` toggles grayscale. Consolidating into one parsed `URLSearchParams` (already created in `capabilities.js:27`) fixes that and deletes about 20 regex call sites, not a big LOC win.

| Switch | Read at | Class | Note |
|---|---|---|---|
| `diag`, `diag=clear`, `bootguard` | main.js:113,125,128 | user/support feature | crash-guard diagnostics for phones, keep |
| `mobile`, `tier`, `dpr`, `msaa`, `taa` | capabilities.js:177,186,297,301,294 | user/bench override | keep |
| `q=`, `tier=` | frame-loop.js:1776 | bench | disables persisted GPU profile |
| `cam`, `ll` | camera-picking-hud.js:37, osm-buildings.js:2077 | user feature (deep links) | parsed twice; osm-buildings copy only seeds the eager-build center |
| `cam`, `t`, `mode` in hash | camera-picking-hud.js:1097-1099 | user feature | |
| `cel=1` | camera-picking-hud.js:1044 | user feature (World B / cel mode) | |
| `fusion=canonical` / `world=canonical` | compiled-loader.js:195, parcel-loader.js:250, osm-loader.js:408 | feature flag, decision-gated (canonical world opt-in, HANDOFF says awaiting sign-off) | same 3-line detection copied 3 times, see 4.9 |
| `fusion=expanded` | osm-loader.js:413 | probably obsolete | only appends `&fusion=expanded` to the static `world.json.gz` URL; no server, worker, or file consumes it (`compile-world.mjs --expanded` writes nothing the runtime loads). Acts as a cache-buster only. 1 line |
| `procedural=1` | ground.js:14-15, trees-wind-bakes.js:2997,3371, surf-loader.js:212 | debug A/B for compiled bakes | goes away with section 5 |
| `cohorts=0` | facade-modules.js:143 | debug A/B (site cohorts off) | keep while cohorts roll out |
| `terrain=flat|dem` | ground.js:186, terrain-engine.js:210-308 | debug A/B (`flat` is documented as "legacy flat y = 0 baseline for A/B") | `flat`/`dem` branches about 15 lines in terrain-engine; keep unless A/B is retired |
| `cold=0`, `nosplit` | main.js:260,329 | bench A/B (named in AGENTS.md section 5) | keep |
| `nocache=1` | asset-cache.js:107 | debug | keep |
| `nogtex` | trees-wind-bakes.js:3310 | debug A/B (ground texture pack) | |
| `noshcache`, `noaq`, `novol` | shadows-wind-aq.js:321,893, frame-loop.js:494 | debug/bench | unanchored regex |
| `smaa`, `nosmaa` | pipeline.js:2857 | opt-in A/B, comment says SMAA was replaced by MSAA + fused edge AA | `nosmaa` is redundant (SMAA is already off unless `?smaa`). SMAAPass lives in three/examples, src cost about 3 lines |
| `gray` | frame-loop.js:1399 | debug | |
| `preup` | frame-loop.js:1685 | bench (shader pre-upload probe) | |
| `prof`, `prof=dom`, `bench`, `perf=1`, `cycles`, `checkpan` | shadows-wind-aq.js:1128, frame-loop.js:1795,1798, bench-harness.js:3,252,341 | bench tooling | bench-harness is already lazy |
| `e2e` | frame-loop.js:1714, facade-modules.js:147 | e2e tooling | |
| `archDebug`, `inspect`, `inspectTarget`, `hideTrees`, `sectionAxis/Pos/Y` | frame-loop.js:1412-1421 | debug tooling (AGENTS section 6) | arch-debug-tools already lazy |
| `geoAudit=1` | toolkit.js:431 | debug tooling | but `geo-audit.js` (1,409 LOC) is statically imported by `toolkit.js`, so it is in the static graph even when the flag is off. Not deletable; lazy-load candidate |
| `trafficAudit=1` | traffic.js:4302 | debug | |
| `debugShader` | renderer.js:22 | debug | |
| `avcam`, `avz` | aviation.js:23-24 | debug camera | |
| `cdbg` | clouds-aviation-precip.js:111 | debug | |
| `audiodebug` | audio-engine.js:1076 | debug | |

No switch was found whose only purpose is an old code path that the code itself marks superseded, except `procedural=1` (section 5) and `fusion=expanded`.

Write-only `window.__*` hooks (assigned in src, read nowhere in src/scripts/tests/docs/.dev sources): 16 names, 16 lines: `__apillAudit __barrierKerb __gondangdiaRoof __harmoniGreens __juandaHalte __jumpToGeoConflict __junctionAudit __kaliRails __krukutRail __lmkDedupStats __loadTelemetry __overtureGapfill __pecenonganHalte __pockets __suryoFence __suryoFrontage`. These are devtools-console hooks, reachable only at runtime by a human. Deleting them saves 16 lines and may free retained audit arrays; flag for owner review, not counted as confident.

## 4. Near-duplicate implementations

Clone detector totals across `src/`: 1,056 redundant lines in exact 8-line windows, 1,863 in exact 6-line windows. Largest pairs and named helper clusters below.

### 4.1 Exact block clones with an obvious owner

| Copies (file:lines) | Redundant LOC | What it is | Canonical | Risk | Action |
|---|---|---|---|---|---|
| src/workers/geo-pack.worker.js:47-269 vs src/world/buildings/place-streamer.js:222-486 | 140 | `SRGB_LUT`, `computeSphere`, material-bucket and site-surf packing, duplicated so `place-streamer` has a sync fallback for Node/tests (`place-streamer.js:639`) | new pure `place-pack-core.js` imported by both (same pattern as `surf-core.js`) | low; worker is `type: module`, Vite bundles imports in workers | Extract shared core, both import it |
| src/world/landmarks/toolkit.js:152-369 vs src/world/landmarks/banteng-wave1.js:256-448 | 117 | GLSL patch for merged glass/solid, comments say "Synced 1:1 with toolkit.js `_archSolidMergedBase`" (`banteng-wave1.js:335,405`) | toolkit.js | med: shader program cache keys and uniforms must match exactly, or a new program compiles | Have banteng reuse toolkit's base materials; verify program count unchanged |
| src/world/buildings/place-emitter.js:47-283 vs src/world/buildings/jakarta-apartment-kits.js:13-578 | 74 | `edgeToFrame`, `findFreeParkingGateSlot`, guard/moto slot reservation | place-emitter.js (export) | low | Export from one, import in the other |
| src/world/landmarks/semanggi-quadrant.js:121-150, sudirman-benhil-precinct.js:37-66, sudirman-kuningan-gatsu.js:111-140, scbd-semanggi.js:133-157 | about 78 (3 copies of 26) | `rectFrameOf(ring, prefDir)` | move one copy into `tectonic-kernel.js` next to `dominantWallAngle` | low (pure function) | Consolidate |
| src/world/landmarks/tanah-abang-district.js:18-110, tanah-abang-surroundings.js:26-125 (+ tanah-abang-core.js:49) | 28 + adapter in 3 files | `roofRectLW` shim for the "retired safeRoofBox(ring, angle, inset) -> {L, W, a} API" plus shared palette destructuring | `tanah-abang-core.js` or `tectonic-kernel` | low | Export shim once; better, port the 31 `roofRectLW` call sites to `safeRoofBox` and delete the shim |
| src/world/landmarks/scbd-site-kit.js:239-262 vs src/world/landmarks/sparman-tomang-zone.js:237-260 | 24 | `mkSpatialHash(cellSize).tryInsert` (byte-identical) | new shared util in `landmarks/` | low | Consolidate |
| src/world/landmarks/official-logos.js:158-451 vs 324-524 (same file) | 44 | CanvasTexture setup and logo draw sequence repeated | local helper | low | Extract local function |
| src/world/landmarks/dukuh-atas-kota-bni.js:2-239 vs sudirman-mid-corridor.js:3-197 | 29 | shared header destructuring + local helpers | either | low | Consolidate helper part only |
| src/world/landmarks/central-park.js:38-62 vs tanjung-duren-selatan-precinct.js:283-307 | 24 | gable/hip roof point builder | `component-builders.js` | low | Consolidate |
| src/world/landmarks/kota-bni-mark.js:18-47 vs plaza-senayan-mark.js:20-50 | 22 | 3D lettermark glyph scaffolding | `text-3d.js` | low | Consolidate |
| src/world/landmarks/gbk-precinct-detail.js:87-110 vs gbk-venues-detail.js:42-65 | 21 | `rectFromRing` | `tectonic-kernel` | low | Consolidate |
| src/sim/container-livery.js:334-345 vs src/sim/fleet-livery.js:52-63 | 11 | livery canvas helper | fleet-livery.js | low | Consolidate |
| src/world/landmarks/grogol-trisakti-untar.js:152-165 vs sparman-tomang-zone.js:34-48 | 14 | histogram `dominantWallAngle` (identical to each other, DIFFERENT algorithm from `tectonic-kernel.js:355`, which uses a 4x-angle weighted mean) | export the histogram variant once | low if both import the same copy; switching them to the kernel version changes building orientations (visual change, not allowed silently) | Consolidate the two copies only |

### 4.2 Point-in-polygon

53 ray-cast PIP loops in 49 files (`grep -E '> *[a-zA-Z]+\) !== \('`). 32 named function copies found by name; 3 more hits by name were not PIP (`contact.js:43` bbox, `geo-audit.js:637` half-plane, `gbk-south-promenade.js:35` composite).

| Canonical | Signature |
|---|---|
| src/world/arch/tectonic-kernel.js:271 `export pointInRing(x, z, ring)` | pure, 10 lines |
| src/core/math.js:30 `inRing(x, z, r)` | closure inside `initMath`, exposed only as `ctx.inRing`, so pure `-plan.js` modules cannot import it |

Copies (file:line, signature, span): analytical-picker.js:13 `(x,z,ring)` 11; tectonic-kernel.js:499 `isInside(x,z)` 7 (closure over a ring); civic-kit.js:5 `(W,x,z)` 1; club-olympus-plan.js:122 `(x,z,ring)` 8; dpr-precinct-plan.js:98 `(x,z,poly)` 8; gbk-precinct-detail.js:115 `(x,z,ring)` 10; gbk-road-corridor-engine.js:207 `(x,z,ring)` 10; grand-sahid-plan.js:164 `(p,rg)` 8; grogol-campus-plan.js:25 `(W,x,z)` 1; grogol-trisakti-untar.js:167 `(x,z,rg)` 8; hotel-sites.js:36 `(x,z,p)` 5; jaksel-iconic-venues.js:442 `(px,pz,poly)` 8; karet-hotels.js:83 `(p,rg)` 8; mega-kuningan-plan.js:59 `(ring,x,z)` 1; merdeka-selatan-plan.js:47 `(W,x,z)` 1; monas-merdeka-corridors.js:343 `(px,pz)` 8 (closure); monas-park-plan.js:100 `(x,z,r)` 8; monas-ring-outer-blocks.js:910 `(x,z,ring)` 8; paspampres-campus.js:49 `(x,z,ring)` 4 (reduce form); plaza-ne-roof-plan.js:70 `(x,z,r)` 8; prasasti-plan.js:19 `(W,x,z)` 1; roof-gear.js:2 `(W,x,z)` 1; semanggi-quadrant.js:1422 `(poly,x,z)` 8; senayan-woodland-plan.js:15 `(W,x,z)` 1; skye-rooftop-plan.js:84 `(ring,u,v)` 8; sudirman-mid-corridor.js:1225 `(px,pz,rg)` 8; suryopranoto-plan.js:108 `(x,z,r)` 1; tanah-abang-slipi.js:768 `(ring,px,pz)` 8 and :1718 `(x,z)` 1; mrt-portals-plan.js:175 `(p,x,z,pad)` 5 (padded, different); residential-amenities.js:42 `(x,z,ring)` 8; world-b/cel-world-geo.js:926 `(x,z,ring)` 8.

Differences: argument order only (`(x,z,ring)`, `(ring,x,z)`, `(W,x,z)`, `([x,z],ring)`), plus boundary tie-breaking (`>` vs `>=`) in a few. All are even-odd ray casts. Canonical replacement: `pointInRing` from `tectonic-kernel.js`, with an arg-order adapter where a call site passes `(ring, x, z)`. Risk: low for the 20-ish multi-line copies; points exactly on an edge may flip, which matters only where a test asserts an on-edge point. Net saving about 140 LOC (multi-line copies, minus one import line each). The 1-line copies save nothing net.

### 4.3 Segment distance and polyline distance

19 named copies, 117 lines: osm-loader.js:63 `ptSegDist(px,pz,ax,az,bx,bz)` 7; roads.js:2584 same 5; central-park.js:2722 `dSeg(x0,z0,x1,z1)` 5; club-olympus-plan.js:130 `segDist(px,pz,a,b)` 5 and :140 `distToPolyline(x,z,pts)` 5; grand-sahid-plan.js:184 `distToPolyline(p,pts)` 9; jaksel-iconic-venues.js:450 `distToSegSq` 6 and :456 `distToPolyline` 8; karet-hotels-plan.js:165 `distToPolyline(p,pts)` 9; katedral-istiqlal-hi.js:2867 `dS2` 7; mega-kuningan-plan.js:55 `segDist(x,z,a,b)` 4; monas-park-plan.js:88 `segDist` 5 and :94 `distToPolyline` 5; monas-ring-outer-blocks.js:904 `segDist` 6; prasasti-plan.js:20 1; scbd-site-kit.js:157 `distSeg2` 7; suryopranoto-plan.js:14 `segDist` 5; thamrin-cfd-showcase.js:1953 `distSeg2` 7; road-corridor-intel.js:836 `distToPolyline(pts,x,z)` 11. Plus 103 inline `Math.max(0, Math.min(1, dot/len2))` projections that are not separate functions.

Signature differences: flat scalars vs `[x,z]` pairs, squared vs unsquared result, arg order on `distToPolyline`. Canonical: none exists as a pure export today. Add `segDistSq` / `segDist` / `polylineDist` to `tectonic-kernel.js` (pure, already imported by most landmark code). Saving about 75 LOC net. Risk low (squared vs unsquared must be preserved per call site).

### 4.4 Seeded hash / RNG

| Kind | Copies | Equivalent to canonical? |
|---|---|---|
| `mulberry` (core/math.js:3, exported) | world-b/cel-world-geo.js:14, world-b/world-b-arch.js:18 (byte-identical, 8 lines each); audio/acoustic-propagation.js:183 `mulberry32` (9 lines, `>>> 0` variant) | world-b: yes, import from `core/math.js`, 16 LOC. Acoustic: same output bits as far as I can tell by reading (both are mulberry32), but not proven, so 9 LOC needs a unit check |
| sin-hash `fract(sin(a*k1+b*k2)*43758.5453)` | 63 lines in 51 files. Constant pairs: `12.9898,78.233` x25, `127.1,311.7` x18 (= `ctx.hj`), plus 5 one-offs | only the `127.1,311.7` copies equal `hj`. Replacing the `12.9898` ones with `hj` moves every seeded tree/prop in those sites (deterministic output changes). Save is about 0 net (all 1-liners), so value is consistency only |
| FNV-1a 32 | parcel-loader.js:22 `export fnv1a32` (canonical candidate), inline copies in osm-buildings.js:1763, kyai-tapa-grammar.js:45, sudirman-gatsu-grammar.js:50, kemanggisan-tanjung-duren-grammar.js:37, monas-hi-plazas.js:26,419, street-furniture.js:1015, street-lots.js:10, disaster/random.js:1 | yes (all FNV-1a with `Math.imul`; `>>> 0` placement does not change the low 32 bits). Import the existing `fnv1a32` (or move it to `core/math.js`), about 30 LOC net. Risk low |
| `surf-core.js:33 hj` | intentional copy so the worker/compiler stay ctx-free | keep |

Root cause of most geometry and hash copies: `core/math.js` exposes `hj`, `areaR`, `centroid`, `inRing` only as closures on `ctx` (`initMath`). Pure `*-plan.js` modules (written to be test-importable) therefore re-implement them. Hoisting those four to plain exports kills the whole class.

### 4.5 Polygon area / centroid / bbox

Area: core/math.js:20 `areaR` 5; tectonic-kernel.js:255 `ringSignedArea` 8; massing-variants.js:17 1; ground-lattice.js:24 1; club-olympus-deck.js:9 1; grand-sahid.js:18 1; mega-kuningan-plan.js:24 1; plaza-ne-roof.js:7 1; world-b/world-b-arch.js:27 `signedAreaXZ` 8. Centroid: core/math.js:25 5; tectonic-kernel.js:264 6; hotel-sites.js:35 1; paspampres-campus.js:61 1; residential-amenities.js:32 `polyCentroid` 9 (area-weighted, different result from the vertex-average ones). Bbox: dukuh-atas-kota-bni.js:202 `ringBounds` 9; senayan-outer-ring.js:55 `ringBounds` 11. Net saving about 30 LOC; low risk except `polyCentroid` (area-weighted; keep separate).

### 4.6 Insets / offsets

tectonic-kernel.js:317 `safeInset` (canonical); toolkit.js:1110 wraps it with retries (fine); osm-buildings.js:1708 `insetRing` 3, katedral-istiqlal-hi.js:1480 `insetPoly` 11, scbd-semanggi.js:162 `insetRing` 7, tectonic-grammar.js:51 `offsetRing` 4 (thin wrapper over kernel `offR`, fine). The raw miter-offset copies (katedral, scbd-semanggi, osm-buildings) differ from `safeInset` (no validity checks), so swapping changes output where `safeInset` would return null. Medium risk; about 20 LOC. Not counted as confident.

### 4.7 Spatial grids and occupancy

Ad-hoc `Map`-keyed cell grids: 40+ named instances (`bGrid` osm-buildings.js:1418 and terrain-engine.js:104; `bldGrid` gbk-road-corridor-engine.js:318, kolong-tol-gates.js:46, tanjung-duren-selatan-precinct.js:138; `railGrid` osm-loader.js:170, network-interconnect.js:87, kolong-tol-gates.js:44; `roadGrid` gbk-road-corridor-engine.js:241 vs the canonical `road-corridor-intel.js`). Landmark-local building/road grids duplicate data that `getBuildingSiteContext` / `getRoadCorridorIntel` already index. Saving likely 100-200 LOC but each needs a semantic check (cell size and which features are indexed differ). Needs runtime verification.

Occupancy: `pushOccRect` copied in monas-park-bi.js:234, petojo-school-cluster.js:72, roxy-grogol.js:60, tanah-abang-slipi.js:44 (3-line identical, 9 LOC). These push into the shared `OCC` polygon list, which is a different mechanism from `ParcelOccupancyLedger` (parcel-ledger.js:253); local `occGrid`/`isOccupied`/`markOccupied` in senayan-precinct-detail.js:839-852, `locOcc` in katedral-istiqlal-hi.js:2849 and thamrin-nine-hi.js:500, `scbdOcc` scbd-site-kit.js:104 are private occupancy maps. Consolidation is architectural; not counted.

### 4.8 Materials, signs, curbs

- Materials: 2,079 `new THREE.MeshStandardMaterial(` calls in 120 files (1,954 in landmarks). Only 91 are exact repeats of another literal (72 distinct literals), plus about 17 local `mat(hex, rough, metal)` one-line wrappers. These are per-site palettes, not a duplicated factory. Low LOC value.
- Sign builders: 20 local builders (`makeLabelSign` roxy-grogol.js:65 and tanah-abang-slipi.js:56; `makeSign` in jaksel-iconic-venues.js:102, monas-park-bi.js:205, monas-south-ring.js:149, tanah-abang-hub-waterfront.js:146; `mkSenSign`, `mkTomSign`, `mkTjHalteSign`, `mkSimpleSign`, `mkSignMat`, `mkGtSignMat`, ...) next to the canonical `sign-atlas-batcher.js` / `shared-palette.js:74 mkArchSign` / `component-builders.js:263 buildMountedLightboxSign`. Each local builder bakes its own canvas look; folding them into the atlas is a visual-equivalence job, not a mechanical one. Needs runtime verification; not counted.
- Curbs: canonical `parcel-composer.js:503 emitRoadsideDrainAndCurb`, `component-builders.js:393 buildPlinthAndCurbRamp`, `ground-grammar.js:210 emitCurbAndDrains`; local copies `cideng-access.js:40 kerb` 4, `monas-merdeka-corridors.js:620 kerb` 6, `katedral-istiqlal-hi.js:1018 emitKanstin` 12, `thamrin-plaza-bii.js:20 curb` 4, `karet-hotels.js:151 stripedKerb`. Signatures differ (u/v frame vs world points). About 30 LOC; medium.

### 4.9 Small config duplicates

- Canonical-world detection copied 3x: compiled-loader.js:191-196, parcel-loader.js:246-251, osm-loader.js:407-409. One helper, about 8 LOC saved.
- `!/[?&]procedural=1/.test(location.search)` 5x (see section 5).
- `cam`/`ll` parsing twice (camera-picking-hud.js:37, osm-buildings.js:2076-2084).

## 5. Runtime fallbacks for compiled assets

Fact that drives the risk call: the browser already cannot boot without compiled assets. `osm-loader.js:409-413` loads only `/compiled/world.json.gz` (or `world-canonical.json.gz`); there is no raw-OSM path. `public/compiled/` is gitignored and rebuilt by `prebuild` (`vercel.json` runs `npm run build`), and the compiler inputs (`public/data/*.json.gz`, DEM JSON) are tracked. So the procedural fallbacks below only run when (a) `?procedural=1`, (b) the manifest loads but one bake fails to fetch/decode or has mismatched dims/version, or (c) a test runs without `ctx.PREBAKED`. The compiler holds separate copies of the same generators, so each runtime fallback is a second implementation.

| Runtime fallback (file:line) | Exec LOC | Compiled path and condition | Compiler copy | Risk / rare path | Action |
|---|---|---|---|---|---|
| trees-wind-bakes.js:3003-3031 AO raster+blur | 29 | `_preBakes?.ao` from `core-bakes.bin.gz`; `_preBakes = !procedural ? ctx.PREBAKED?.cityBakes : null` (line 2997) | scripts/world-compiler/city-bakes.mjs (own `rasterPolysScalar`, `gaussBlur`) | med: partial bake failure on mobile network | Replace with neutral 1x1 texture + `console.warn`, like the wind path already does |
| trees-wind-bakes.js:3244-3261 greenBlur | 18 | `_preBakes?.greenBlur` | city-bakes.mjs | med | same |
| trees-wind-bakes.js:3273-3305 smog | 33 | `_preBakes?.smog` (mobileShader already uses analytic smog) | city-bakes.mjs | med | same; analytic path exists as the fallback |
| trees-wind-bakes.js:3470-3474 land-use canvas | about 6 + `bakeCanvas` | `_preBakes?.lu` | city-bakes.mjs | med | same |
| trees-wind-bakes.js:2954-2980 `boxBlurPass` + `gaussBlur` | 27 | used only by the three fallbacks above (lines 3022-3024, 3257, 3296-3297) | city-bakes.mjs:212,238 (copy) | dies with the fallbacks | Delete |
| engine/renderer.js:1498-1639 procedural PBR (`ph`, `pvn`, `pfbm`, `mkPBR` + wall/tile/water lambdas at 1502-1515, 1517-1530, 1620-1639) | about 63 | `prePbr = ctx.PREBAKED?.pbr` from `pbr-bakes.bin.gz`; ternary per texture. Mobile nulls `PREBAKED.pbr` only at main.js:600, after the renderer step (main.js:256), so mobile also takes the prebaked path | scripts/compile-world.mjs:60-150 (same lambdas, line-for-line) | med: if `pbr-bakes` alone fails, walls lose micro-normal detail instead of falling back | Delete runtime generators; on failure use flat neutral PBR bytes. Or move generators into one shared module imported by the compiler (moves code, no src saving) |
| data/surf-loader.js:11-177 `packSurfPayload`, `runSurfWorker`, `saveSurfCache`, IDB-cache branch at 257-282 + workers/surf.worker.js | about 200 + 15 | `ctx.PREBAKED.surfHeightPromise || loadSurfHeight()` (surf-height.bin.gz); fallback when `!forceProc` fails or the prebake resolves empty (line 249-252) | `scripts/world-compiler/city-bakes.mjs` imports `src/workers/surf-core.js` directly (shared, keep) | med: surf-height is the largest bake (22.5 MB gz), most likely to fail on flaky mobile networks. Fallback there costs a full worker rebuild | Delete procedural path and keep the 1x1 placeholder textures already seeded at 217-227; `surf-core.js` stays for the compiler but leaves the browser bundle |
| trees-wind-bakes.js:2243-2250 wind | 0 | already reduced to a uniform-wind fallback | n/a | n/a | done, use as the template for the others |
| world/ground.js:14-15, 67-99 | 0 | no procedural fallback; missing envSdf/DEM leaves placeholders | n/a | n/a | only the `procedural=1` regex goes |
| world/buildings/facade-modules.js:68-132 `makeFallbackRoadNear` | 65 | used only when `getRoadCorridorIntel(ctx)` returns null, i.e. `ctx.ROADS` empty (road-corridor-intel.js:924-930) | `road-corridor-intel.js` is the canonical index | low in browser (roads init before facades), but tests or partial boots may hit it | Delete after confirming no test builds facades without ROADS |

Subtotal: about 465 LOC, all "needs runtime verification" because each removes a fallback that only a failure path exercises. Verification: boot with each bake URL forced to 404 (one at a time) and with `?procedural=1` before/after; confirm placeholders render and no exceptions.

## 6. Legacy world vs canonical world (decision-gated)

HANDOFF.md:72: "Legacy remains default; canonical opt-in via `?fusion=canonical`/`?world=canonical`", awaiting sign-off. Once one world is chosen, every branch that exists only to patch the other world dies. Listed, not counted (product decision, not deletion evidence):

| File:line | Legacy-only or canonical-only logic |
|---|---|
| src/world/landmarks/merdeka-selatan-plan.js:32 | `EMB_PARTS` "legacy quantized copies of building:part rings; only legacy uses this fallback" |
| src/world/streetscape/scbd-eastway.js:37-42 | restores tunnel ways the legacy extract stripped |
| src/world/streetscape/scbd-loop.js:42 | signal nodes only in canonical metadata |
| src/world/streetscape/thamrin-frontage.js:71-78 | dual-format footway identity check |
| src/world/streetscape/scbd-park-crossings.js:18 | "Legacy world.json lacks sigMeta" guard |
| src/data/osm-loader.js:172, 339, 357, 377, 639 | `canonicalPrefiltered` skips legacy-only rail/road/water rejection; schema switch |
| src/world/buildings/facade-modules.js:12,141 | `legacySites` vs `canonicalSites` cohort JSON |
| compiled-loader/parcel-loader/osm-loader variant pickers | see 4.9 |
| public/compiled `*-canonical.*` and `site-cohorts{,-canonical}.json` | duplicate asset sets (data, not counted) |

## 7. Hardcoded per-region logic duplicating a data-driven mechanism

| Location | Size | Duplicates | Evidence | Risk | Action |
|---|---|---|---|---|---|
| src/world/vegetation/trees-wind-bakes.js (e.g. 550, 584-588, 1473-1477, 1639, 1859-1862, 1995-2133, 3071-3075, 3486) | 132 lines carrying 4+ coordinate literals; 17 `boxHit` rects + 14 `Math.hypot` circle exclusions inside named site functions (`inGtTomang`, `inSultanClear`, `inSemanggiOrMrtClear`, ...) | `ctx.CUSTOM_STERILE_RECTS` / `registerParcelExclusion` (99 call sites) and `tree-clearance.js` | site names in comments match modules that already register sterile rects (e.g. grogol-trisakti-untar.js:1514, senayan-gbk-dpr.js:2835, tanah-abang-slipi.js:2066) | med-high: ordering. Stage-0 TREEDATA is culled during boot, before lazy Stage-1 landmark bundles register their rects, which is probably why these rects were hardcoded | Move the rects into a static table owned by each site module (importable without loading the bundle, like `*_CURATION` with `?curation-only`); net LOC roughly neutral, value is one mechanism. Any rect already registered by the site module is a true duplicate, but that needs the runtime list compared |
| src/world/roads.js:75-349 | 225 lines carrying OSM way IDs; per-corridor sets `TOMANG_UP_IDS`, `TA_UP_IDS`, `SUDIRMAN_BRIDGE_IDS`, `TOL_MERAK_IDS`, `SEMANGGI_*`, with per-corridor accumulators `TOMANG_UP_DATA`, `SCBD_UP_DATA`, `TA_UP_DATA` (1427-1436) | `network-interconnect.js` + `who-owns` ownership index | ID sets are data embedded in a shared module | med (render-critical) | Hoist to a corridor table keyed by role; LOC neutral |
| src/world/buildings/osm-buildings.js | 759 lines with OSM IDs | `*_CURATION` exports already split via `?curation-only` | inline shell curation lives next to imported curation dictionaries | low | Data, not logic; no LOC win |
| src/world/landmarks/stage1-*.js override hooks | small | `GROUP_KIND`, `MULTI_TENANT_HUBS`, `resolveRealWorldCivic` | not measured | n/a | n/a |

Honest read: section 7 is consolidation, not deletion. Expected executable-LOC saving is near zero; the gain is one ordering-safe exclusion mechanism instead of two.

## 8. Other legacy shims found by marker grep

| File:line | LOC | Evidence | Action |
|---|---|---|---|
| src/main.js:575-579 `districts` adapter | 4 | used once at main.js:673 (`districts.allDone()`); comment says it exists for external callers | inline `worldStreamer.allDone()`, low |
| src/world/buildings/place-streamer.js:145-146 `brandSigns` getter | 2 | only consumer is place-emitter.js:557 `bld.brandSigns.length` (test fixture `tests/residential-clusters.test.mjs` passes an array) | switch consumer to `brandSignsCount`, low |
| src/core/background-loader.js:485-497 `LegacyProgress` | about 12 | still called from `dom.js:132` for world-module `loaderSet` calls | keep until `loaderSet` callers migrate |
| src/sim/junction-control.js:377, 428, 628, 863, 1145 | unmeasured | "backward-compatible `sig` shape for audio-engine.js" | audio-engine is the last consumer; port it, then delete, med |
| src/world/landmarks/gbk-south-plaza-plan.js:14 `isLegacyGbkStatueFountain` | small | used by trees-wind-bakes.js:3711,3729 and gbk-precinct-detail.js:1722 | depends on atlas version, keep |

## 9. Estimate

| Bucket | LOC (exec, approximate) | Basis |
|---|---|---|
| Confident: unreferenced exports and locals (2.2) | about 230 (`buildOrganicSkylightPod` 83 needs the audit string removed in the same commit) | grep and AST evidence |
| Confident: exact clones with an owner (4.1, low-risk rows) | about 470 (place-pack core 135, apartment/emitter 70, `rectFrameOf` 75, tanah-abang shim 50, spatial hash 23, logos 40, smaller pairs about 75) | clone detector + manual read |
| Confident: pure-helper consolidation (4.2-4.5, 4.9) | about 300 (PIP 140, segDist 75, FNV 30, area/centroid/bbox 30, world-b mulberry 16, config 10) | AST spans; requires hoisting `hj/areaR/centroid/inRing` out of `initMath` |
| Confident total | about 1,000 | 0.47% of 213,266 |
| Needs runtime verification: compiled-asset fallbacks (5) | about 465 | fallback-only paths |
| Needs runtime verification: banteng shader clone (4.1) | about 110 | program-cache equivalence |
| Needs runtime verification: landmark-local grids, curbs, insets, signs, write-only hooks, acoustic mulberry, junction `sig` shim | about 250-450 | semantics differ per call site |
| Needs verification total | about 825-1,025 | |
| Decision-gated: legacy/canonical world (6) | not measured | product sign-off |

Realistic ceiling without a product decision: about 1,800-2,000 executable LOC (under 1% of `src/`). The data does not support a large-percentage purge: 2 of 497 modules are unreachable (both compiler inputs), 26 of 1,968 exports are dead, and the measured exact-duplicate mass is 1,056 to 1,863 lines. The rest of `src/` is reachable feature code, 56% of it in `src/world/landmarks` site modules. Bigger cuts would mean deleting features (World B, disaster, a district) or choosing one world variant.

# JakSim historical bug ledger (input for generalized property tests)

Built 2026-12-14 on `perf/overhaul-2` (HEAD `0c4afd2`), read-only: `git log --all`, `git show` diffs, `HANDOFF.md`, `AGENTS.md`, `docs/perf/*.md`, `docs/disaster-contract.md`, `tests/*.test.mjs`, `scripts/audit-invariants.mjs`. Nothing was run (no `npm test`, no browser). Every "HEAD status" was checked by grep/sed on the working tree, not by execution.

Legend:
- **Root cause** comes from the diff. Where only the commit message or a doc states it, it says so. `INFERRED` = my reading, not shown directly.
- **Coverage** `snapshot` = regex/string match on source or a fixed example; `lint` = repo-wide static scan for a banned pattern; `property` = assertion over a generated or full real-data input domain; `model` = drives real code through a state sequence.
- **Mutation** = the code change at HEAD that a correct property test must catch. For bugs still open on HEAD, the property must fail on HEAD as-is.
- **Node** = feasible in plain `node --test` without a browser.

## Headline finding: fixes that never reached this branch

`perf/spatial-contract` (19 commits) and `origin/capy/dedupe-re-streamed-sterile` (1 commit) are not ancestors of HEAD (`git log HEAD..perf/spatial-contract`). Their fix-carrying files are absent here: `src/core/cpu-drop.js`, `src/world/road-level-solver.js`, `src/world/landmarks/owned-part-ids.js`, `src/world/spatial/contract.js`, `tests/{cpu-drop,road-level-solver,owned-part-ids,resource-registry-instanced,build-field-readiness,fast-box-geometry}.test.mjs`. Some bugs were fixed again on HEAD by other commits with other code (noted per entry). Still open on HEAD by grep: B-R1 (road ribbon z-fight), B-S5 (sterile-rect dedupe window), B-S6 (cold-store full rescan), B-X1 (ResourceRegistry InstancedMesh leak, partial), B-X2 (volumetric RT churn), B-X4 (freezeStaticMatrices), B-RN7 (uVolOn flap), B-RN10 (vacuous hot-loop audit). B-R4 (street-parking anchors) is open with no fix anywhere.

---

## 1. Geometry / footprints

### B-G1 safeRoofBox field mismatch produced NaN roofs
- **Symptom**: seven malls (Setiabudi One, Kuningan City, ...) and three Tanah Abang precincts emitted NaN geometry that never rendered and warned in every shadow pass. Listed as a known open issue in `60120eb`.
- **Fix**: `97fb737`.
- **Root cause (diff)**: `safeRoofBox()` returns `{pw, pd, ang}` but call sites read `sb.w`/`sb.d` (`jakarta-notable-malls.js`), `rb.a` (`scbd-outer-district.js`), and Tanah Abang used a retired `(ring, angle, inset) -> {L, W, a}` signature. `undefined * k` became NaN.
- **Invariant**: every field a caller reads from a geometry-helper result is one the helper returns; every emitted vertex is finite.
- **Repro**: `const sb = safeRoofBox(ring); new BoxGeometry(sb.w, 1, sb.d)` gives NaN positions.
- **Property**: for random simple polygons (convex, concave L/U, with holes, 4..64 vertices, 5..400 m extents) `safeRoofBox(ring, {margin})` returns either null or `{cx, cz, pw, pd, ang}` all finite, `pw, pd > 0`, and the 4 box corners lie inside `ring` at distance >= `margin`. Plus a scene-level property: every `LMK.put` geometry has finite positions (a cheap guard inside the LMK batcher in a Node harness).
- **Coverage**: `tests/safe-roof-box-fields.test.mjs:30` (lint: scans every `const x = safeRoofBox(` binding for unknown field reads). `tests/spatial-containment.test.mjs:61` (snapshot: one L-ring). No random-polygon property; no finite-vertex guard on LMK.
- **Mutation**: `src/world/arch/tectonic-kernel.js:552` rename `pw: hw * 2` to `w: hw * 2` (lint catches); for the geometric property, change `margin` handling so the box grows by the margin instead of shrinking.
- **Node**: yes. Pure function over arrays.

### B-G2 Mirrored panel divided by an epsilon floor (572 km roof)
- **Symptom**: SMAN 25 gate-booth roof panel launched 572 km into the sky.
- **Fix**: `4eacf23`.
- **Root cause (commit message + test comment, diff confirms new code)**: `(v - v0) / Math.max(1e-6, v1 - v0)` turned a mirrored span of -2.2 m into 1e-6. New code keeps the sign: `src/world/landmarks/petojo-school-cluster.js:119-120`.
- **Invariant**: interpolation parameters over a signed span stay in [0, 1] for points inside the span; guards against zero must not change sign.
- **Repro**: `slopedPanelGeo(f, -1, 1, 2.45, 0.25, 2.52, 2.26)` (v1 < v0).
- **Property**: for random `(u0, u1, v0, v1)` with either ordering and `y0, y1` in [0, 10], every vertex y of `slopedPanelGeo` lies in `[min(y0,y1) - thick, max(y0,y1) + thick]`. Generalize to every exported lerp/remap helper.
- **Coverage**: `tests/signed-span-guard.test.mjs:9` (lint: regex bans `/ Math.max(1e-N, a1 - a0)`). Lint misses `Math.max(eps, Math.abs(..))`-free variants like `/ Math.max(0.001, span)`.
- **Mutation**: `petojo-school-cluster.js:120` replace with `(slopeAxis === 'u' ? u - u0 : v - v0) / Math.max(1e-6, span)`. Note `slopedPanelGeo` is a closure inside the module, so a property test needs it exported first.
- **Node**: yes (needs export of the helper).

### B-G3 Minimarket 3D logo sank into the facade
- **Symptom**: logo back plate buried behind the lightbox face.
- **Fix**: `4eacf23`.
- **Root cause (diff)**: unit logo built "centred on the origin, face at z = 0, plate behind it"; fix translates the merged geometry `+0.06` so the plate starts at z = 0 (`src/world/arch/minimarket-logo-geo.js:61`).
- **Invariant**: wall-mounted geometry never has vertices behind its mount plane.
- **Property**: for every logo id and random `ang`, slot `sw x sh`: all vertices satisfy `along(normal) >= 0`, inside slot.
- **Coverage**: `tests/minimarket-logo-geo.test.mjs:8` (property over all ids x 3 angles; real property, narrow angle sample). Generalization gap: no equivalent for `fitBrandSign`, `text-3d.js` channel letters, `official_lightbox`.
- **Mutation**: delete `.translate(0, 0, 0.06)` at `minimarket-logo-geo.js:61` (existing test catches).
- **Node**: yes.

### B-G4 `building:colour` lists and near/far LOD colour disagreement
- **Symptom**: three warned "Unknown color"; skyline LOD reused the previous building's colour, so near and far LODs differed.
- **Fix**: `deb5b64`.
- **Root cause (diff)**: skyline path used `THREE.Color.set(r.c)` on raw tags like `"green;white"`; on failure three keeps the old value. Near path used `parseHex`, which did not split `;`.
- **Invariant**: one parser per OSM tag; any two LODs of one feature derive identical attributes from identical input.
- **Property**: for random tag strings (named colours, `#rrggbb`, `rrggbb`, `;`-lists, junk, empty, whitespace, upper case) `parseHex(s)` returns -1 or an int in [0, 0xffffff], and `parseHex("a;b") === parseHex("a")`. LOD-parity property: near-LOD meta colour and skyline colour of a building are equal (needs both paths exported).
- **Coverage**: none (grep `parseHex` in tests: 0 hits). `parseHex` is module-private at `src/world/buildings/osm-buildings.js:566`.
- **Mutation**: `osm-buildings.js:566` drop `.split(';')[0]`.
- **Node**: yes for the parser after export; LOD parity needs a stubbed build, feasible (INFERRED).

### B-G5 Owned `building:part` extruded through bespoke towers
- **Symptom**: JB Tower: 126 m OSM part `w1244102880` extruded through the 98 m bespoke tower; on mobileLite, south modules (IDX, Sudirman Place, Ratu Plaza, Menara Astra) mounted after the part renderer, so their runtime `LMSKIP.add` was too late.
- **Fix**: `57a9e23` (static `OWNED_PART_IDS`, NOT on HEAD). HEAD addresses the race differently: deferred part streaming waits for all containing regions and boot-time explicit consumption (`HANDOFF.md:76-77`, `src/world/landmarks/monas-hi-plazas.js:433`, `explicitlyConsumedAtBoot`).
- **Root cause (diff + message)**: ordering race between part renderer and lazy region modules that register ownership at runtime.
- **Invariant**: a part is emitted by exactly one owner, independent of module mount order.
- **Property**: for every permutation of region mount orders (central, west, south, and failure of any one), the multiset of emitted part ids from the generic renderer is disjoint from the set consumed by bespoke modules, and `emitted + consumed + pending == total` per HANDOFF accounting.
- **Coverage**: `tests/canonical-core.test.mjs:109,114,132,135` (snapshot regex: e.g. `/LMSKIP\?\.add\('w1244102880'\)/`). No order-permutation test.
- **Mutation**: `monas-hi-plazas.js:433` drop `LMSKIP.has(p.id) ||` from `explicitlyConsumedAtBoot`.
- **Node**: partial. Accounting needs the part loop with stub ctx; feasible if the part loop is factored out (INFERRED).

### B-G6 OSM barrier ways crossing a carriageway
- **Symptom**: Jl. Majapahit fence chord through the carriageway; busway fence posts on a car carriageway.
- **Fix**: `4eacf23` (`src/world/vegetation/barrier-kerb-plan.js`).
- **Root cause**: raw OSM barrier polylines are chords that cut road polygons; previously used unfitted (commit message; diff adds the fitter).
- **Invariant**: no static prop or barrier sample lies on a car carriageway.
- **Property**: real data property exists: for every OSM barrier, every fitted point has `inCar(x,z) == null`, and more than half come back untouched.
- **Coverage**: `tests/barrier-kerb.test.mjs:26` (property over real OSM barriers). Gap: same invariant is not enforced for other emitters (benches, lamps, parked motos, planters); `tests/majapahit-busway-island.test.mjs:78` covers only median trees there.
- **Mutation**: `barrier-kerb-plan.js:17` change to `if (true) return [pts];`.
- **Node**: yes.

### B-G7 Senayan City pool deck outside its podium
- **Symptom**: rooftop resort pool deck and "primitive green slabs" spilling out of podium `w48036723`.
- **Fix**: `49f16c1`.
- **Root cause**: UNKNOWN from the diff (rewrite of the block, 75+/7-).
- **Invariant**: roof furniture footprint is contained in its host roof polygon with margin.
- **Property**: for every roof placement call (`createRoofPlacer`, `safeRoofBox` users), each placed OBB is inside the host ring by >= 1.8 m and pairwise non-overlapping.
- **Coverage**: `tests/spatial-containment.test.mjs:116` (snapshot: concave L-notch). `tests/senayan-asia-afrika.test.mjs` mentions `w48036723` (not inspected in depth).
- **Mutation**: in `createRoofPlacer` accept candidates without the ring-containment check (exact line not located; INFERRED target `src/world/arch/tectonic-kernel.js`).
- **Node**: yes.

### B-G8 Geometry audit blind past triangle caps
- **Symptom**: duplicate coplanar faces beyond the first 4096/512 sampled triangles were never reported.
- **Fix**: `2c6dd85` (geo-audit to full compact Float32Array + spatial hash; also purged 34 `polygonOffsetFactor !== 0` hacks).
- **Root cause (message)**: sampling caps in `geo-audit.js`. Diff not inspected line by line.
- **Invariant**: an audit sees every triangle.
- **Property**: for random meshes of N in [1, 20000] non-overlapping triangles plus one injected duplicate at a random index, the audit reports exactly one `DUPLICATE_COPLANAR_FACE`.
- **Coverage**: `tests/world-geometry-integrity.test.mjs:27` (snapshot: duplicate fixed at #5001); `tests/face-dedup-equivalence.test.mjs:47,64,75` (property-ish: 26 seeded scenes, injective plane keys, bucket boundary).
- **Mutation**: reintroduce a sampling cap in the geo-audit triangle loop (`src/world/arch/geo-audit.js`, loop bound `Math.min(n, 4096)`).
- **Node**: yes.

### B-G9 Duplicate shells over one OSM id / halte
- **Symptom**: two builders producing overlapping shells (z-fight), including second shells over TransJakarta halte; "who-owns duplicate builders" failing test in `4eacf23` (kebon-sirih-hotels.js vs sabang.js).
- **Fix**: several (`78d2e79`, `4eacf23` and later lanes). No single diff.
- **Root cause**: two modules call `addDet(id)` or build over the same footprint without a registry.
- **Invariant**: one owner per footprint.
- **Property**: over all landmark modules, `addDet` id multiset has no duplicates; and over the ownership index, no two owners' footprints overlap more than epsilon area.
- **Coverage**: `tests/regional-residency-and-zfight.test.mjs:52` (lint over source), `tests/halte-single-owner.test.mjs:11`, `tests/ownership-index.test.mjs:42,70` (lint/model with source mutation).
- **Mutation**: add a second `addDet('w598383274', ...)` in any module.
- **Node**: yes.

---

## 2. Vegetation clearance

### B-V1 No-tree rects written in the wrong axis order
- **Symptom**: every 40 m Benhil plaza rect became a ~4.7 x 4.7 km box over Monas, Menteng and Sudirman; 2,718 Stage-1 trees rejected; tile LOD trees vanished on zoom-in while overview trees stayed (TREE_STATS 63,168 -> 65,886 after fix).
- **Fix**: `f2e2540`.
- **Root cause (diff)**: `SUDIRMAN_BENHIL_NO_TREE_RECTS` authored as `[x0, z0, x1, z1]`; every consumer reads `[x0, x1, z0, z1]` (`src/world/vegetation/trees-wind-bakes.js:2479`).
- **Invariant**: rect tuples have one canonical layout, finite, non-inverted, local span.
- **Property**: every rect that reaches `ctx.CUSTOM_NO_TREE_RECTS` (exported constants AND runtime pushes) satisfies `x0 < x1, z0 < z1`, spans <= 1600 m.
- **Coverage**: `tests/no-tree-rects.test.mjs:15` (property over exported `*_NO_TREE_RECTS` only). Gap: runtime pushes are unchecked, e.g. `grand-sahid.js:410`, `ground-grammar.js:839`, `tanah-abang-hub-waterfront.js:37`, `monas-merdeka-corridors.js:737`, `roxy-grogol.js:58`, `kolong-tol-gates.js:24`, `karet-hotels.js:567`.
- **Mutation**: swap elements 1 and 2 of the first tuple in `src/world/landmarks/sudirman-benhil-precinct-plan.js:102` (existing test catches); for the gap, swap order in a runtime push in `grand-sahid.js` (existing test misses).
- **Node**: yes. Runtime-push check: wrap `ctx.CUSTOM_NO_TREE_RECTS` in a validating Proxy inside module tests, or validate in one registration function.

### B-V2 Culled trees came back after a partial flush
- **Symptom**: on mobile, trees removed from water, no-tree rects and under JPO decks reappeared when West/South mounted.
- **Fix**: `061943a` (WeakSet `_culledTrees`, NOT on HEAD). HEAD fixed it independently in `187ca4d` with `treeWind.culled` (`trees-wind-bakes.js:2339, 2511, 2520`).
- **Root cause (diff)**: cull zeroed instance matrices but left tuples in source arrays; partial rebuilds rebuilt from arrays. Near/far meshes of a tile share one instance buffer but hold separate arrays, so the cull saw only one. Rebuilt far species also left stale `TGROUPS` entries holding disposed meshes.
- **Invariant**: cull is monotone; a culled tree never re-enters any rebuilt buffer.
- **Property**: for random sequences of `flushStage1Trees(isFinal)` calls interleaved with region mounts that touch random species/tiles, the set of non-zero instance matrices never contains a tuple that was culled earlier.
- **Coverage**: `tests/disaster-vegetation.test.mjs:60` uses `wind.culled` for another purpose; no resurrection test found.
- **Mutation**: `trees-wind-bakes.js:2339` change `if (treeWind.culled.has(arr[i]))` to `if (false)`.
- **Node**: partial. `flushStage1Trees` lives inside a large closure with THREE + ctx; needs a stubbed ctx harness (heavy but feasible, INFERRED).

### B-V3 CPU instance buffer released with an upload pending (frame-loop freeze)
- **Symptom**: WebKit iPhone profile froze ~60 s into a pan tour; ten `byteLength of null` faults tripped the tick circuit breaker.
- **Fix**: `2b4ef0b` (`releaseIfUploaded`, NOT on HEAD). HEAD mitigates with `ma._uploaded = false` on cull bumps (`trees-wind-bakes.js:2529`, from `7373157`) but still releases on the latched flag at `trees-wind-bakes.js:2546`.
- **Root cause (diff)**: `_uploaded` latched at first upload; an attribute bumped later while its tile was hidden still had an update pending; `isFinal` nulled `array`; three's `WebGLAttributes.update` read `array.byteLength`.
- **Invariant**: a CPU array is released only if the GPU holds the attribute's current `version`.
- **Property**: model three's update path (as in `2b4ef0b`'s `tests/cpu-drop.test.mjs`), then for random op sequences over {bump, upload-if-visible, hide, show, release} the model never reads a null array. Apply to every `array = null` site (14 found by grep: `geometry-cold-store.js:224,430`, `facade-modules.js:693,786`, `spatial-split.js:92`, `tile-stream-manager.js:50,57`, `place-streamer.js:36`, `scbd-site-kit.js:304`, `street-furniture.js:103`, `trees-wind-bakes.js:2546,4104,4105`).
- **Coverage**: `tests/unified-rendering-invariants.test.mjs:140` (snapshot regex on `ma._uploaded = false; ma.needsUpdate = true`). Any other bump path is unguarded.
- **Mutation**: delete `ma._uploaded = false;` at `trees-wind-bakes.js:2529`.
- **Node**: yes (model of WebGLAttributes, as the branch test did).

### B-V4 Tree crowns penetrating walls, rails, JPO decks, gate canopies
- **Symptom**: trees clipping buildings, rail viaducts, station roofs, JPO decks (Neo Soho Z-jog `w1103666910 + w1316970112`), mall gate canopies.
- **Fix**: `a4309b5`, `b6188d8`, `bd7710b` (plus AGENTS.md clearance constants).
- **Root cause**: per message, JPO index used segment endpoints, not every vertex (multi-segment and Z-shaped JPOs missed); clearance rules missing for rail/station; diffs are large and mixed, not line-verified.
- **Invariant**: ground trees satisfy `d >= 1.30` and `effectiveCrownRadius + 0.42 <= d` against buildings, plus 3D crown clearance against elevated structures.
- **Property**: for random `(sp in 0..15 or name, src, shr in (0, 3], hAge in [0, 1], signedDist in [-10, 60])`, `resolveTreeBuildingClearance` returns `drop` iff `d < 1.30` or no species/scale fits, and otherwise `effCrownR + WALL_CLEARANCE_M <= d + 1e-6`. For JPO: random polylines with 2..12 vertices, any point within `pad` of any segment is `isNearJpo == true`.
- **Coverage**: `tests/tree-clearance.test.mjs:20,33,62,76,95,117,133,153` (example-based snapshots plus real WATERP data); `tests/road-corridor-intel.test.mjs:149` (one Z-jog point).
- **Mutation**: `src/world/vegetation/tree-clearance.js:247` change `if (eff0 <= maxEffR + 1e-6)` to `if (eff0 <= maxEffR + 0.5)`.
- **Node**: yes, pure functions.

### B-V5 String species coerced to index 0 (angsana)
- **Symptom**: canonical species names (`'palem'`, `'ketapang_tier'`) became angsana.
- **Fix**: `resolveTreeSpeciesIndex` introduced across `b6188d8`..`061cade` (git log -S).
- **Root cause (INFERRED)**: `sp | 0` on a string is 0. HEAD still has `sp | 0` at `src/world/vegetation/tree-clearance.js:233` inside `resolveTreeBuildingClearance`, and `t[2] | 0` at `trees-wind-bakes.js:2486`; unknown strings fall back to 0 silently (`tree-clearance.js:69`).
- **Invariant**: species ids are resolved once; unknown names are an error, not angsana.
- **Property**: for every species name in `SPEC_NAMES`, `resolveTreeBuildingClearance({sp: name}).sp === SPEC_NAMES.indexOf(name)`.
- **Coverage**: `tests/tree-clearance.test.mjs:104` (snapshot on the resolver only, not on its callers).
- **Mutation**: none needed; the property above should fail on HEAD for any name other than index 0 (INFERRED, not executed).
- **Node**: yes.

### B-V6 tick() overwrote tree LOD visibility every frame
- **Symptom**: `updateTreeLOD()` result overwritten by per-frame visibility sweeps.
- **Fix**: `6ce2db1` (`applyWorldModeVisibility(inCel, force)`), per `docs/perf/phase2-m4.md:11`.
- **Root cause**: two writers of `.visible` per frame (doc statement; diff not inspected).
- **Invariant**: each `.visible` flag has a single writer per frame.
- **Property**: hard to state generically in Node; a lint "only module X assigns `.visible` on TGROUPS/REAL_BLDG/VMESH" is the feasible form.
- **Coverage**: none found.
- **Mutation**: add `for (const g of TGROUPS) g.visible = true` in `tickBody`.
- **Node**: lint only.

---

## 3. Roads / rail topology

### B-R1 Junction ribbons z-fight (id-hash stagger) [OPEN on HEAD]
- **Symptom**: crawling lane paint at junctions under TAA jitter. 14,965 of 34,917 shared-node pairs (43%) under 2.5 mm, many exactly equal.
- **Fix**: `261c819` (Welsh-Powell colouring in `road-level-solver.js`, NOT on HEAD). Commit notes the visual A/B was inconclusive; math only.
- **Root cause (diff)**: `((rSeed % 17) / 17) * 0.014` gives 0.82 mm steps and equal offsets for 1 in 17 pairs; ribbons are constant-Y and untrimmed at nodes. HEAD still has it at `src/world/roads.js:1296`.
- **Invariant**: any two ground ribbons sharing an OSM node differ in Y by >= 2.5 mm (ortho depth floor at 9 km).
- **Property**: over the real `public/data/jakpus.json.gz` road graph (and random planar graphs), for every shared vertex pair, `|y_i - y_j| >= 0.0025` except a bounded residual; solver output independent of input order.
- **Coverage**: none on HEAD (the branch had `tests/road-level-solver.test.mjs`).
- **Mutation**: property fails on HEAD as-is. After porting, mutate solver `if (g >= minGap)` to `if (g >= 0)`.
- **Node**: yes (branch test already proved it on real data).

### B-R2 Trains held mid-track; stops bound to wrong station
- **Symptom**: trains holding mid-viaduct (LRT-NB at Dukuh Atas+52..74 m); Juanda not elevated.
- **Fix**: `c597b78`.
- **Root cause (diff, partly INFERRED)**: stop metadata was matched by alternation regexes (`/Sudirman|BNI City/`, `/Gondangdia|Juanda/`), binding two services to the first matching station; `T.done` marked stops passed with zero tolerance (`< 0` changed to `< -4.0`, HEAD `src/sim/trains-peds-life.js:466`); no portal-occupancy check.
- **Invariant**: a train is stationary only at a platform-bound stop or behind an occupied block; each service stop binds to exactly one named station.
- **Property**: simulate random seeds for N minutes of `stepTrains`; every sample with speed 0 for > 2 s has a position within platform bounds of a bound stop or a leading train within block distance.
- **Coverage**: `scripts/audit-invariants.mjs` `[RAIL-JUANDA]`, `[RAIL-LRT-HOLD]` (snapshot string checks), `tests/rail-network-stations.test.mjs`, `tests/juanda-rail.test.mjs` (not inspected in depth).
- **Mutation**: `trains-peds-life.js:466` change `< -4.0` back to `< 0`.
- **Node**: partial; `trains-peds-life.js` uses `Math.random()` for dwell (`c597b78` diff), so the property needs a seeded RNG injection first.

### B-R3 Median trees on carriageways
- **Symptom**: Thamrin median planting reaching carriageways/busway.
- **Fix**: `082ddbe` (and Majapahit island plan in `78d2e79`).
- **Root cause**: UNKNOWN from diff (not inspected).
- **Invariant**: vegetation keeps `minGroundEdgeClearance >= 1.1 m` from drivable edges.
- **Property**: over every vegetation/prop emitter's output (not just one corridor), `idx.minGroundEdgeClearance(x, z, {driveOnly: true}) >= threshold(kind)`.
- **Coverage**: `tests/majapahit-busway-island.test.mjs:78` (property over that corridor's median trees); `tests/sabang.test.mjs` (changed in `082ddbe`, not inspected).
- **Mutation**: shift median tree offset in the Thamrin plan by +2 m.
- **Node**: yes.

### B-R4 Street-parking anchors never reach runtime WORLD_ANCHORS [OPEN, no fix]
- **Symptom**: `parkVehicle` anchors from landmark modules absent at runtime (SCBD 0, total 3815 all street parking); fleet strips missing (`HANDOFF.md:146`).
- **Fix**: none.
- **Root cause**: UNKNOWN; HANDOFF suspects a different ctx or downstream clearing.
- **Invariant**: every anchor a module registers is visible in the runtime registry until explicitly removed.
- **Property**: run a module's builder with a stub ctx, then the boot-cleanup functions (`ctx._bootCleanupsEarly`, etc.); count of `WORLD_ANCHORS` entries with module tag is unchanged.
- **Coverage**: none.
- **Mutation**: n/a (open bug: property should fail if the cause is a cleanup clearing).
- **Node**: probably (INFERRED).

---

## 4. Streaming / workers / boot

### B-S1 Cold store never packed meshes uploaded during a pending warm
- **Symptom**: iPhone tab killed on pan; cold-store GPU 159-194 MB vs 96 MB budget; 132 MB stuck CPU copies.
- **Fix**: `fb654a3`.
- **Root cause (diff)**: `if (e.gpu) continue;` skipped GPU-resident entries; the upload frame was their only chance to queue a pack, and packs are skipped while a warm is pending (always, while panning). Fix re-queues at `src/world/geometry-cold-store.js:435`.
- **Invariant**: every unpinned GPU-resident entry with CPU arrays and no blob is eventually packed; GPU bytes converge under budget once the camera rests.
- **Property (model)**: random camera paths and random warm/upload timing with a fake worker; after K quiet frames, `stats.gpuBytes <= budget` and no entry has `arrays && !blob && !pinned` for more than K frames.
- **Coverage**: `tests/cold-store-pack-retry.test.mjs:61` (model test of the exact sequence, mutation-checked per commit), `:45`.
- **Mutation**: delete `geometry-cold-store.js:435`.
- **Node**: yes (fake Worker, as existing test).

### B-S2 Late part indexing did not invalidate baked PlaceStreamer cells
- **Symptom**: merged parts from deferred West/South indexing never appeared in cells already baked (`HANDOFF.md:77`).
- **Fix**: on HEAD in the canonical-migration lane (commit not isolated; `src/world/buildings/place-streamer.js:667-700`).
- **Root cause (HANDOFF + code)**: `indexBuildings` appended to cell lists without bumping `cell.version`; baked results with stale lists were kept.
- **Invariant**: no resident cell's baked `version` is lower than `cell.version`.
- **Property**: random interleavings of `indexBuildings(batch)` and `update(cam)` with fake workers; at quiescence, for every active cell, its baked building set equals `cell.list`.
- **Coverage**: `tests/streaming-regional-stability.test.mjs:67,86` (model, fixed sequences); `tests/site-streaming.test.mjs:88` (stale drop).
- **Mutation**: `place-streamer.js:681` delete `this._invalidateCell(cell);`.
- **Node**: yes.

### B-S3 PlaceStreamer thrash at the residency cap
- **Symptom**: 24 cell builds + 24 evictions per 3 s with the camera still (iPhone tier).
- **Fix**: `12eb824` (contract `selectResident`, NOT on HEAD). HEAD uses a trade-up margin `incomingDistance + cellSize * 0.1` (`place-streamer.js:719-733`).
- **Root cause (diff)**: "build the nearest missing cell, evict anything to make room" loop whenever the view wants more than `maxCells`.
- **Invariant**: a stationary camera causes zero builds and zero evictions after warm-up; hysteresis is a single rule.
- **Property**: for random `maxCells` in 4..64, random camera positions with jitter of amplitude < 0.05 * cellSize, after warm-up `builds == evicts == 0` over 300 frames.
- **Coverage**: `tests/streaming-regional-stability.test.mjs:20,51` (model, fixed scenarios).
- **Mutation**: `place-streamer.js:722` set `const minDistance = incomingDistance;` (drop margin).
- **Node**: yes.

### B-S4 Streamed shadow casters missing from the shadow registry
- **Symptom**: stale sun shadows on mount/evict/hide; far city shadow never saw streamed casters.
- **Fix**: `05f4c8d` (NOT on HEAD). HEAD fixed via `shadowRegistry.publishCell` (`place-streamer.js:714,831,1059`, `street-furniture.js:152,164`).
- **Root cause (diff)**: PlaceStreamer and street streamer mounted `castShadow` meshes without registering them, so the static signature never changed.
- **Invariant**: registry set == set of attached `castShadow` meshes under streamed roots, after every mount/evict/hide.
- **Property**: random mount/evict/hide/replace sequences on a fake registry; after each step, registry contents equal a full scene scan.
- **Coverage**: `tests/shadow-pan-stability.test.mjs:136,163,187` (model; `:187` compares against a full sync).
- **Mutation**: delete `place-streamer.js:714` (`publishCell(..., false)` on release).
- **Node**: yes.

### B-S5 Re-streamed sterile rects duplicated after 64 other parcels [OPEN on HEAD]
- **Symptom**: `CUSTOM_STERILE_RECTS` grows and re-claims on every Tier-B revisit.
- **Fix**: `cc577bd` (spatial-hash positive lookup, NOT on HEAD).
- **Root cause (diff)**: dedupe scans only the last 64 entries: `src/world/arch/parcel-ledger.js:334`.
- **Invariant**: `registerParcelExclusion` is idempotent per (center within 2.8 m, half-extents within 1 m) regardless of history length.
- **Property**: random sequences of registrations with re-registrations of earlier sites after 0..500 unrelated ones; final length equals number of distinct sites; differently sized neighbours survive.
- **Coverage**: `tests/spatial-containment.test.mjs:105-112` (snapshot: adjacent duplicate only).
- **Mutation**: property fails on HEAD as-is (re-register site 1 after 65 others).
- **Node**: yes.

### B-S6 Cold-store full scene rescan per Stage-1 flush [OPEN on HEAD]
- **Symptom**: hydration walked the whole growing scene on each flush (perf).
- **Fix**: `cc577bd` (`adoptDelta`, NOT on HEAD; `grep adoptDelta src` = 0 hits).
- **Root cause (diff)**: `ctx.coldStore?.scan()` after every flush in `src/main.js`.
- **Invariant**: adoption cost proportional to the delta; result equal to a full scan.
- **Property**: for random scene trees and random flush deltas, `adoptDelta(delta)` + periodic `scan()` adopts the same set as `scan()` alone, idempotently.
- **Coverage**: HEAD `tests/cold-store-initialization.test.mjs` exists without the `adoptDelta` case.
- **Mutation**: n/a until ported.
- **Node**: yes.

### B-S7 Boot guard: crash-reload loop, then desktop false positives
- **Symptom**: (a) mobile tabs killed for memory reloaded into the same boot forever (`97fb737`); (b) desktop forced into `?mobile=lite` and a fake "kehabisan memori 2x" stop after normal reloads (`6ec7a4b`).
- **Fix**: `97fb737`, `6ec7a4b`.
- **Root cause (diff/message)**: (a) no guard; (b) pagehide listener removed at hydration while the boot stayed counted 60 s, so a reload in that window counted as a crash; the guard also ran on desktop.
- **Invariant**: action is `stop` only after two consecutive unreleased boots within the window on phone/tablet; desktop never redirects or stops; a pagehide always releases.
- **Property (model)**: random event sequences over {beginBoot, pagehide, hydrate(reset), kill(no event), advanceTime(dt)} with random UA from a corpus; reference state machine vs `beginBoot/releaseBoot/resetBootGuard` (`src/core/boot-guard.js:25-49`) agree on every action.
- **Coverage**: `tests/boot-guard.test.mjs:34,43,77,93` (fixed sequences, snapshot-level).
- **Mutation**: `boot-guard.js:28` change `if (crashes >= 2)` to `if (crashes >= 1)`.
- **Node**: yes (storage stub).

### B-S8 `delete` on per-feature OSM records (V8 dictionary mode)
- **Symptom**: 131 MB for records vs 53 MB after assigning undefined (heap snapshot), part of mobile OOM.
- **Fix**: `97fb737`.
- **Root cause (diff)**: `delete r._rings/_ring/_c` in `main.js`, `delete r._pts/_brPts` in `roads.js` on ~48k records.
- **Invariant**: no property deletes on per-feature objects.
- **Property**: lint already; behavioral form: after boot cleanup in Node, `%HasFastProperties(rec)` is true for sampled records (`node --allow-natives-syntax`).
- **Coverage**: `tests/no-record-delete.test.mjs:29` (lint with allowlist).
- **Mutation**: add `delete r._c` in `src/world/roads.js` record loop.
- **Node**: yes.

### B-S9 Missing factory method aborted a precinct at Stage-1
- **Symptom**: production threw "Function.prototype.apply was called on undefined" and aborted the rest of Sudirman Benhil.
- **Fix**: `deb5b64`.
- **Root cause (diff)**: `uProps.putStreetLamp` not returned by `createJakartaUrbanProps`; unit tests stub ctx without `stoneLM` so the branch never ran.
- **Invariant**: every method called on a factory result exists; every code branch gated on a ctx capability is exercised in some test.
- **Property**: lint already. Generalize to all factories returning method bags (`createJakartaUrbanProps`, `ctx.LK`, `ctx.LMK`, `createRoadCorridorIndex`).
- **Coverage**: `tests/urban-props-api.test.mjs:30` (lint over src).
- **Mutation**: remove `putScbdDoublePostLamp,` at `src/world/landmarks/jakarta-urban-props.js:1036`.
- **Node**: yes.

### B-S10 Boot progress moved backwards (52% -> 50%)
- **Symptom**: loader bar went backwards / could jump to 100% before GPU reveal.
- **Fix**: `254ac19` (background-loader), per test comment.
- **Root cause**: legacy `loaderSet(text, p)` calls wrote raw fractions (test comment; diff not inspected).
- **Invariant**: emitted progress is monotone non-decreasing, ends at exactly 1 only after GPU activation.
- **Property**: random interleavings of `beginStage/updateStage/completeStage/reportLegacyProgress(random frac incl. NaN, negative, >1)/hide/freeze/resume`; emitted `p` never decreases, stays in [0, 1].
- **Coverage**: `tests/background-loading-pipeline.test.mjs:196-215` (fixed sequence).
- **Mutation**: `src/core/background-loader.js:497` change `Math.max(st.frac, st.frac + 0.08)` to `Math.min(0.95, legacyFrac)`.
- **Node**: yes.

### B-S11 Loader reveal gate bricked by a transient first-tick exception
- **Symptom**: loader stuck while the main loop rendered behind it.
- **Fix**: `5b45e92` (index.html era, on `backup/pre-reset-5b45e92`, not an ancestor of HEAD); later `43bb113` "harden loader OK reveal gate".
- **Root cause (diff)**: a single `tick()` try at the gate; fix retries up to 30 frames.
- **Invariant**: one failed frame never stops the loop or the reveal.
- **Property**: inject a throwing tick for frames in a random set; the loop keeps scheduling and the reveal completes once a tick succeeds.
- **Coverage**: `scripts/audit-invariants.mjs` `[LOOP-SAFETY]` (string check for try/finally around `scheduleNext`).
- **Mutation**: remove the `finally { scheduleNext() }` in `tick` (`src/loop/frame-loop.js:359-387`).
- **Node**: partial (frame-loop needs DOM/three stubs).

---

## 5. Resources / disposal

### B-X1 InstancedMesh GL buffers leaked on dispose [partly OPEN on HEAD]
- **Symptom**: `instanceMatrix`/`instanceColor` GL buffers leaked on every tree rebuild, street shrub evict, PlaceStreamer brand-sign scope dispose.
- **Fix**: `aae7c07` (NOT on HEAD). HEAD fixed trees (`trees-wind-bakes.js:2716 im.dispose?.()`), street furniture (`street-furniture.js:165`) and brand signs (`place-streamer.js:573 trackCleanup(() => bMesh.dispose())`) separately; `ResourceRegistry.trackObject` (`src/core/resource-registry.js:97-105`) still tracks only geometry and materials.
- **Root cause (diff)**: three r180 frees instance buffers only on the mesh's own `dispose` event; `geometry.dispose()` does not.
- **Invariant**: disposing a scope frees every GL object any tracked object owns.
- **Property**: for random object trees containing Mesh/InstancedMesh/Points/BatchedMesh, `scope.trackObject(root); scope.dispose()` dispatches `dispose` on every InstancedMesh (spy on `dispatchEvent`).
- **Coverage**: `tests/resource-lifecycle.test.mjs:9,60` (no InstancedMesh case); `tests/paket1-core-invariants.test.mjs:85,95` (snapshot regex).
- **Mutation**: property fails on HEAD as-is.
- **Node**: yes (three runs in Node).

### B-X2 Render targets freed and reallocated every pan [OPEN on HEAD for volumetric]
- **Symptom**: Bokeh half-res RT freed after 60 fast frames, volumetric pass freed 5 RTs after 60 idle frames, both reallocated on next use.
- **Fix**: `00132ca` (`RT_IDLE_RELEASE_FRAMES = 1800`, NOT on HEAD). HEAD `src/post/pipeline.js:981` still `>= 60`; `_fastStreak` no longer present (Bokeh path UNKNOWN).
- **Invariant**: allocation count is bounded under oscillating use (pan/stop, dusk/rain toggles).
- **Property**: drive the pass's `render()` with a random on/off pattern with period < 30 s; RT allocations <= 1 + number of >30 s idle gaps.
- **Coverage**: none.
- **Mutation**: property fails on HEAD as-is (60-frame threshold).
- **Node**: partial (pass class needs a fake renderer; INFERRED feasible).

### B-X3 Recreated scope name leaked the previous scope
- **Symptom**: zombie resources on hot re-init.
- **Fix**: before HEAD (commit not isolated).
- **Invariant**: at most one live scope per name.
- **Property**: random sequences of `createScope(name)` with names from a small pool; total live tracked resources equals those of the latest scope per name.
- **Coverage**: `tests/resource-lifecycle.test.mjs:60` (single example).
- **Mutation**: in `resource-registry.js` `createScope`, skip disposing an existing scope with the same name.
- **Node**: yes.

### B-X4 freezeStaticMatrices re-enabled matrixAutoUpdate on static streamed meshes [OPEN on HEAD]
- **Symptom**: every streamed mesh recomposed its matrix every frame (perf).
- **Fix**: `aae7c07` (NOT on HEAD). HEAD `src/loop/frame-loop.js:190` still `o.matrixAutoUpdate = true;` unconditionally.
- **Invariant**: an owner's explicit `matrixAutoUpdate = false` on an inherited-dyn child is preserved.
- **Property**: random trees with random dyn flags and opt-outs; after `freezeStaticMatrices`, every node with an explicit opt-out and no own dyn flag still has `matrixAutoUpdate === false`, and world matrices equal a fully auto-updated reference.
- **Coverage**: none.
- **Mutation**: property fails on HEAD as-is.
- **Node**: partial (function is module-private in frame-loop.js; needs export).

---

## 6. Rendering / shaders

### B-RN1 Building reveal wave squashed aircraft
- **Symptom**: jets/helis/birds dropped from y=320 m to 4.8 m and rocketed back while contrails stayed up.
- **Fix**: `ef34579`.
- **Root cause (diff)**: `patch()` injected `RISE_V` into every patched material, including `jet`, `heli`, `heliR`, `bird2`. Fix: `_noRise` at `src/engine/renderer.js:1196`.
- **Invariant**: the reveal transform applies only to world-anchored build layers.
- **Property**: for every material key passed to `patch()`, the compiled vertex shader contains `RISE_V` iff the key belongs to the build-layer set (derive set from `_resolveBuildLayer`).
- **Coverage**: `scripts/audit-invariants.mjs:248` `[AIR-REVEAL]` (snapshot string check).
- **Mutation**: `renderer.js:1196` drop `|| key === 'heli'` (audit only checks `key === 'jet'` and `_noRise` substrings, so it would not catch this).
- **Node**: yes, if `patch()` can run on a stub material and its `onBeforeCompile` is invoked with a fake shader.

### B-RN2 Fog density sawtooth (in-place uniform compounding)
- **Symptom**: fog density strobed while zoomed in with time paused.
- **Fix**: `00132ca` (branch) and independently `7373157` on HEAD (`_baseX/_baseY`, `src/loop/frame-loop.js:476-479`).
- **Root cause (diff)**: `U.uFogFar.value.x *= fogK` each frame, reset only on sky-dirty frames, compounding to 0.8^5.
- **Invariant**: per-frame uniform writes are idempotent functions of (base, frame inputs), never of the previous frame's value.
- **Property**: for random zoom and skyDirty sequences, calling the frame uniform update twice with identical inputs yields identical uniforms (idempotence); generalize as a lint banning `U.\w+.value.\w+ \*=` in `tickBody` (the branch's `[UNIFORM-COMPOUND]` rule, not on HEAD).
- **Coverage**: `tests/paket1-core-invariants.test.mjs:33` (snapshot regex for uFogFar only).
- **Mutation**: replace `frame-loop.js:477` with `U.uFogFar.value.x *= fogK;` (caught); add `U.uSkyK.value.x *= k` for any other uniform (not caught).
- **Node**: lint yes; behavioral needs frame-loop factoring.

### B-RN3 Reversed-edge smoothstep (GLSL undefined behaviour)
- **Symptom**: platform-dependent shading artefacts (`036a8e8` "ordered smoothstep edges").
- **Fix**: `036a8e8`.
- **Root cause (message)**: `smoothstep(a, b, x)` with `a >= b`, UB in GLSL ES.
- **Invariant**: every smoothstep has `edge0 < edge1`.
- **Property**: lint over numeric literals exists. Gap: non-literal edges (`smoothstep(uA, uB, x)`, `mix(...)` expressions).
- **Coverage**: `tests/unified-rendering-invariants.test.mjs:176-199` (lint, numeric literals only).
- **Mutation**: write `smoothstep(0.6, 0.2, x)` anywhere in `src/` (caught); `smoothstep(uHi, uLo, x)` (not caught).
- **Node**: yes (lint).

### B-RN4 TAA clamp() with min > max
- **Symptom**: undefined TAA blend during orbit/LOD/projection transitions.
- **Fix**: `2c6dd85`.
- **Root cause (diff)**: `clamp(uA + d, uA, aMax)` with `uA` raised to 0.45..0.55 and `aMax = mix(0.24, 0.18, uZoomVel)`. Fix at `src/post/pipeline.js:2820-2822`.
- **Invariant**: `clamp(x, lo, hi)` requires `lo <= hi` for all reachable uniform values.
- **Property**: for each shader clamp/smoothstep whose bounds depend on uniforms, sample the uniform domain the JS writer can produce (e.g. `uA in [0.04, 0.85]`, `uZoomVel in [0, 1]`) and assert `lo <= hi` by evaluating the bound expressions in JS. Needs a tiny GLSL-expression evaluator or hand-mirrored bound functions.
- **Coverage**: `tests/unified-rendering-invariants.test.mjs:98` (snapshot regex `float aHi = max\(aLo,`).
- **Mutation**: `pipeline.js:2821` change to `float aHi = mix(0.28, 0.20, uZoomVel);`.
- **Node**: yes for mirrored bounds; full GLSL evaluation is heavier.

### B-RN5 Cirrostratus shader referenced an undeclared uniform (never compiled)
- **Symptom**: veil layer silently absent.
- **Fix**: `5b45e92` (on backup branch only; index.html era).
- **Root cause (diff)**: `uRainOn` used, not declared.
- **Invariant**: every `u[A-Z]\w*` identifier used in a shader string is declared in that shader (or in an injected chunk).
- **Property**: static scan of every ShaderMaterial / onBeforeCompile string literal in `src/`: used uniform identifiers subset of declared ones. Better: compile all shaders with a GLSL validator (glslang via npm) in Node.
- **Coverage**: none.
- **Mutation**: delete `uRainOn` from `src/atmosphere/aviation.js:170` uniform list.
- **Node**: yes (static scan; validator optional).

### B-RN6 Volumetric fan beams and smog leaking into the void
- **Symptom**: "ghost buildings" in the void past the slab edge.
- **Fix**: `5b45e92`, `681ecad`.
- **Root cause (diff/message)**: screen-space beams not masked by a world-space slab mask.
- **Invariant**: post effects contribute zero outside the slab mask.
- **Property**: not meaningfully testable in Node without a GPU; only a pixel probe in headless Chrome.
- **Coverage**: none in Node.
- **Node**: no.

### B-RN7 Volumetric pass flapping at the 0.02 threshold [OPEN on HEAD]
- **Symptom**: dusk/rain values near threshold toggled the pass on and off.
- **Fix**: `00132ca` (latch, NOT on HEAD). HEAD `src/loop/frame-loop.js:497` uses a bare `> 0.045` compare.
- **Invariant**: on/off decisions on continuous signals use hysteresis.
- **Property**: for random signal sequences with noise of amplitude < hysteresis around the threshold, toggles <= 1.
- **Coverage**: none.
- **Mutation**: property fails on HEAD as-is.
- **Node**: yes once extracted to a pure `latch(prev, v, lo, hi)`.

### B-RN8 AQ governor raised cloud steps on low tiers
- **Symptom**: low-quality tiers marched more cloud steps than base.
- **Fix**: `b493760` (doc `docs/perf/phase3-m4.md:11`).
- **Root cause (doc)**: `Math.max(48/56, ...)` floors above the base for low tiers.
- **Invariant**: degradation never raises cost above base: `CFG.cloudSteps <= AQ.base.cloudSteps` at every level.
- **Property**: for every tier base in `capabilities.js:340` and every AQ level 0..3, the governed value is <= base and monotone non-increasing in level.
- **Coverage**: none (code at `src/loop/shadows-wind-aq.js:1040-1046` has `Math.min(AQ.base.cloudSteps, ...)`).
- **Mutation**: `shadows-wind-aq.js:1040` drop the outer `Math.min(AQ.base.cloudSteps, ...)`.
- **Node**: yes once the governor step is a pure function (it is inline now).

### B-RN9 Stage-1 LOD cull cache not invalidated by new meshes
- **Symptom**: "Stage-1 modKey culling leak" (`86ab076`).
- **Fix**: `86ab076` (resets `window.__modKey = ''` after flushes); HEAD cache key includes `MODS.length` and `LMK_DETAIL.length` (`src/loop/frame-loop.js:615-617`).
- **Root cause (INFERRED)**: `__modKey === ''` doubles as the LOD-cache invalidation signal; flushes that added meshes did not reset it, so newly mounted meshes skipped the distance cull.
- **Invariant**: LOD visibility equals a pure function of (camera cell, ppm, projection, viewport, MODS set); a cache must not change the result.
- **Property**: for random camera paths and random MODS/LMK_DETAIL insertions, cached LOD pass result equals uncached pass result each frame.
- **Coverage**: none.
- **Mutation**: `frame-loop.js:617` remove `MODS.length !== lodCache.mods ||`. Note: keying on length misses equal-length replacement (INFERRED latent risk).
- **Node**: partial (needs extraction of the LOD pass).

### B-RN10 Hot-loop audit checked a 30-line wrapper [OPEN on HEAD]
- **Symptom**: allocation audit was vacuous: it targeted `function tick(` (30 lines at `frame-loop.js:359-387`), while the work is in `tickBody` (`frame-loop.js:388`).
- **Fix**: `aae7c07` (NOT on HEAD). HEAD `scripts/audit-invariants.mjs:47` and `scripts/lib/engine-invariants.mjs:66` still target `function tick(`.
- **Invariant**: every audit has a non-trivial target (anti-vacuity).
- **Property**: for each audit rule, the extracted body length >= a floor and a planted violation inside the real hot path is reported (mutation self-test, as `tests/audit-self.test.mjs` does for other rules).
- **Coverage**: `tests/audit-self.test.mjs` exists but not for this target.
- **Mutation**: add `const v = new THREE.Vector3();` inside `tickBody`; HEAD audit should miss it (INFERRED, not executed).
- **Node**: yes.

### B-RN11 Passive pointer hover caused a cloud GPU spike
- **Symptom**: 6x cloud GPU cost from hover spotlight (`3980251`).
- **Fix**: `3980251` (carve only on press/click).
- **Invariant**: idle input costs nothing.
- **Property**: pointer-move-only sequences leave `CL_PTR.w == 0`.
- **Coverage**: none.
- **Node**: partial (inline in frame-loop).

---

## 7. Simulation / traffic / peds / audio

### B-SM1 Air sim skipped on frame 1
- **Symptom**: part of the aircraft jump glitch.
- **Fix**: `ef34579` (`_sim.airInit`, HEAD `src/loop/frame-loop.js:735-736`).
- **Root cause (diff)**: `_sim.airAcc >= 0.048` gate skipped `stepAirAndWater()` on the first frame.
- **Invariant**: every actor is placed before its first render.
- **Property**: for any first-frame `dt` in [0, 0.1], actor positions after frame 1 are finite and at their spawn altitude.
- **Coverage**: none behavioral.
- **Mutation**: `frame-loop.js:735` drop `!_sim.airInit ||`.
- **Node**: partial.

### B-SM2 Doppler pitch swept like a siren on camera pan
- **Symptom**: jet pitch swept 1.48x to 0.75x when panning or zooming.
- **Fix**: `9db24fd`.
- **Root cause (message; old code removed from `spatial-entities.js`)**: pitch from source velocity projected on the camera ray, exaggerated 1.28..1.65.
- **Invariant**: pitch depends on source-ear radial velocity only, slew-limited to 0.08 ln/s.
- **Property**: exists: `tests/aircraft-pitch.test.mjs` textbook flyby and camera sweep. Generalize to random source trajectories and random ear paths: `|d ln ratio / dt| <= DOPPLER_SLEW` when not fresh; stationary source gives ratio 1.
- **Coverage**: `tests/aircraft-pitch.test.mjs:14,25` (property-ish over two scenarios).
- **Mutation**: `src/audio/source-rules.js:188` remove the `clamp(..., -step, step)`.
- **Node**: yes.

### B-SM3 Traffic overlap / ghost overlaps
- **Symptom**: overlapping vehicles and pedestrians (`06bd4ed` "anti-overlap traffic").
- **Fix**: `06bd4ed`, `036a8e8`.
- **Root cause**: UNKNOWN from diff (not inspected; large commits).
- **Invariant**: no two vehicles on the same edge/lane overlap; no NaN positions.
- **Property**: random seeds and demand, step N seconds; pairwise footprint overlap on shared lanes is 0, all positions finite.
- **Coverage**: `tests/unified-agent-sim.test.mjs:72,188`, `tests/unified-mobility-sim.test.mjs:246` (scenario tests).
- **Mutation**: disable the leader-gap check in the car-following step (exact line not located).
- **Node**: yes.

---

## 8. Disasters

### B-D1 WebGL context loss in SCBD with zero launches
- **Symptom**: SCBD context loss reproduced without any disaster launch (`HANDOFF.md:13`).
- **Fix**: shared-tree commit `187ca4d` (no isolated diff).
- **Root cause (HANDOFF)**: regional builds gated on GPU residency only, not pending geometry compression. Not diff-verified.
- **Invariant**: a regional build starts only when pending compression bytes plus resident bytes fit the budget.
- **Property**: model the gate with random compression completion times; never admits a build that exceeds budget.
- **Coverage**: none found.
- **Node**: model yes; real context loss no.

### B-D2 Street-furniture fall state lost on remount
- **Symptom**: fallen furniture reverted after the street streamer remounted a cell (`HANDOFF.md:13`: "Keep street fall attributes with the streamer's VAO and rebind from ledger on mount").
- **Fix**: shared-tree commit (not isolated).
- **Invariant**: ledger state survives evict/remount.
- **Property**: random damage then random evict/mount sequences; per-instance fall state equals the ledger.
- **Coverage**: `tests/disaster-props.test.mjs` (not inspected in depth).
- **Node**: yes (INFERRED).

### B-D3 Replay depended on FT order
- **Symptom**: different outcome for the same seed with a different building index order.
- **Fix**: not isolated.
- **Property**: `tests/disaster-structure.test.mjs:159` "fixed seed replay ignores FT order; reset cancels pending falls" (property-ish). Generalize: random permutations of FT and of event arrival order within one tick give identical ledgers.
- **Mutation**: iterate FT in index order without sorting by stable id in the damage dispatch.
- **Node**: yes.

---

## 9. Time / celestial

No commit in `git log --all` isolates a time/celestial bug with a diff that shows a root cause. Related entries: B-RN2 (fog per frame), B-RN7 (dusk threshold flap), B-SM2 (clock-based slew). `tests/paket1-core-invariants.test.mjs:42` asserts diurnal shadow tint weights normalized over 24 h (property over hours); `tests/solar-heat.test.mjs:27` "bounded and monotonic in rain over a dense sweep" (property). `036a8e8` mentions "C1 low-elevation sun floor" (continuity fix, root cause UNKNOWN). Candidate property: every diurnal curve used by sky/lighting is C0 across 24:00 -> 00:00 and across `dayMode` switches.

---

## 10. Picking

### B-P1 Pick crash on CPU-dropped attribute arrays
- **Symptom**: `Cannot read properties of null (reading '35865')` on building pick.
- **Fix**: `ef34579`.
- **Root cause (doc + diff)**: three r180 `checkGeometryIntersection` checks `if (normal)` then indexes `normal.array[a*3]`; `GB.build()` and `attachCpuDropOnUpload()` nulled arrays after upload. Fix masks dropped attrs around `ray.intersectObject` (`src/ui/camera-picking-hud.js:403-413`) and precomputes bounds before drop in `tile-stream-manager.js`.
- **Invariant**: any consumer of CPU attribute arrays tolerates dropped arrays, or the array is kept for pickable meshes.
- **Property**: for random geometries with random subsets of {position, normal, uv, uv1, aMeta, index} dropped, the pick function returns a hit or null and never throws; attributes restored after the call.
- **Coverage**: none behavioral.
- **Mutation**: delete `if (dropN) attrs.normal = undefined;` at `camera-picking-hud.js:406`.
- **Node**: yes (three Raycaster runs in Node; module may need DOM stubs).

---

## 11. Compiler / cohorts / data

### B-C1 Site cohorts bound to gzip bytes (Vercel "stale" builds)
- **Symptom**: Vercel builds failed with "stale src/world/buildings/site-cohorts.json".
- **Fix**: `9aed93b` / `f7f4c0c`.
- **Root cause (diff)**: digests hashed raw `.gz` bytes; Node changed zlib output between 26.12 and 26.15. Fix hashes the gunzipped payload (`scripts/compile-parcels.mjs:91`, `scripts/compile-site-cohorts.mjs:96-97`).
- **Invariant**: artifact identity is a function of decompressed content.
- **Property**: for random payloads and every gzip level 1..9 and strategy, `digestData(gzip_a(x)) === digestData(gzip_b(x))`; plus an end-to-end `compile:sites --check` passes after recompressing all artifacts at a different level.
- **Coverage**: none (`tests/site-cohorts.test.mjs` gunzips but does not test digest stability).
- **Mutation**: `compile-parcels.mjs:91` replace `zlib.gunzipSync(fs.readFileSync(file))` with `fs.readFileSync(file)`.
- **Node**: yes.

### B-C2 Hardcoded OSM ids that no longer exist
- **Symptom**: suite failure "sibling balitung-return.js:234 dead id w124075" (`HANDOFF.md:10`); `187ca4d` "Balitung drives carry full host ids".
- **Fix**: `187ca4d` (INFERRED from message).
- **Root cause (INFERRED)**: truncated id literals.
- **Invariant**: every OSM id literal in `src/world/**` resolves in the shipped dataset (legacy and canonical), unless listed as synthetic.
- **Property**: scan `/\b[wnr]\d{4,}\b/` literals; each is in `jakpus.json.gz` / canonical core or in an allowlist. `node scripts/who-owns.mjs --gaps` and `tests/ownership-index.test.mjs` cover ownership, not existence (not verified).
- **Coverage**: partial per-module tests only.
- **Mutation**: change one id literal in `src/world/landmarks/balitung-ground.js:34` to a non-existent id.
- **Node**: yes.

### B-C3 Same store geocoded twice; chain points across carriageways
- **Symptom**: duplicate minimarkets from OSM vs Overture vs place name within 40 m; chain points off footprint (`187ca4d`, `HANDOFF.md:10`).
- **Fix**: `187ca4d`.
- **Root cause**: UNKNOWN from diff (not inspected); message describes missing dedupe and snapping.
- **Invariant**: at most one storefront per (brand, 40 m); snapped points never cross a carriageway or land on a < 1.5 m tie.
- **Property**: over compiled retail output, pairwise same-brand distance >= 40 m unless distinct evidence ids; every snap segment does not intersect a carriageway polygon.
- **Coverage**: `tests/minimarket-coverage.test.mjs` (4 tests, "mutation-checked" per HANDOFF; not inspected).
- **Node**: yes.

---

## Ranked top 15 properties to implement first

Ranking: recurrence (how many separate fix commits touched the class), whether the bug is still open on HEAD, and Node feasibility.

1. **Tree placement clearance, all emitters** (B-V4, B-V1, B-V2, B-R3, B-G6): random inputs to `resolveTreeBuildingClearance` give `drop` or `effCrownR + 0.42 <= d`, `d >= 1.30`; plus every rect reaching `CUSTOM_NO_TREE_RECTS` at runtime is canonical. At least 7 fix commits in this class.
2. **CPU-array release safety, model of WebGLAttributes** (B-V3, B-P1, B-S1): random bump/upload/hide/release/pick sequences over every `array = null` site never read null. Branch-only fix; HEAD has a regex snapshot.
3. **Junction ribbon level separation** (B-R1): every shared-node pair >= 2.5 mm on the real graph. OPEN on HEAD; branch test can be ported.
4. **Sterile-rect idempotence** (B-S5): re-registration after any history length is a no-op. OPEN on HEAD.
5. **ResourceRegistry frees InstancedMesh buffers** (B-X1, B-X3): random object trees; every InstancedMesh gets `dispose`. OPEN on HEAD.
6. **Cold store convergence (model)** (B-S1, B-S6): after rest, GPU bytes <= budget, no unpacked unpinned resident entry.
7. **Tree cull monotonicity across partial flushes** (B-V2): culled tuples never return. Fixed twice by different agents; no test.
8. **Boot guard state machine vs reference** (B-S7): two separate bugs in this 50-line module already.
9. **safeRoofBox and helper-result finiteness** (B-G1, B-G2, B-G3): random polygons give finite contained boxes; geometry helpers give bounded vertices for mirrored inputs; finite-vertex guard in the LMK batcher.
10. **PlaceStreamer residency (model)** (B-S2, B-S3, B-S4): random `indexBuildings`/camera jitter/mount/evict sequences; baked == indexed, zero churn at rest, registry == scene scan.
11. **Shader uniform and edge hygiene** (B-RN3, B-RN4, B-RN5): declared-uniform scan, non-literal clamp/smoothstep bounds over reachable uniform domains.
12. **Monotone/idempotent per-frame state** (B-RN2, B-S10, B-RN8): uniform writes idempotent per inputs; loader progress monotone under random calls; AQ never exceeds base.
13. **Owned-part single emission under mount permutations** (B-G5, B-G9): emitted + consumed + pending == total and disjoint for every region order.
14. **Hysteresis on threshold decisions** (B-RN7, B-X2, B-S3): bounded toggles/allocations under noisy signals. Two of three are OPEN on HEAD.
15. **Compiled artifact digest stability** (B-C1, B-C2): digest independent of gzip level/strategy; every OSM id literal resolves.

## Counts

- Entries: 55 (geometry 9, vegetation 6, roads/rail 4, streaming/boot 11, resources 4, rendering 11, sim/audio 3, disasters 3, picking 1, compiler 3; time/celestial has no isolated entry).
- Entries tied to an identifiable fix commit SHA: 47. Without an isolated diff: B-G9, B-S2, B-X3, B-D1, B-D2, B-D3, B-R4, B-C2 (SHA inferred from message only).
- Open on HEAD by grep: 9 (B-R1, B-R4, B-S5, B-S6, B-X1 partial, B-X2, B-X4, B-RN7, B-RN10).
- Existing coverage, approximate by the classification above: real property or model test about 12; snapshot/lint only about 20; none about 23.
- Status: written from diffs and greps; no test was run, no mutation was executed.

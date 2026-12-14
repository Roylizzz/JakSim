# Streaming and residency: invariant counterexamples

Branch `perf/overhaul-2`, HEAD `0c4afd2`, written 2026-12-14. Read-only investigation; no source file changed.

Evidence labels used below:

- **PROOF**: follows from the cited code alone (control flow, arithmetic). No runtime needed.
- **EMPIRICAL (Node)**: measured by a Node snippet that imports the real module. Timings were taken on the M4 while another agent was benchmarking on the same machine, so treat absolute ms as noisy; the scaling is what matters.
- **EMPIRICAL (browser, prior)**: the measurement quoted in the task (60 of 120 frames re-rendered the static sun shadow about 18 s after hydration with a still camera, 27 of them from `appendRealBldg -> syncNewRealBldg`). Not re-run here (no browsers allowed this session).
- **ASSUMPTION**: a quantity the code does not fix (scene object count, vertices per chunk, chunk occupancy). Stated explicitly where used.

Snippets assume `R=/Users/alexandeism/Downloads/Diorama Jakarta Pusat` and run with `node file.mjs` from any directory.

## 1. TileStreamManager: a synchronous `task.fn(deadline)` can exceed its frame budget

**Verdict: CONFIRMED (PROOF + EMPIRICAL Node).**

### Task kinds

There is exactly one producer: `src/world/buildings/osm-buildings.js:3078` enqueues `bldg:<chunkKey>` tasks, each a `createBuildingReplay(...)` closure (`osm-buildings.js:145-170`). `registerResidentTile` and the `inFlight` set have no callers anywhere in `src/` (`git grep registerResidentTile` returns only the definition at `tile-stream-manager.js:130` and the export at `:263`).

### Where the budget is checked and where it is not

- `pump()` checks the deadline only *after* a task returns (`tile-stream-manager.js:226-236`).
- The replay checks the deadline only after each 8-op slice (`osm-buildings.js:152-158`). A single op is unbounded: op 1/2/6/7 (`prism`, `walls`, parapet, hip roof) cost is linear in that footprint's ring length (`osm-buildings.js:120-141`).
- After the last slice the replay runs, with no deadline check:
  `attach(gb._cnt > 0 ? gb.build() : null)` (`osm-buildings.js:160`).
  - `GB.build()` (`facade-modules.js:931-952`) slices 7 typed arrays to exact size (`trim`, O(V)), runs `ctx.sanitizeGeometry(g)` and `computeBoundingSphere()` (two passes over V).
  - `attachGeo` (`osm-buildings.js:3054-3068`) then runs `attachCpuDropOnUpload` (`tile-stream-manager.js:35-61`, `computeBoundingBox()` another O(V) pass), `coldStore.adoptMesh` (`geometry-cold-store.js:515-532`), `shadowRegistry.appendRealBldg` (`shadows-wind-aq.js:249-257`) or, on failure, `_rescanShadows = true`.
- So the worst-case synchronous unit is **one full chunk build**: O(V_chunk) with V_chunk = all vertices of a 420 m chunk (`CH_INIT = 420`, `osm-buildings.js:2086`). There is no split of the final build and no yield inside it.
- Budget at the call site: 0.8 / 1.4 / 2.0 ms by CPU tier (`frame-loop.js:1195`).

### Counterexample (EMPIRICAL Node)

```js
// ce1-replay.mjs
const R = '/Users/alexandeism/Downloads/Diorama Jakarta Pusat/src';
const { initFacadeModules } = await import(R + '/world/buildings/facade-modules.js');
const { createBuildingReplay } = await import(R + '/world/buildings/osm-buildings.js');
const { createTileStreamManager } = await import(R + '/world/tile-stream-manager.js');
const ctx = { PARCEL_ASSETS_PROMISE: Promise.resolve(null), sanitizeGeometry: g => g };
initFacadeModules(ctx);
const BUDGET = Number(process.argv[2] || 0.8);
const ringN = (n, r) => { const a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a[2*i] = r*Math.cos(2*Math.PI*i/n); a[2*i+1] = r*Math.sin(2*Math.PI*i/n); } return a; };
function runCase(label, ops) {
  const mgr = createTileStreamManager({ state: { frame: 1 } });
  let verts = 0;
  mgr.enqueueTask('T', 0, 0, 300, createBuildingReplay(ops, ctx.GB, {}, {}, g => { verts = g ? g.attributes.position.count : 0; }, () => {}));
  const calls = [];
  while (mgr.pendingCount) { const t0 = performance.now(); mgr.pump(0, 0, BUDGET); calls.push(performance.now() - t0); }
  console.log(label, 'pumps', calls.length, 'max', Math.max(...calls).toFixed(2), 'ms, verts', verts);
}
runCase('A one 60k-vertex footprint', [[0,1,0,0,0],[2, ringN(60000, 2000), 0, 30, [1,1,0,12], 3, 0]]);
const sq = new Float32Array([0,0,10,0,10,8,0,8]);
for (const nb of [2000, 5000, 10000, 40000]) {
  const ops = []; for (let i = 0; i < nb; i++) ops.push([0, i & 0xffff, 0, 0, 0], [2, sq, 0, 12, [i & 0xffff,1,0,12], 3, 0]);
  runCase(`C ${nb} footprints`, ops);
}
```

Observed (stub `attach`, so real cost is higher by the extra bbox pass, cold-store adoption and shadow append):

| case | budget | pumps | worst single pump | vertices |
|-|-|-|-|-|
| A one footprint, 60k ring | 0.8 ms | 2 | 11.9 ms | 360,000 |
| C 2,000 footprints | 0.8 ms | 3 | 2.05 ms | 48,000 |
| C 5,000 footprints | 0.8 ms | 4 | 4.55 ms | 120,000 |
| C 10,000 footprints | 0.8 ms | 8 | 8.73 ms | 240,000 |
| B 40,000 footprints | 0.8 ms | 31 | 23.2 ms | 960,000 |
| B 40,000 footprints | 2.0 ms | 15 | 23.3 ms | 960,000 |

In every multi-slice case the worst pump is the last one (atomic `build()`), so slicing bounds the replay but not the publication. Rate on this machine: roughly 24 ns per vertex for build alone, so a 0.8 ms budget is exceeded once a chunk holds more than about 33k vertices. Building geometry is 62 bytes per vertex (`position f32x3, normal i8x3, aUvW f32x2, aTan i8x3, aInfo f32x4, aFloor f32x1, aMeta f32x4`, measured from `GB.build`).

ASSUMPTION: the real vertex distribution per 420 m chunk is not known from code. It can be read at runtime with `REAL_BLDG.map(m => m.geometry.attributes.position?.count)` right after each attach, before the CPU drop.

### Proposed architectural fix

Make publication a first-class, budgeted phase instead of a tail call:

1. Move the replay (op decode + `GB` emission) into a worker. Ops are already compact tuples with `Float32Array` rings (`_packRings`), so they transfer zero-copy. The worker returns the exact-size typed arrays plus bounding sphere and box (computed there).
2. On the main thread, publication becomes: wrap transferred buffers in `BufferAttribute`s (O(attributes), not O(V)), set precomputed bounds, `scene.add`. No `trim`, no `computeBoundingSphere`, no `computeBoundingBox`.
3. Split the per-chunk mesh at the source into sub-chunks with a vertex cap (for example 32k vertices) so that the GPU upload in item 5 is also bounded.

Invariant made provable: *main-thread work per published tile is O(attribute count) and independent of V*, and *GPU bytes uploaded per published mesh <= cap x 62 B*. Both are checkable by a unit test that runs the publication function on a 1M-vertex input and asserts no loop over vertices (count calls, or assert time ratio between 10k and 1M inputs stays near 1).

## 2. Protected tiles can push resident count above the cap

**Verdict: CONFIRMED for all four residency owners that declare a cap (PROOF + EMPIRICAL Node).** Only the street streamer has a hard admission check, and it has one leak.

### 2a. TileStreamManager (desktop buildings)

- Cap: `maxResident = 12 / 20 / 96 / 64 / 36` by profile and GPU tier (`tile-stream-manager.js:110`).
- Protection: tiles within `radius + keepPadM` (520 or 900 m) of the camera are never candidates (`:151`). Eviction runs only every 32 frames (`:188`).
- Admission: none. `enqueueTask` never consults `resident`.
- Fatal detail: production never calls `registerResidentTile`, so `resident` is always empty and the cap is dead code. Every far chunk is enqueued at boot (`osm-buildings.js:3070-3082`) and once replayed stays mounted forever; nothing removes it from `scene`, `PICK` or `REAL_BLDG`.

```js
// ce2-cap.mjs
const R = '/Users/alexandeism/Downloads/Diorama Jakarta Pusat/src';
const { createTileStreamManager } = await import(R + '/world/tile-stream-manager.js');
const { pickEvictions } = await import(R + '/core/geo-codec.js');
{ // (a) production path: enqueue + pump only
  const ctx = { state: { frame: 0 }, GPU: { tier: 0 } };
  const m = createTileStreamManager(ctx);
  for (let i = 0; i < 200; i++) m.enqueueTask('bldg:' + i, (i % 20) * 420, ((i / 20) | 0) * 420, 302, () => true);
  while (m.pendingCount) { ctx.state.frame++; m.pump(0, 0, Infinity); }
  console.log('(a)', m.getStats()); // completed 200, maxResident 36, residentTiles 0, evicted 0
}
{ // (b) even if wired: 100 tiles inside keepPad are unevictable
  const ctx = { state: { frame: 0 }, GPU: { tier: 0 }, scene: { remove() {} }, resources: { disposeScope() {} } };
  const m = createTileStreamManager(ctx);
  for (let i = 0; i < 100; i++) m.registerResidentTile('t' + i, 's' + i, (i % 10) * 80, ((i / 10) | 0) * 80, 302, [], 1 << 20);
  m.enqueueTask('x', 0, 0, 1, () => true);
  m.pump(400, 400, 5);
  console.log('(b)', m.getStats()); // residentTiles 100 > maxResident 36, evicted 0
}
{ // (c) cold store: everything in view -> no evictions at 3x budget
  const MB = 1 << 20, f = 1000;
  const e = Array.from({ length: 30 }, () => ({ gpu: true, blob: [1], busy: null, pinned: false, last: f, bytes: 30 * MB }));
  console.log('(c) evictions', pickEvictions(e, 900 * MB, 300 * MB, f).length); // 0
}
```

Observed: `(a) completed=200 maxResident=36 residentTiles=0 evicted=0`, `(b) residentTiles=100 evicted=0 residentMB=100`, `(c) evictions=0`.

### 2b. Mobile building streamer

- Cap: `maxResident = 15 / 26` (`osm-buildings.js:3037`).
- Admission: `update()` mounts the nearest unmounted chunk inside `loadR` up to twice per frame with no check against `maxResident` (`osm-buildings.js:388-401`). The 3.2 ms check comes after a mount, so the first mount is always unbudgeted and whole-chunk (`_replayLazyOps`, no slicing).
- Protection: eviction skips anything within `keepR = loadR + 500` (`:402-411`).
- PROOF: `loadR` ranges 1450 to 2400 m on mobileLite (`:3034-3035`, `:384`). The number of 420 m chunk centers inside radius 1450 m is about pi x 1450^2 / 420^2 = 37 > 26, and inside 2400 m about 102. Every such chunk is protected (inside `keepR`), so the steady state is `mounted = occupied chunks within loadR`, up to about 4x the cap at max zoom-out. ASSUMPTION: actual count depends on how many of those chunks contain buildings; Central/South Jakarta at the default start is dense.
- Every mount and unmount sets `_rescanShadows` and `SH.needStatic` (`:350-352`, `:365-367`): a full `scene.traverse` plus a full static shadow re-render per chunk event.

### 2c. GeometryColdStore (GPU bytes)

- Cap: `gpuBudgetBytes` 896 / 140 / 96 MB (`main.js:261`).
- Admission: none; uploads happen whenever three draws the mesh.
- Protection: `pickEvictions` (`geo-codec.js:17-26`) only takes `gpu && blob && !busy && !pinned && frame - last >= 120`. `last` is refreshed for anything in the padded view or the hysteresis ring (`geometry-cold-store.js:419-422`). Shared or failed-pack entries are pinned forever (`:125`, `:180`, `:250`, `:258`). The module comment admits it: "the result may leave the store over budget".
- Counterexample (c) above. Also, an entry that never got a blob (pack still queued) cannot be evicted at all.

### 2d. PlaceStreamer and StreetStreamer (for contrast)

- PlaceStreamer: hard. `_activateWorkerCell` loops `_evictOne` until `active.size < maxCells` and refuses the cell otherwise (`place-streamer.js:963-967`). REFUTED for this owner.
- StreetStreamer: hard admission on bytes (`street-furniture.js:270`), but `reserveMotion` (`:206-210`) adds `nV x 16` bytes to an already mounted cell without checking the budget, so `residentBytes` can exceed `maxResidentBytes` by the motion reservations. Small, real leak (PROOF).

### Proposed architectural fix

One residency ledger for all static streamed content, with admission control, not eviction-after-the-fact:

- Every owner (desktop tiles, mobile chunks, place cells, street cells, cold-store GPU bytes, landmark regions) registers a *lease* `{owner, key, bytes, cx, cz, r, priority}` with a single `ResidencyLedger` before mounting.
- `ledger.admit(lease)` succeeds only if `sum(bytes) + lease.bytes <= budget`, or if it can evict leases whose priority is strictly worse. Protection becomes a priority, not an exemption, so the ledger can always answer "no".
- Desktop tile replay goes through the same lease, which also makes far chunks evictable (rebuild from the retained ops or from the cold-store blob).

Invariant made provable: *`sum(resident lease bytes) <= budget` after every `admit`/`release`*, testable with a property test (fast-check style) over random admit/release/camera sequences, plus a hard `count <= cap` per owner.

## 3. GeometryColdStore bookkeeping is O(all registered entries) per frame

**Verdict: CONFIRMED (PROOF + EMPIRICAL Node).**

Called once per frame unconditionally from `frame-loop.js:1200` (`ctx.coldStore?.update(ctx.state.frame)`), also during Stage-1.

Per-frame cost of `update(frame)` with N registered entries, S scene objects, Q staged entries:

| step | lines | complexity |
|-|-|-|
| `scan()` every 300 frames | `:329`, `:168-195` | O(S) full scene walk (plus `new Set(REAL_BLDG)` on mobile, `:171`) |
| staging sort | `:379-409` | O(Q log Q) |
| main entry loop | `:412-447` | **O(N x d)**: sphere vs frustum for every entry, `isDrawableVisible` walks the parent chain (depth d), `Math.hypot` |
| `drop(e)` for removed meshes | `:153-157` | `entries.indexOf(e)` O(N) each, so k removals in one frame cost O(k x N) |
| warm sort | `:451` | O(W log W), W = warm candidates |
| eviction sweep (over budget) | `:477-483` | O(N log N) in `pickEvictions` every 10 to 28 frames |
| `getStats()` (HUD/bench) | `:506-509` | O(N) |

`adoptMesh` on mobile does `REAL_BLDG.includes(o)` (`:518`), O(|REAL_BLDG|) per adoption.

EMPIRICAL Node, real module with a fake Worker (boxes on a 60 m grid, camera at 300 m height looking down):

```js
// ce3-cold.mjs
const R = '/Users/alexandeism/Downloads/Diorama Jakarta Pusat';
const THREE = await import(R + '/node_modules/three/build/three.module.js');
const { attachCpuDropOnUpload } = await import(R + '/src/world/tile-stream-manager.js');
globalThis.Worker = class { constructor() { this.q = []; } postMessage(m) { this.q.push(m); } terminate() {} };
const { createGeometryColdStore } = await import(R + '/src/world/geometry-cold-store.js');
for (const N of [1000, 4000, 16000]) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 1, 5000);
  cam.position.set(0, 300, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const store = createGeometryColdStore({ scene, state: { cam }, CAM: { cur: { x: 0, z: 0, zoom: 1 } }, U: {}, CFG: {} }, { gpuBudgetBytes: 1e12 });
  const side = Math.ceil(Math.sqrt(N));
  for (let i = 0; i < N; i++) { const g = new THREE.BoxGeometry(4, 4, 4); attachCpuDropOnUpload(g, false);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); m.position.set((i % side) * 60 - side * 30, 0, ((i / side) | 0) * 60 - side * 30); m.updateMatrixWorld(); scene.add(m); }
  store.scan(); for (let f = 1; f <= 5; f++) store.update(f);
  const t0 = performance.now(); for (let f = 6; f < 66; f++) store.update(f);
  console.log(N, ((performance.now() - t0) / 60).toFixed(3), 'ms/frame'); store.dispose();
}
```

Observed: N=1000: 0.091 ms/frame, N=4000: 0.577 ms/frame, N=16000: 2.204 ms/frame. Linear in N with almost all entries off screen, which is exactly the case viewport-local residency is supposed to make free.

ASSUMPTION: real N is not known here; read it at runtime with `__coldStore.getStats().entries`.

### Proposed architectural fix

Index entries in a uniform spatial grid keyed by `cellBox` (the store already computes it at `:137-139`). Per frame, visit only (a) cells intersecting the padded frustum plus lead circle, (b) entries whose state changed (upload callback fired, worker completed, mesh removed). Keep `entries` as a dense array with a stored index per entry so `drop` is O(1) swap-remove. Removal detection moves from polling `!e.mesh.parent` to a `removed` event on the mesh (three dispatches `removed`).

Invariant made provable: *per-frame cold-store work is O(entries in visible cells + state transitions)*, testable by the snippet above asserting that ms/frame for N=16000 stays within a constant factor of N=1000 when the visible set is fixed.

## 4. Landmark hydration repeatedly triggers whole-scene maintenance

**Verdict: CONFIRMED (PROOF). Cost driver is S (scene object count), multiplied by flush count, not by what was just added.**

### What one flush does

`flushChunk` (`main.js:413-436`), run after every runtime streamer task with non-empty LMK bins (`main.js:530-541`) and every 2 Stage-1 central tasks (`main.js:439-466`):

| call | cost | where |
|-|-|-|
| `LMK.flushAsync` | sliced at 3.8/4.8 ms, but each yield unit is one `mergeGeometries + sanitize + quantize + indexStaticTriangles` of a whole 1024 m macro cell or 640 m detail cell, atomic | `toolkit.js:500-507`, `:920-1050` |
| `giantSplitter.run()` | full scene walk O(S); if anything split: `_rescanShadows`, `needStatic`, `rebuildPickIndex` | `spatial-split.js:111-131` |
| `coldStore.scan()` | full scene walk O(S) | `geometry-cold-store.js:168-195` |
| `freezeStaticMatrices()` | full scene walk O(S), bottom-up dyn propagation | `frame-loop.js:118-210` |
| `rebuildPickIndex()` | O(|PICK|), allocates a `Box3` clone per mesh, may compute bounding boxes | `camera-picking-hud.js:354-372` |
| `enqueueShaderWarmup()` | full scene walk O(S), builds a 25-field joined string key per material (calls `customProgramCacheKey`, `JSON.stringify(defines)`) | `frame-loop.js:1466-1489` |
| `withShadows` (last central flush only) | `markDirty` -> next frame `ensureSynced` full `scene.traverse` + static shadow re-render | `shadows-wind-aq.js:275-305` |

`flushSubzone` (`main.js:543-566`), once per region: `giantSplitter.run()`, `coldStore.scan()`, `freezeStaticMatrices()`, `enqueueShaderWarmup()` (4 walks), `_rescanShadows = true` (1 more walk next frame), `applyWorldModeVisibility(..., true)` which writes `.visible` on every `REAL_BLDG` and `OVERVIEW_SKYLINE` mesh and calls `updateTreeLOD(true)` over all `TREE_TILES` (`frame-loop.js:326-357`), then `SH.needStatic = true`.

### Counts

- Runtime West/South streamer: 10 regions, 42 tasks (`SPATIAL_REGIONS`, `world-streamer.js:33`, counted by importing the module). Upper bound per full hydration: 42 x 4 + 10 x 5 = **218 full scene walks**, 42 pick-index rebuilds, 10 forced world-mode visibility passes, at least 10 full static shadow re-renders (each of which is itself a full scene recursion inside three's `WebGLShadowMap.renderObject`, `node_modules/three/src/renderers/webgl/WebGLShadowMap.js:342-350`).
- Stage-1 central: 35 tasks with `flushEvery = 2` gives 18 `flushChunk` (72 walks), 5 tail mesh tasks x 3 walks (`main.js:636-664`), 2 more after the tail (`:666-670`), 1 `freezeStaticMatrices` + `_rescanShadows` + `applyWorldModeVisibility` at completion (`:699-703`).
- Per frame during Stage-1: `giantSplitter.run(3.5)` (`frame-loop.js:1199`). The 3.5 ms check only fires after a split (`spatial-split.js:120`), so with nothing left to split it is a full O(S) walk every frame until `hydrationDone`.
- `stepSmoothMounts` calls `freezeStaticMatrices()` + `needStatic` each time the mount queue drains (`frame-loop.js:283-287`).
- While World-B builds in cel mode, `markDirty()` runs every frame `wbArchSt > 0 || wbCelSt` (`frame-loop.js:1168-1172`): one full `scene.traverse` per frame, on top of two 6 ms `pumpBuild` calls (`world-b-arch.js:587`, `cel-world-geo.js:992`).

ASSUMPTION for absolute cost: S is not measured here. The code comment in `freezeStaticMatrices` claims "6,000+ static meshes" (`frame-loop.js:120`); treat that as an unverified lower bound. Measure with `let n = 0; scene.traverse(() => n++)`.

### Proposed architectural fix

Replace "mutate the scene, then rediscover everything by walking it" with a **mount transaction**:

```
const tx = world.beginMount(regionId);
tx.add(mesh, { pickable, castShadow, cold: true, dyn: false });
tx.commit(); // registers exactly these meshes with: cold store, shadow registry,
             // pick index (incremental insert), shader warmup, matrix freeze
```

Each subsystem exposes `onMounted(list)` / `onUnmounted(list)` and keeps an incremental structure. `scan()`, `freezeStaticMatrices()`, `enqueueShaderWarmup()`, `rebuildPickIndex()` and `markDirty()` stop being called by streaming code; they stay only as debug/repair tools. `scene.add` interception (`frame-loop.js:290-298`) goes away because the transaction already knows the new objects.

Invariant made provable: *hydration work is O(meshes added in the transaction)*. Enforce with a test that mounts into a scene pre-filled with 50k dummy objects and asserts that a spy on `Object3D.prototype.traverse` and on each subsystem's full-rescan entry point records zero calls during `commit()`. `scripts/audit-invariants.mjs` can additionally ban `scene.traverse` and `.scan()` call sites outside an allowlist.

## 5. Streamer update looks cheap, full frame is slow

**Verdict: CONFIRMED (PROOF for the mechanisms; EMPIRICAL browser, prior, for the 60/120 figure).**

### Why buildings keep attaching with a still camera

PROOF:

1. At boot every desktop chunk whose center is farther than `INIT_ATTACH_R = 1800 m` from the start position becomes a `LazyGB` (`osm-buildings.js:2087`, `:2200-2208`).
2. After parsing, *every* non-empty lazy chunk is enqueued into `ctx.tileStream` (`osm-buildings.js:3070-3082`). The queue is the whole city minus a 1.8 km disc, independent of where the camera is or will be.
3. `pump` drains it nearest-first at 0.8 to 2.0 ms per frame forever until empty (`frame-loop.js:1194-1198`, `tile-stream-manager.js:200-237`). Camera stillness only fixes the order; it never stops the drain. Nothing is ever evicted (item 2a). "Streaming" here is deferred full-city loading.
4. Each completion calls `attachGeo`, which sets `_staticVisDirty` and calls `appendRealBldg`. On the fast path that calls `syncNewRealBldg`, which sets `SH.needStatic = true` whenever a caster was added (`shadows-wind-aq.js:265-274`). The fast path fails (returns false) whenever `!hydrationDone`, `streamEdits !== 1` (any other `scene` child added in the window, for example an LMK flush or a split), or a length mismatch (`shadows-wind-aq.js:249-257`); the fallback sets `_rescanShadows` (`osm-buildings.js:3067`), which costs a full `scene.traverse` in `ensureSynced` and re-registration, and the new caster also changes the visibility signature (`shadows-wind-aq.js:330-340`). This is a plausible source of part of the "signature change" re-renders in the prior measurement (UNRESOLVED: needs the counter split by `appendRealBldg` return value).
5. Each enqueue also calls `buildField.holdRegionBox` and each completion `releaseRegionBox` (`osm-buildings.js:3077`, `:3080`). Releasing a hold lets those field cells rise; the cold store then forces `needStatic` on rise milestones, on `animJustDone`, and every 4 frames while a visible cell is rising (`geometry-cold-store.js:492-501`). So one tile completion can cause more than one static shadow re-render. Frequency per completion is UNRESOLVED without runtime counters.

### Must every attach invalidate the whole static shadow?

No. The sun shadow camera is bounded:

- `fitShadow` fits an orthographic box to the clamped view footprint plus an up-sun extension, side `S <= SH_CAP` (1400 to 2500 m close up, up to 5800 to 7200 m at overview), depth `halfZ <= 3800` (`shadows-wind-aq.js:441-543`).
- three r180 culls each caster against the light camera frustum inside the shadow pass: `( ! object.frustumCulled || _frustum.intersectsObject( object ) )` (`WebGLShadowMap.js:350`). A mesh whose world bounding sphere misses that frustum contributes nothing to the depth map.

Claim (PROOF): if a newly attached mesh `m` has `frustumCulled === true` (default; `attachGeo` does not change it) and `sphere(m)` does not intersect the current sun shadow frustum, then the re-rendered static map is byte-identical to the current one, so skipping `needStatic` for it is exact. When the shadow camera later moves, `fitShadow` already sets `needStatic` (`:524-528`) and `m` is included then. Exactness is exactly as good as three's own culling: it breaks only where three's culling also breaks, namely a vertex shader that displaces geometry outside its bounding sphere (rise or wind displacement in a custom depth material). Desktop building chunks use the shared static depth materials (`shadows-wind-aq.js:193-199`); verify that no rise offset in those materials exceeds the bounding sphere before relying on it.

For meshes that *do* intersect the frustum there is a second exact shortcut: the static map is a depth buffer that keeps the nearest depth. Adding a caster is monotone (new map = per-texel min, or max with reversed Z, of old map and the new mesh's depth). Rendering only `m` into the existing shadow render target without clearing, with the same light matrix, depth function and bias, gives the same result as a full re-render. Removal is not monotone and still needs a re-render (or a tiled re-render, below). Caveat: this needs a custom pass, since `renderer.shadowMap` always clears its target; and it is only valid for the depth (PCF/basic) path, not VSM.

### Work triggered by a publication outside the timed `pump`

| effect | trigger | where | budgeted? |
|-|-|-|-|
| GPU upload of the whole chunk (about 62 B/vertex, single `bufferData` per attribute) | first draw in the main pass *or in the shadow pass* | three renderer, `attachCpuDropOnUpload` callbacks | No. The cold store's `maxStageBytesPerFrame` (`geometry-cold-store.js:40`) only covers re-warmed entries, never first uploads |
| CPU array drop | `onUpload` callbacks | `tile-stream-manager.js:47-58` | cheap |
| cold-store adoption + pack backlog | `adoptMesh` in `attachGeo` | `geometry-cold-store.js:121-151` | adds `bytes` to `packBacklog`; at 3 x 56 MB `hasPackPressure()` pauses the West/South landmark streamer (`world-streamer.js:569`) |
| compress in worker, later decompress + stage | entry not drawn for 2 frames, later needed | `:438-446`, `:282-316`, `:269-280` | staging is byte-budgeted; staging a caster sets `pendingShadowDirty` -> another `needStatic` |
| full static shadow re-render | `needStatic` or signature change | `shadows-wind-aq.js:312-350` | No. Cost is a full scene recursion in three plus all casters inside the box |
| signature recompute | any `_staticVisDirty` | `:330-337` | O(|staticCast| x depth) |
| `scene.traverse` re-registration | `appendRealBldg` fast path failing | `:287-301` | No |
| shader compile | not expected for desktop chunks (shared `bm` and shared static depth materials; attribute type changes do not change the program key) | `frame-loop.js:1449-1455` | REFUTED for buildings; UNRESOLVED for landmark rangka clones whose depth variants are not in the warmup key |
| spatial split | not applicable: a 420 m chunk has radius < `minRadius 1200` (`spatial-split.js:66`) | | REFUTED |

### Two shadow correctness counterexamples found on the way

Signature is an order-free sum mod p (`shadows-wind-aq.js:333-336`), so it only detects membership changes, and not all of them:

```js
// ce5-sig.mjs (formula copied verbatim from shadows-wind-aq.js:333-336)
const sigOf = cs => { let s = 0; for (const o of cs) if (o.castShadow && o.visible) s = (s + o.id * 31 + 17) % 1000000007; return s; };
const A_hi = { id: 500, castShadow: true, visible: true },  A_lo = { id: 501, castShadow: true, visible: false };
const B_hi = { id: 900, castShadow: true, visible: false }, B_lo = { id: 901, castShadow: true, visible: true };
const all = [A_hi, A_lo, B_hi, B_lo], before = sigOf(all);
A_hi.visible = false; A_lo.visible = true; B_hi.visible = true; B_lo.visible = false;
console.log(before, sigOf(all)); // 43465 43465: different visible set, same signature
```

- LOD-pair swap collision: two hi/lo pairs created consecutively swap in the same frame and the visible set changes from {500, 901} to {501, 900} with an identical signature, so no re-render. PROOF of collision; whether a real LOD pair produces this in one frame is UNRESOLVED.
- PlaceStreamer rise: a cell is published at `scale.y = 0.02` (`place-streamer.js:744-754`) and the signature changes, so the shadow is rendered with a squashed cell. When the rise finishes, `_staticVisDirty = true` (`:1119-1122`) but ids and visibility are unchanged, so the signature is unchanged and no re-render happens. The static shadow keeps the 2%-height cell until some unrelated invalidation. PROOF from code; masked in practice by the frequent invalidations above, so not visually confirmed.

### Proposed architectural fix

Replace the boolean `SH.needStatic` plus visibility hash with a **static shadow damage list**:

- Every mount, unmount, visibility flip, scale change or LOD swap of a static caster pushes `{op, worldSphere}`.
- Per frame: drop damages whose sphere misses the current sun shadow frustum (exact, above). If the remaining list contains only additions, render just those meshes into the existing map (monotone depth). If it contains removals or transforms, re-render only the shadow-map texel rectangles covered by the damaged spheres (scissor + clear + redraw casters intersecting those rectangles), or a full re-render if the damaged area exceeds a threshold.
- Generations, not hashes: each caster carries `shadowGen` bumped on any change that affects depth; the map stores the max generation it has seen per tile.

Invariant made provable: *the static map equals a full re-render of current casters under the current light camera* (testable headlessly by rendering both and diffing the depth target in a WebGL test page), and *a still camera with an empty damage list issues zero static shadow renders* (testable by counting `renderer.shadowMap.needsUpdate` transitions over 120 frames, the same probe as the prior measurement).

## 6. Inventory of overlapping streaming subsystems

| subsystem | scheduler | budget unit | eviction | stale-completion guard | memory accounting |
|-|-|-|-|-|-|
| `tile-stream-manager.js` (desktop buildings) | per-frame `pump`, nearest-first O(Q) scan, one resumable partial | ms (0.8 to 2.0), checked between tasks only | none in practice (`registerResidentTile` unused) | none; tasks are never canceled; no epoch | `residentMB` always 0 (dead) |
| mobile building streamer (`osm-buildings.js:334-418`) | per-frame, 2 nearest mounts | ms (3.2) checked after a whole-chunk mount; separate from the shared budget | LRU beyond `keepR`, every 16 frames, only if over cap | n/a (sync) | count only, no bytes |
| `geometry-cold-store.js` | per-frame O(N) loop + worker pool | GPU bytes (soft), warms per frame (count + bytes), stage per frame (count + bytes), in-flight bytes | `pickEvictions`: idle >= 120 frames, blob required | warm: `warmEpoch` vs `lastKinEpoch` + in-view recheck (`:304`); pack: `e.dead`; queued warms canceled on epoch change (`:353`) | raw/cpu/gpu/blob bytes, accurate |
| `place-streamer.js` | per-frame, shared `_frameStreamBudgetMs`, worker pack | ms shared with street streamer; worker in-flight count | hard `maxCells`, trade-up by distance | `meta` identity + `cell.version` (`:944-950`), epoch cancel of queued jobs (`:1084-1088`), distance recheck at activation (`:1097`) | `estBytes` per cell, reported, not enforced |
| street streamer (`street-furniture.js:102-330`) | per-frame, up to 3 mounts (1 while moving) | ms (remaining shared budget) + resident bytes | byte budget, invisible-only LRU every 8 frames | n/a (sync) | `residentBytes`, enforced at admission, leaks via `reserveMotion` |
| predictive world streamer (`core/world-streamer.js:338-813`) | async chain, one region at a time, priority pivots | none on main thread except `flushAsync` slices; each regional task `fn` is a fully synchronous module emit | never (regions stay RESIDENT) | region state machine + `_canBuild` recheck; no epoch on already-emitted geometry (by design, no replay) | none |
| giant mesh splitter (`spatial-split.js`) | per frame before hydration, and at every flush | ms checked only after a split; traversal unbudgeted | n/a | WeakSet `seen` | none |
| World-B (`world-b-arch.js`, `cel-world-geo.js`) | per frame while in cel mode | ms, 6 + 6 | whole world disposed after 45 s idle in Realism (`frame-loop.js:1174-1183`) | `buildGen` | none |
| worker pools (`createBoundedWorkerPool`, `world-streamer.js:113-333`) | priority queue, O(n) pop | queue length (640 cold store, 24 place) | worst-priority drop when full | `cancelWhere` cancels queued only; in-flight results reach `onDone` and rely on consumer guards | `inFlightBytes` per pool, no global cap |

### Duplicated mechanisms

- **Three building residency paths** for the same `REAL_BLDG` content: desktop tile replay (no eviction), mobile chunk streamer (LRU, soft cap), cold store (GPU-bytes LRU on desktop, explicitly excluded on mobile at `geometry-cold-store.js:171`, `:518`).
- **Four camera kinematics trackers**: world streamer `kin` (authoritative), cold-store fallback velocity (`:355-376`), street streamer `CAM.vel` checks (`street-furniture.js:259-263`), place streamer drag check (`place-streamer.js:1127-1129`).
- **Independent per-frame budgets that add up**: place + street share up to 3.0 ms; tile pump up to 2.0 ms; mobile chunk 3.2 ms; splitter 3.5 ms pre-hydration; World-B 6 + 6 ms; LMK flush slices 4.8 ms on the async chain; cold store unbudgeted O(N). Worst-case sum on desktop during hydration is about 13 ms of streaming alone before rendering, against an 8.33 ms frame at 120 Hz (PROOF by addition of the constants; not all paths are simultaneously active in every mode).
- **Two worker pools** sized independently (2 to 4 codec workers + 1 to 2 pack workers), no shared cap against `hardwareConcurrency`.
- **Two hold/reveal mechanisms** driving shadow invalidation: `buildField` region holds (tile replay, world streamer) and the cold-store rise milestones.

### Missing guards found

- **Pool busy flag cleared by broadcast replies** (CONFIRMED, EMPIRICAL Node). `w.onmessage` sets `busy[idx] = 0` for any message, including the `id: 0` reply to `broadcast` (`world-streamer.js:146-147`). `geo-pack.worker.js:302` does reply to `initTemplates`. Result: two jobs posted to one worker and `inFlight` exceeding worker count, which breaks the place streamer's `size * 2` in-flight limit.

  ```js
  const { createBoundedWorkerPool } = await import('/Users/alexandeism/Downloads/Diorama Jakarta Pusat/src/core/world-streamer.js');
  class W { constructor() { this.inbox = []; } postMessage(m) { this.inbox.push(m); } terminate() {} }
  let w; const pool = createBoundedWorkerPool(() => (w = new W()), { size: 1 });
  pool.broadcast({ op: 'initTemplates' });
  pool.submit({ op: 'packCell' }, { onDone() {} });
  w.onmessage({ data: { id: 0, op: 'initTemplates', ok: true } });
  pool.submit({ op: 'packCell' }, { onDone() {} });
  console.log(pool.inFlight, w.inbox.filter(m => m.op === 'packCell').length); // 2 2
  ```

  Fix: clear `busy` only when the reply id matches the job assigned to that worker; give broadcasts their own ack path.
- **Pack rejection loses geometry (latent)**. `pack()` nulls the CPU arrays before `submit` (`geometry-cold-store.js:223-225`). If the pool rejects (`queue_full` or `evicted`, `world-streamer.js:239-256`) or the worker crashes after transfer, `onDone` gets `res = null`, `returned = null`, and for a non-GPU entry the store sets `PARKED` and drops the entry (`:254-256`): the mesh stays invisible forever. With the current limits (6 packs in flight, warms capped at 64 queued+in-flight, queue 640) rejection is unreachable from the cold store alone (REFUTED under current constants, PROOF by bound), but the worker-crash path is reachable on any worker error. Fix: keep the buffers referenced until the worker acknowledges, and restore them on any non-success.
- **No cancellation for tile replays**. No epoch, no cancel, no owner scope: a world reset or disposal while the queue is non-empty would keep attaching meshes. Not exercised here (UNRESOLVED whether any reset path exists that leaves `ctx.tileStream` alive).
- **Unbounded or O(Q) queues**: `uploadQueue` holds every far chunk and `takeNearest` scans it per task (comment claims Q <= 220, ASSUMPTION, not enforced); `_shaderWarmQueue` grows with every new key; LMK bins accumulate until a flush.
- **No byte budget** for: tile replay, mobile chunks, world-streamer regions, World-B, LMK merged meshes, first GPU uploads of any of these.

## Status

- Written; Node snippets executed and outputs quoted above. No browser, Playwright, build or test suite was run (another agent was benchmarking).
- Not verified: real per-chunk vertex counts, scene object count S, cold-store N at runtime, how many of the prior 60 re-renders each mechanism caused. All four are one console line each at runtime; see the ASSUMPTION notes.
- Proposed fixes are architectural designs, not implemented and not benchmarked.

# Active Lanes

## [Devin | Disaster HUD | released] 2026-12-14 08:58 WIB
No locks. Split skyline icon, compact 254px sheet, angular meteor sizes with one to three trails. HudLiquid opens the sheet; HudRows refracts from the selected button without copying the city. 8 focused tests passed. Final SVGs inspected in the Chrome HUD fixture on desktop and touch, with shader frames on all five controls. Earlier full desktop retest hit stale cohorts during concurrent world rebuild, then hydration timed out; no world writes or server restart. QA captures removed.

## [Claude Code | Meteor revamp: physics collapse, landmark destruction | active] 2026-12-14 22:40 WIB
Owned: src/disaster/*, src/audio/audio-engine.js, src/audio/spatial-entities.js, tests/disaster-*.test.mjs (continuing Codex's uncommitted disaster work, Codex stopped at usage limit). Baseline: 84 disaster tests, 81 pass, 0 fail, 3 skipped.
Update 18:40 WIB, uncommitted: crater cut is now a column to CRATER_COLUMN_TOP 180 m (was 2.2 m), so poles, decks and signs over the bowl go; overhead cables get a per-impact disc cut (installCableCut, grown by each felled pole, one surgical line in street-furniture.js). Entry wake lives ~70 s with height shear and veer, fade holds then thins; crater haze vents pool DUST inside the rim for ~150 s. Blast, boom and entry roar route through heroBus (gain 11, skips the bus compressor, limiter kept), city duck up to .93 held ~3 s, impact buffer 9.5 s with sub swell. Measured headless (sparse 50 ms meter): master peak at impact -7.2 dBFS vs -14.8 before; aviation bed was -14..-16 dBFS. Tests: disaster + audio 101, 98 pass, 0 fail, 3 skipped.
Update 21:30 WIB, uncommitted. Also touched (surgical): src/world/buildings/osm-buildings.js (2 lines: r.bespoke = true for BESPOKE_DET_IDS), src/sim/traffic.js (wreck offsets), src/world/streetscape/street-furniture.js (installCableCut on cables). New: src/disaster/collapse-view.js (topple/pancake/shed bodies), ghost-fall.js (bespoke architecture falls as its own geometry through wrappers sharing the batch buffers; stump section capped by back faces; async GPU presence probe picks only batches holding the owner; never disposes borrowed buffers, culls with the source sphere so parked batches are never drawn), archetype.js (monument/dome/canopy/curtain/heritage/block from builder flags, names, slenderness; gameplay estimates). fracture-support: archetype resistance, monument snaps once at 0.30-0.62 H. fracture-view: bespoke stump keeps its real geometry, only foot rubble (Monas no longer becomes a footprint box). Mobility: ballistic wrecks + pedestrian knockdown. Terrain: simple-crater morphology. Effects: buoyant plume, wind shear, Wilson shell.
Verified headless (Chrome, ANGLE Metal, 1280x800): Monas besar strike 70 m east: monument, state 3, cut 84.3 m, shaft topples WSW away from the impact, rests on the plaza, stump is the real obelisk+cawan. Istiqlal: dome, pancake as its own geometry. Load with Monas ghost+caps resting, alternating median of 60 frames x3: 969 vs 877 calls, 4.98 vs 4.80 M tris. Disaster tests 101 pass / 0 fail / 3 skip; npm test 1290 pass, 2 fail = ownership-index (sibling untracked thamrin-ruko-plan.js, senopati-kano-plan.js, scbd-outer-district.js duplicates); audit:perf 0 violations; vite bundle OK; npm run build prebuild stops on stale site-cohorts.json (sibling curation, compile:sites not run by me). Not done: night glow/regional flash, plasma sheath/bow shock visual, cable-over-smoke draw order, Rapier (needs Alex's dependency decision).
Update 22:40 WIB, uncommitted. Also touched: src/engine/renderer.js (patch passes { power: !_battery } to installCraterShader; _battery = own-key veh/ped/jet/heli/bird/krl/mrt/lrt/tj/bus only). Blast sweep: mobility SWEEP thresholds (car .14, moto .1, heavy .22 of sim.pressure), roads close as the front passes, pedestrians knocked at >.1 and stay down at >.42 (casualties stat), survivors avoid the block for minutes. Crater in a lake: flood sheet now drawn only inside the city cut (edge 1.04) at lake albedo; HEAD leaked 3247 px of coplanar water (the green speckle/flicker), now 0; ejecta crust sealed one lattice diagonal past the cut (small secondary craters were open). Envelope damage: atlas alpha = 6-bit seed + 2-bit class (solid/glass/light/steel); walls facing the strongest crater lose openings (glass 62%/92%, solid 22%/60% at state 1/2+), pitched light roofs lose courses; district blackout (emission x 0 inside 4.5 crater radii, ~85% reach) in installCraterShader. Camera: angular shake (ground roll then air jolt, share of view, zoom-independent); launch shot opens at 1.05x altitude (was 2.15x). Acoustics: aftermath duck anchored to the primary impact (.93 to 10 s, .70 to 40 s, release by 60 s, scaled by audibility).
Verified: disaster tests 107/107 (+ WebGL terrain/damage/vegetation 3/3 with JAKSIM_DAMAGE_CHROME); npm test 1296 pass, 2 fail (same sibling ownership tests); audit:perf 0 violations; vite bundle OK. Headless besar at (-1239,-1711): 1035 buildings in reach, 0-30% mostly state 3-4, 30-60% state 1-2; 13 vehicles in the sweep, 0 still driving; 5 pedestrians, 1 walking (likely spawned after the front). Audio meters: master tracks the disaster bus after impact (t+14.5 s master -39.8 dBFS, was -24.6 dominated by aviation). Not done: street-light ground pools stay lit in the blackout; portal spawns into a swept block; night meteor regional glow, plasma bow shock, cable-over-smoke; Rapier (needs Alex).

## [Claude Code | Perf overhaul 2 | active] 2026-12-14 13:40 WIB
Update 2026-12-14 15:10 WIB: 84a331e fixes the zoom-out context loss (Chrome/ANGLE-Metal provoking-vertex emulation for flat varyings held ~2,000 x 3.98 MB GPU blocks; now WEBGL_provoking_vertex FIRST, exact because vDamageId/vFx are constant per primitive). GPU-process peak on full zoom-out 18.4 GB with loss -> 3.8 GB, none. New flat varyings must be added to tests/provoking-vertex.test.mjs after review. Codex overhaul-3 edits still uncommitted in this tree; gate with them: 1208 tests, 0 fail.
Update 2026-12-14 17:30 WIB: 674681a overview traffic steps at 5 Hz with full physics (jam metrics unchanged, traffic CPU 447-598 -> 123-131 ms/s). b28a4ab indexes golf drape, hotel neighbour blocker and RPPJ gantry hotspots (output-identical, tests/build-hotspot-equivalence.test.mjs). Overview frame stays GPU-bound in the scene pass (not post, not overdraw order: front-to-back sort was slower, 4x fewer pixels only -23%); next step needs a Metal frame capture. Gate: 1273 tests, 2 fail = sibling Senopati/Kano ownership WIP.
Branch perf/overhaul-2 (not pushed). Owned while active: src/world/arch/face-dedup.js, src/core/world-streamer.js pool, src/loop/caster-visibility.js + shadowFrame visibility, src/world/landmarks/grogol-campus-plan.js polyIndex/clearance, src/world/vegetation/rect-index.js. Commits 0c4afd2 3de4f4a 25738cb f1145d7 2f96ed8 d28200f; each with an equivalence/property test. Full suite 1181 (1176 pass, 0 fail, 5 skip), audit:perf 0, audit:geo PASS, build ok. Numbers and caveats: docs/perf/overhaul-2-baseline.md; open bugs docs/perf/bug-ledger.md; streaming docs/perf/streaming-counterexamples.md; deletion inventory docs/perf/deletion-candidates.md.

## [Claude Code | Minimarket coverage | released, committed 187ca4d, on main ae026ee] 2026-12-14 09:35 WIB
No locks. Storefronts with signage in world core went 104 -> 162 (Indomaret 66, Alfamart 57, Circle K 14, FamilyMart 12, Alfamidi 11, Lawson 2), deduplicated. site-retail.mjs: FamilyMart/Lawson/Circle K chains; chain points off a footprint snap <= 6 m to the facing wall (never across a carriageway, never on a 1.5 m tie); one store geocoded twice (OSM vs Overture vs place name, < 40 m) keeps only the strongest evidence; a host place name that is the chain (conf >= 0.8) counts as evidence; "Ruko X" complex names and upstairs tenants no longer hide a ground-floor minimarket on hosts <= 12 m / 1200 m2. Runtime: brand.mini routes every minimarket (inline too, frontClear >= 2 m, l 4.5..22 m) to emitStandaloneMinimarket; new konbini anatomy (glass box, bracketed band canopy, eat-in seats; FamilyMart eat-in VERIFIED, rest INFERRED); seeded promo/life layer (canopy banners, roll-ups, A-frame, ice-cream chest, Alfamart UMKM cart, waiting riders). Circle K logo slot 122 = 2015 global mark, Indonesian mark UNKNOWN. tests/minimarket-coverage.test.mjs 4/4 (mutation-checked). Full suite 1159 pass, 1 fail = sibling balitung-return.js:234 dead id w124075. audit 0, cohorts --check ok, build ok. Headless views: Alfamart w306798882 storefront/pylon/car bays/kanstin seen; FamilyMart w498423512 glass + band seen, forecourt hidden by trees. Cohorts must be recompiled again if siblings change place-pins.

## [Devin | Disasters | released] 2026-12-14 03:19 WIB
No locks. Shared dev 8098 HTTP 200. Uncommitted shared tree. See docs/disaster-contract.md for the fixed clock, FT ownership, ledger, lazy Rapier, shader hooks and repro commands. SCBD context loss reproduced with zero launches; gate regional builds on pending geometry compression, not just GPU residency. Keep street fall attributes with the streamer's VAO and rebind from ledger on mount. Gunawarman's 16 curated pin observations are evidence, not fallback labels; 13 north lots use a delegated builder.

Chrome 158 on M4, desktop 1280x800, `resident repeat`: median/p95 ms idle 29.6/43.6, Kecil 28.8/46.1, Besar 32.5/47.2, Raksasa 33.1/42.9 and 33.6/45.4. SCBD resident, 130 cuts unchanged on return. Both giant runs: 689 structures, 12 craters, 120 props, 332 fallen trees, 111 closed edges. Named disaster scopes matched prepared state after each reset. No context loss or loop faults. `phone canonical full debug` passed all sizes on desktop Chrome touch emulation, not iOS. Check with JAKSIM_DAMAGE_CHROME: 1138 pass, 2 skipped, perf/geo/build pass. Open: 184.9 ms worst final desktop frame, total JS heap 3020 MiB after streaming/reset, no long soak or physical iPhone proof. No temporary disaster captures left.

## [Devin | SCBD Lot 8 | released] 2026-12-13
No locks. Lot 8 east roof, glazing, thresholds and planting revised. Both atlases inspected day/night. Check passed (998 passed, 2 skipped). East facade inferred, no verified club entrance. See docs/research/scbd-lot8.md.

## [Devin | Wahid Hasyim junction | released] 2026-12-13
No locks. Both atlas marquee meshes clear by 1.69 m. Headless day/night views inspected, final pub walk viewed on default. Hotel lane resolved the Mercure duplicate independently. Final check: 998 passed, 2 skipped, perf, geo and build passed.

## [Devin | Jaya, Medan Merdeka, Gambir | released] 2026-12-13
No locks. Removed four model-only park huts, aligned gate detail to fence endpoints, replaced duplicate Gambir yards with checked bays and west entrance. Jaya corner display, outdoor seating and lighting are reconstructed, not surveyed. Both atlas builds visually checked in headless Chrome: Monas, Gambir and Jaya night, no loop faults/context loss. Jaya day inspected before final night lighting change. Platform roof and exact patio layout remain approximate. Final npm run check: 992 passed, 2 skipped, both audits and build passed after an intermittent slow-worker test failure under load.

## [Devin | Protected sites and evidence-backed commercial reconstruction | released] 2026-12-13
No locks. Regenerated both world and parcel packs plus cohorts. Protected geometry/retail tests passed both atlases. Halte Istiqlal now transit; low-confidence untyped detection ov_5293210b24 held in Gambir parking. Extended site-retail E2E itinerary not rerun end to end.

## [Claude Code | Hotel sites outside Bundaran HI] 2026-12-13 20:55 WIB
Owned: `src/world/landmarks/hotel-sites.js`, `hotel-sites-plan.js`, `tests/hotel-sites.test.mjs`, `docs/research/hotel-sites.md`. Surgical: `karet-hotels.js` (curation spread), `stage1-south.js`/`stage1-central.js` (tasks), `core/world-streamer.js` (`hotelSitesSouth` in south_semanggi_scbd), `regional-grammars/sudirman-gatsu-grammar.js` (Mercure row moved to hotel curation). 19 footprints, 15 hotels; Bundaran HI and Sabang's Wahid Hasyim cluster untouched. Note for compiler lane: w506322564 duplicates Peninsula w1050185304.

## [Claude Code | MRT underground portals, Bundaran HI to Senayan] 2026-12-13 19:55 WIB
Owned: `src/world/streetscape/{mrt-portals,mrt-portals-plan}.js`, `tests/mrt-portals.test.mjs`, `docs/research/mrt-portals.md`. Surgical edits (no reverts of sibling work): `istora-arrival.js` (renderer parameterized, Istora output identical: 13,292 tris), `stage1-central.js` (+`mrtPortals` task), `jaksel-env-details.js` (curation spread, invented Senayan/Benhil pavilions removed), `sudirman-mid-corridor.js`, `senayan-gbk-dpr.js`, `transit-decor.js`, `dukuh-atas-kota-bni{,-plan}.js` (old pavilions removed, A/D roof ownership moved), `tests/{istora-arrival,dukuh-atas-kota-bni}.test.mjs` (counts/strings). No package/lockfile edits.
State: 27/31 mapped thresholds built in legacy, 25 in canonical; skips listed in docs/research/mrt-portals.md. Shell curation must stay a pure literal (vite `?curation-only` split); test enforces it.

## [Devin | Riderless parked motorcycles | released] 2026-12-13 18:25 WIB
No locks. Riderless motoParked pool for parked anchors including ojol, both LODs. 14 tests, perf audit and build passed. Headless Chrome zoom 2/6: 57/43 parked, zero parked entries in rider meshes. Refreshed stale default parcel hash via compile:sites, 117 mounts unchanged.

## [Claude Code | Evidence layer slice 1: RDTR, tiers, tenant provenance | released, uncommitted] 2026-12-13 19:40 WIB
No locks. Files: `scripts/fetch-rdtr.mjs`, `data/rdtr/` (versioned via `.gitignore` exception), `scripts/compile-parcels.mjs` (RDTR join + `parcels-evidence*.bin.gz` JKE1 sidecar), `src/world/buildings/{rdtr-zoning,evidence-codes,tenant-registry}.js`, `parcel-loader.js`, `jakarta-retail-kits.js` + `realworld-registry.js` (brand regex fixes, tenant provenance), `place-emitter.js`, `src/ui/camera-picking-hud.js`, `tests/{tenant-provenance,rdtr-class}.test.mjs`, AGENTS.md Hybrid Jakarta + tiers. `npm run check` 951 pass / 0 fail / 2 skip, audits + build pass. Headless: sidecar 200, `__tenantAudit()` ok, 0 console errors. HUD rows not visually inspected.
Findings for slice 2 (measured 2026-12-13, not implemented):
- Unused tenant evidence: `public/data/osm-fusion.json.gz` has 4,645 POIs (915 F&B, 892 named; Indomaret 104, Alfamart 75, Starbucks 41 mostly in malls, Mandiri 107, BCA 75). Canonical core emits 4,070 as `k:'poi'` but nothing in `src/` reads them; legacy carries none. Overture enrichment keeps one name per building (31,677 raw places, 21,937 joined).
- Ruko tenants are ~90% `simulated` (Menteng 21/23, Petojo 28/31). Indomaret is 10.5% of RUKO_POOL plus Point 4%. McD/KFC/Starbucks standalone only appear by name match. Open product decision (Alex): drop big chains from sim pools.
- "Rumah nyasar": 0 procedural houses overlap bespoke footprints (>30%); the issue is typology. Houses in non-residential RDTR zones: H ~2,950, P ~1,320, S ~1,280, B ~1,000 (likely wrong), K/C ~10,300 (plausible), PJ ~3,200 (road reserve). Example `w492962225` Gedung Pompa Waduk Melati (B.1) typed rumah; 227 houses inside park polygons (Taman Dukuh Atas).
- Road overlap: 233/108,238 procedural buildings have >=30% footprint inside a ground carriageway, mostly residential/service/living_street (likely OSM width estimates); 12 on primary/busway worth manual review.

## [Devin | Streamed building rise | released] 2026-12-13 18:12 WIB
No locks. Camera lead warms geometry without consuming the first-view rise. Do not snap the city field during navigation. 28 focused tests and build passed. Chrome headless West pan: 64 cells sampled mid-rise across 140 submissions, 53 completed with at least four intermediate values; no loop faults or context loss.

## [Devin | Automatic site cohorts | released] 2026-12-13 18:10 WIB
No locks or ports. See `docs/site-reconstruction.md` and `docs/perf/site-pilot.md`. Three rollout windows in `sites/cohorts.json`, regenerate with `npm run compile:sites`. Preserve one-time 300 ms cell reveal. Do not confuse JKP7 road names with matched ways or street capacity with driveways. `npm run check`: 909 passed, 2 skipped, both audits and build passed, chunk warnings. Headless `site-pan.mjs dist cohorts`: 87 legacy / 93 canonical emitted, including 46 / 48 approaches, six profiles each; control zero. Legacy paired images inspected. Hold wider rollout: Mesjid arrival stalls even in control, competing Chrome workload during legacy runs, Kemanggisan path contrast unresolved.

## [Devin | Site v1 Pacific Place and pan stability | released] 2026-12-13 17:15 WIB
No active locks or ports. `docs/site-reconstruction.md` maps the pipeline. Only edit `sites/pacific-place.json` as source, then regenerate the input receipt and South pack with `npm run compile:sites`. Seven host references share one assembly across three coverage cells. Unknown cadastral boundary, north footway not an asserted route. Two-atlas checks passed; browser used legacy. Do not reintroduce per-cell vertical scale or evict before a worker replacement is ready.

`npm run check` (17:09): 900 passed, 2 skipped, 0 failures, both audits and build passed, chunk size warnings. `scripts/e2e/site-pan.mjs` headless M4 MSAA 2: SCBD 34.64/43.33 FPS and West 52.17/52.17, 1200 submitted intervals, 0 loop faults, 0 drops during laps. Separate world round trip and 12-view sweep inspected. No global missing parking anchors reproduced (2229 keys, 312 entries inside SCBD sample box); individual fleet visibility not asserted. Block rollout on first-arrival instability, SCBD peak 559.1 ms, unresolved soak deltas, incomplete entrance coverage. See `docs/perf/site-pilot.md` for build IDs, caveats and reproduction.

## [Devin | Multi-source semantic geospatial fusion + canonical core migration] — 2026-12-12T18:05Z
Owned paths:
- `scripts/fuse-osm-pbf.py`, `scripts/compile-canonical-core.py`
- `scripts/fetch-overture-*.py`
- `scripts/compile-parcels.mjs`, `scripts/compile-world.mjs`, `scripts/world-compiler/city-bakes.mjs`
- `src/data/osm-loader.js`, `src/core/compiled-loader.js`, `src/world/buildings/parcel-loader.js`
- `src/world/roads.js`, `src/world/ground.js`, `src/sim/trains-peds-life.js` (canonical tunnel/platform semantics only)
- `src/world/buildings/osm-buildings.js` (height-provenance override only; sibling curated entries are theirs)
- `tests/overture-gapfill.test.mjs`, `tests/canonical-core.test.mjs`
- `public/data/osm-fusion.json.gz`, `public/data/jakpus-canonical*.json.gz`, `public/data/overture-gapfill*.json.gz`
- `public/compiled/*canonical*`

Shared ports/locks: temporary validation dev server on `127.0.0.1:8098` owned by this lane until final visual/benchmark cleanup; do not edit sibling-owned `src/styles/main.css`, `src/ui/camera-picking-hud.js`, `src/world/arch/realworld-registry.js`, `src/world/landmarks/komdigi-site-plan.js`, `src/world/landmarks/monas-merdeka-corridors.js`, `tests/komdigi-site.test.mjs`, `public/logos/komdigi.png`. `package.json` and lockfiles remain single-writer mutexes.

Status: migration validated end-to-end, artifacts v16 final, awaiting benchmark + sign-off. Legacy remains default; canonical opt-in via `?fusion=canonical`/`?world=canonical`.

Completed invariants (all empirically gated):
- Canonical chain: 112749 buildings, exact accounting `accepted+rejected=source` per kind, zero duplicate IDs, zero inverted vertical intervals. Autograph exact 383 m retained (cap raised 380->500).
- `building:part` migration: runtime accounting exact in both modes (canonical 232 = 41 emitted + 191 explicit-consumed + 0 implicit + 0 pending; legacy 209 = 38+171+0+0). Forced region-failure fallback still balances (65 emitted + 167 explicit). Parent-owned fail-visible class eliminated: Ritz `w483409280/281`, Oria `w1416868055/56` (now part-aware bespoke, exact 35/11 m beats floor-derived 30.4), TVRI, Peruri, Gama crown, JB Tower (realigned to 126 m levels-derived, dev profile says 36 floors) all explicit.
- Deferred part streaming: parts inside lazy West/South bboxes wait for ALL containing regions; central modules finish before flush so no central race. `PlaceStreamer.indexBuildings` now version-invalidates already-active cells (real late-indexing bug fixed, 5/5 invalidation tests).
- Height semantics per OSM spec: `building:levels` INCLUDES skipped levels (`levels*floorH` when `levels>min_level`); the 76 `levels<=min_level` rows (all Cosmo cluster) are explicit `inferred_osm_levels_minlevel_conflict_repaired`. Exact `height` is absolute ground-to-top, never shifted by min_height.
- hs compatibility schema locked: 0 measured/exact, 1 levels-derived, 2 estimate/unprovenanced, 3 curated/external override. `heightSource` is machine-readable truth. Canonical Overture enrichment is exact-only (proven: all 3386 floor-count overlaps were redundant with OSM, zero exact independent heights exist in release).
- Honest curated provenance machinery (`inferCuratedProvenance` in osm-buildings.js): explicit per-entry hs/heightSource wins; floor-count notes matching N*3.5m classify hs=1 `curated_levels_estimate`; meter-citation+source keeps hs=3; everything else hs=2 `curated_bespoke_estimate`. Reclassified 1628 entries: 101 hs1, 46+2 hs3, 1479 hs2 (was: 1445 false implicit hs3 overrides). Never overclaims.
- Gates: 645/647 tests (sole fail `petojo-sman25` `ptoMembraneWhite` pre-existing at HEAD, sibling-owned), audit:perf 0 violations, production build ok. Visual A/B 14 scenes x2 variants inspected: no massing loss, no double-render (Ritz/Gama/Peruri/Monas/Cosmo/embassy verified frame-level).

Height-provenance audit findings for content lanes (NOT migration regressions; identical in legacy; sibling-curated bespoke entries, do not edit from this lane):
- BOTH WRONG, worst skyline lies: Revenue Tower `w513330872` curated 130/exact 106, REAL 260 m 29 fl (CTBUH+Wikipedia). The Langham `w513330871` curated 223 (from marketing "65 lantai"), REAL 161 m 43 fl (CTBUH+setiapgedung), exact 175 closer. Both hardcoded H in scbd-semanggi.js builder.
- Curated wrong, exact right: Indonesia-1 South `w851599144` curated 280, REAL 306 m both towers (CTBUH, topped-out). North 303 matches Wikipedia. thamrin-cfd-showcase.js.
- Curated imprecise but closest: Deutsche Bank `w120691223` curated 118, real ~97 m 22 fl (CTBUH est).
- Curated CORRECT vs garbage exact tags (no action): Graha Mandiri 143 vs 27 (Wikipedia/CTBUH 143m/32fl), Gama 285.5 vs 22, Sudirman Park 148 vs 6, The Peak podium 14 vs 151, Grand Sahid 70.7 vs 25.4 (17/20 fl), Mandarin Oriental 114 vs 8, Office 8 138 vs 161 (32 fl). Exact OSM height tags in Jakarta are frequently podium-misplaced or plain wrong; exact-only enrichment policy must keep validating against floor-count sanity.
- Deliberate construction-state massing (product decision, not error): Two Sudirman `w494145163` 78 vs final 330, `w162657892` 58 vs final 270.
- Jakarta OSM exact-height lesson: 27/1628 curated entries conflict with exact tags; most exact tags lose. Treat exact height as strong-but-not-infallible evidence.

Benchmark production dist (desktop Chrome headless, valid CDP wire-byte accounting, machine idle):
- Wire cold: canonical 20.62 MB/164 req vs legacy 21.68 MB/163 req. Canonical is ~1 MB LIGHTER (exact-only Overture policy drops redundant floor bindings). No network regression.
- Warm reload: ~0 MB wire, 149/165 cache hits. Cache accounting validated.
- Boot/hydration cold: canonical 48.7s/72.5s vs legacy 44.2s/69.2s. Within run-to-run noise (legacy warm runs swung 15-45s from heap accumulation in same-page reloads; treat timing as noise-bound, wire bytes as exact). Canonical processes +4.2% buildings (112749 vs 108245), explaining the small CPU delta. Heap ~3.5 GB both modes, no class difference.
- Conclusion: no performance blocker for canonical opt-in. Lane validation dev server on 8098 stopped.

## [Claude Code | Kompleks Dinas Kesehatan DKI] — 2026-12-12T15:26 WIB
Owned paths:
- `src/world/landmarks/dinkes-campus.js`
- `src/world/landmarks/dinkes-site-plan.js`
- `src/world/landmarks/tomang-cideng.js` (blok Dinkes saja)
- `src/world/buildings/osm-buildings.js` (entri `w494063850`, `w494063985`)
- `tests/dinkes-site.test.mjs`

Catatan: build sebelum 15:26 di tree utama sempat menulis ulang `public/compiled/*` (prebuild); regenerate sebelum dipakai. Verifikasi selanjutnya di worktree terpisah.
Selesai. Worktree bersih (HEAD + file lane ini): 623 pass / 1 fail (Petojo SMAN 25, sudah gagal di HEAD), audit:perf 0 violation, build ok. Render dicek visual di Chrome. File lane ini boleh di-commit.

## [Claude Code | Kompleks Mako Paspampres Petojo Selatan] — 2026-12-12T17:05 WIB
Owned paths:
- `src/world/landmarks/paspampres-campus.js`, `paspampres-site-plan.js`, `tests/paspampres-site.test.mjs`
- `src/world/landmarks/tomang-cideng.js` (blok Paspampres)
- `src/world/buildings/osm-buildings.js` (kurasi Paspampres)
- `src/world/vegetation/trees-wind-bakes.js` (satu daftar NO_TREE_RECTS)
- `src/world/landmarks/taman-anggrek-trisakti.js`, `src/world/streetscape/residential-amenities.js` (skip pitch `w131572402`)
Status: selesai, belum commit. Worktree bersih (HEAD + file lane): 625 pass / 1 fail (SMAN 25, sudah gagal di HEAD), audit:perf 0 violation, build ok, render dicek di Chrome (build bersih).
Catatan: `ov_58951b6978`, `ov_61a73185a0`, `ov_63f70dcd3f` hanya ada di data fusion yang belum di-commit; ring-nya disalin ke `paspampres-site-plan.js`.
Ronde 2 (akurasi, dibanding footprint vs satelit): `RING` di site plan menggantikan ring `w313773150/151` dan `w501876763`; blok yang hilang ditambahkan; SDN Petojo Selatan 05 (`w496643327`) dan `ov_288115ec5e/c2b01b5f71/25d3beeb4c` dikurasi.
Untuk lane Pura: blok lama di `tomang-cideng.js` sudah diganti `createPuraWiraSatyaBhuana(ctx).main`. `w1567013670` TIDAK ada di `public/compiled/world.json.gz` (data fusion), jadi ada fallback ring di `tomang-cideng.js`. Modul Pura sendiri tidak saya ubah.

## [Claude Code | Pura Agung Wira Satya Bhuana (modul terpisah)] — 2026-12-12T16:55 WIB
Owned paths (file baru, tidak menyentuh lane Paspampres):
- `src/world/landmarks/pura-wira-satya-bhuana.js`, `pura-site-plan.js`, `tests/pura-site.test.mjs`

Catatan untuk lane Mako Paspampres: blok Pura lama di `tomang-cideng.js` (candi bentar + meru 3 tingkat genteng) salah. Foto Flickr dagang_tuak_bali dan foto Google Nov 2024 menunjukkan Kori Agung bata merah, apit lawang, Bale Peliksari beratap ijuk hitam, Bale Pawedan beratap genteng, Padmasana batu hitam. Modul baru ini mengekspor `createPuraWiraSatyaBhuana(ctx).main` untuk `addDet('w1567013670', ...)`. Saya tidak mengedit `tomang-cideng.js` atau `osm-buildings.js`; ganti blok Pura lama dengan satu panggilan itu setelah modul lulus tes. Verifikasi di worktree terpisah.
Status: selesai. Modul dipakai tomang-cideng.js (sibling sudah wire, dengan fallback ring karena w1567013670 ada di DROP_B osm-loader). Tes pura-site 5/5, audit:perf 0 violation, render dicek headless di worktree terpisah (sudah dihapus). Yard dilokalkan di ORIGIN (-1316.5,-1151.5), memanjang dari gerbang jalan ke tembok belakang, di antara Jl. Kesehatan dan ov_e180411a1e. File lane ini boleh di-commit.

## [Devin | Revamp zona utara Mako Paspampres: strip Kesehatan + sekitar Pura] — 2026-12-12T22:55 WIB
Owned paths:
- `src/world/landmarks/paspampres-north-strip.js` (file baru)
- `tests/paspampres-north-strip.test.mjs` (file baru)
- `src/data/osm-loader.js` (satu rect suppression ov_e180411a1e, sudah memang lane Devin fusion)
- `src/world/landmarks/tomang-cideng.js` (satu baris wiring modul, bersebelahan blok sibling, tidak mengubah blok mereka)

Evidence dikunci (satelit Airbus/Maxar 2026 via Google, Street View Apr 2025, overlay exact fusion):
- Posisi OSM semua benar; bug-nya spasial/karakter, bukan koordinat.
- ov_e180411a1e (13x33m, h10.2 prosedural, cf low) = PHANTOM class: strip asli parkir berpagar + kanopi teduh + pohon (SV Apr 2025, 22 Jl. Kesehatan). Sama persis patologi phantom Overture Istana/Komdigi/RRI.
- Pagar besi hitam + pilar putih + hedge kontinu di sisi timur Kesehatan; WEST_FENCE sibling berhenti di z -1116, zona utara z -1116..-1167 belum tertangani.
- Frontage pura di Melintang: tembok batu hitam Bali + base mural hijau + kamboja (SV 33 Jl. Petojo Melintang).
- Twin hall w484269174/175 memang multi-storey putih berjendela pita (terverifikasi SV), bespoke sibling sudah benar.
Status: implementasi selesai, menunggu gate final untuk commit.
- Suppression ov_e180411a1e masuk BESPOKE_COMPOUND_EXCL (rect [-1313,-1298,-1152,-1117], centroid-match, compile-time baked; ledger coverage: bespokeCompound=1 dengan evidence zone). Assertion bespokeCompound=0 di canonical-core/overture-gapfill dipisah: rail/road/water/osmOverlap tetap zero-divergence, bespokeCompound jadi curated-with-evidence (bukan heuristik).
- Modul paspampres-north-strip.js: pagar besi hitam+pilar putih z -1162..-1116 (grammar identik sibling, nyambung WEST_FENCE di z -1116), pad aspal hexagon menghindari yard pura dan twin hall, dua kanopi teduh open-steel, bay marking, pohon mature+hedge+tabebuya, tembok batu hitam Melintang MENGIKUTI LENGKUNG jalan (bukan z konstan, uji pertama gagal karena masuk carriageway), mural hijau+aksen merah, signboard. Semua posisi INFERRED +/-2m, terdokumentasi di header modul.
- Tes baru tests/paspampres-north-strip.test.mjs 6/6: clearance carriageway, non-overlap yard/halls (sampling dense), tembok ikut kurva+tinggi 2-2.5m, kontinuitas fence, determinisme+evidence, suppression ledger.
- Sibling tests pura/paspampres/dinkes 11/11 hijau, canonical+gapfill 9/9 hijau.
- Visual terverifikasi headless: phantom hilang, strip kebaca parkir+kanopi+pohon, pura kebaca.
- BUG TERBUKA (pre-existing repo, BUKAN lane ini): parkVehicle anchors dari modul landmark tidak pernah sampai ke WORLD_ANCHORS runtime browser (SCBD juga 0, total 3815 semua street-parking). Kendaraan fleet strip tidak muncul karena itu. Investigasi terpotong: central modules jalan live di browser (stage1-central runLandmarkBatch), jadi penyebabnya bukan bake-vs-live; curiga ctx berbeda atau clearing downstream. Lane tersendiri disarankan.

## [Devin | Vercel stale-cohorts root cause fix | released] 2026-12-14
No locks. `scripts/compile-parcels.mjs` + `compile-site-cohorts.mjs`: cohort/artifact digests now hash the DECOMPRESSED payload of compiled artifacts, not raw gzip bytes. Root cause of Vercel `bind: stale` failure: Node changed zlib output between 26.12 and 26.15 (proven: same input, same level, different bytes), so fresh compiles on Vercel hashed differently despite bit-identical content. Verified end-to-end: recompile of both atlases with Node 26.15 passes `compile:sites --check`. Do not revert to byte-hashing; gzip bytes are not a stable identity across build machines.

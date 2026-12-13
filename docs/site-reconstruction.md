# Site reconstruction v1: Pacific Place, SCBD

The property is the unit of evidence and responsibility. The existing regional
builder is the unit of work. A mapped building, a business and a land parcel
are three different things. The first closed path here is one mixed-use
complex, not an automatic conversion of the rest of Jakarta.

## What the running system actually does

| Stage | Working path | Boundary of the existing system |
| --- | --- | --- |
| Geography | `fuse-osm-pbf.py`, `compile-canonical-core.py`, `fetch-overture-enrichment.py` and `fetch-overture-gapfill.py` feed the legacy and canonical variants. `compile-world.mjs` invokes `compile-parcels.mjs`. | Point-in-polygon or nearest-place enrichment can suggest an occupant, not establish a tenancy. OSM `building:part` parentage is not necessarily business ownership. Do not combine atlas variants into one list. |
| Compact lookup | `parcel-loader.js` reads JKP7, 48 bytes per record plus strings. `solveParcelFrame` consumes front and second edges, party walls, clearances, frontage confidence, public strip, road access, compound and district hints. | A corner and a viable setback do not establish the cadastral edge or a parking entitlement. No space in the row for an arbitrary number of floors, leaseholds or sources. |
| Composition | `parcel-composer.js`, district grammars, `civic-taxonomy.js` and `place-emitter.js` select and emit architecture. `parcel-ledger.js` reserves frontage rectangles and indexes surfaces. | Reservations prevent conflicting placements, not incorrect programs. Seeded trade pools in `pickRukoBrand`, unnamed bank/clinic fallback in `pickCommercialBrand` and optional hotel roof programs in `place-emitter.js` remain legacy hypotheses. Do not promote them into site facts. |
| Identity | `scripts/lib/ownership-index.mjs` scans declared identities and registrations. `realworld-registry.js` owns logo slots, modes, civic matches and hub records. `site-context.js` composes parcel and road/rail context. | A static registration count is not proof of a rendered host. A hub may be incomplete. An atlas slot does not prove a venue, nor does an operator directory prove a sign mount. |
| Generic detail | `facade-modules.js` builds the permanent macro tier (about 840 m). `PlaceStreamer` selects 210 m detail cells and emits on the main thread. `geo-pack.worker.js` packs indexed material buckets, not the original building decisions. | Bounded workers did not bound producer time. A fast drag stopped the producer. A full stationary cache could keep baking candidates unable to beat the replacement margin. Neither defect is fixed by adding workers. |
| Bespoke | `world-streamer.js` predicts South/West tasks. `stage1-south.js` invokes `initScbdSemanggi`, which registers existing `addDet` callbacks. `toolkit.js` batches authored primitives by material and spatial cell, with separate detail tiers. | A 210 m address is not a new landmark build. Large merged batches still submit substantial offscreen geometry. Download, JS evaluation, mesh emission, shader compilation and first upload can all outlive a frame. |
| Residency | `spatial-split.js`, `geometry-cold-store.js`, `city-build-field.js`, the shadow registry and resource scopes own different aspects of visibility. Street furniture has a separate 280 m lazy grid and byte LRU. | A mesh can be indexed but not ready. First arrival includes staged uploads and lighting changes. A settled jitter test alone cannot certify first arrival. |

## Canonical path

1. Preserve the read-only source atlas. Select by source ID and kind, decode
   `q` into world XZ metres (east, south; Y up). Reject ambiguous matches,
   invalid rings or missing records. Upstream fusion owns repair. Site validation
   does not silently repair a different shape or drop a nearby building.
2. Author `sites/pacific-place.json` against `sites/site.schema.json` and
   `sites/site.d.ts`. Keys are unique within the site; use `(site, key)` as
   the external reference. `parent` means immediate containment or ownership.
   Separate typed edges express uses, access, support and branding. A venue
   can occupy multiple spaces. Brand and legal business identities may be
   shared. Do not infer a legal operator from a trading name.
3. Evidence keys carry claim, source, review date, status and confidence.
   A field citation overrides the entity default, not the other way around.
   `verified` is source-supported, `observed` describes directly seen features,
   `inferred` is a model decision, `unknown` has zero confidence. Confidence is
   editorial, not a measured probability. A proposed facility is not an
   observation and is not a v1 production input.
4. `scripts/world-compiler/site-manifest.mjs` validates shape, ancestry,
   references, placements, vertical intervals, supports, envelope overlap,
   service road contact including altitude, sign compatibility and ownership.
   Local zones are multipolygons of `[exterior, ...holes]` with open rings.
   Each compact building row has one exterior. A renamed `mp` piece of a bound
   source blocks compilation until explicitly reconciled. Prefer string
   `heightSource` over the legacy `hs` numeric code. Floor geometry is optional;
   if defined it needs a modelled elevation and slab thickness. Per-structure
   `validateComplexContract` checks clearance and open-air voids. A void
   refers to a zone already cut out of its base slab. Do not replace an
   unknown height by multiplying a level label by a constant.
5. `scripts/compile-sites.mjs` checks the specific kit bindings. The small
   versioned JSON output lives in `src/world/landmarks/pacific-place.site.json`
   and is bundled with South. The evidence dossier and validators stay offline.
   `sites/pacific-place.inputs.json` records independent hashes of the manifest
   and the ten relevant normalized source rows per variant. A matching runtime
   payload need not imply matching atlas geometry. Changes outside the site's
   sources need not rewrite the pack.
6. `registerSitePack` maps all seven source IDs to one pack in the existing
   context. `getBuildingSiteContext(...).site` exposes it when a parcel/frame
   can be resolved. The renderer uses the deck datum, pool polygon, bridge
   origin, island anchors and pylon lettering from the pack. Existing host
   callbacks still own their geometry, materials and picking IDs. The pack's
   three intersecting cells `-10,21`, `-10,22`, `-9,21` are coverage metadata,
   not three dispatches. No second mesh, shader, per-frame graph traversal or
   change to JKP7 is necessary.

## Scope of the evidence

See [the architectural dossier](research/scbd-pacific-place.md) and the
individual claim URLs in the [manifest](../sites/pacific-place.json).
The mapped retail footprint `w125583159` is not the property boundary.
`boundary: null` deliberately skips cadastral containment. Mapped twin
residences are independent `b` rows in legacy but `p` rows under the mall in
canonical. `ownPacificResidence` preserves individual selection. The atlas
estimate of 152 m for the north tower loses to the tower-specific 190 m
record. Modeled elevations, including the 30.38 m deck and its 1.08 m cap,
are not survey data. The support envelope is the host plan, not a BIM model.

The architect describes below-grade parking. This does not locate a ramp.
West and east arrivals intersect separate service ways, not a simulated
accessible route all the way to a tenant. The north footway `w1244589749`
has a canonical datum of -3.5 m. Its plan alignment is not an entrance
connection. Mall level 6 (CGV) and hotel level 6 (PA.SO.LA) are different
spaces. Unknown level elevations stay null. H&M level 1 access via the east
lobby does not place the modeled west sign at a surveyed shop entrance.

| Asset contract | Mount and limits |
| --- | --- |
| Existing bespoke SCBD kit | Seven source IDs and curated silhouette tops; no generic shell substitution. |
| `channel.v1` | Host structure, verified venue on that host, registry slot and 3D letter mode, bounded mount elevation. Placement inferred. |
| `pp.basin.v1` | Observed residential facility on a supported outdoor roof zone. Authored construction follows one exterior. No hole erasure. |
| `pp.planter.v1` | 3.68 x 2.42 m island footprint inside that zone, nonoverlapping `ParcelOccupancyLedger` reservation. Existing roof tree intake, not a second planting pass. |

These are compatibility contracts, not a general asset catalog. The pilot
has 38 entities and 16 explicit edges plus parent links. Not every existing
curated prop, roof or tenant was retroactively verified. Empty roof lists
mean no declared v1 program, not an assertion of bare roofs. Descriptive
edges such as `faces` do not prove sight lines. Network nodes are references
to existing infrastructure, not a parallel routing engine.

## Migration and rejection

From the project root with installed dependencies:

```sh
npm run compile:world
node scripts/compile-world.mjs --canonical
npm run compile:sites
node scripts/compile-sites.mjs --check
node --test tests/site-manifest.test.mjs tests/scbd-pacific-place.test.mjs tests/site-streaming.test.mjs
npm run check
```

Use both source variants for release. With only the default atlas the CLI
can validate that atlas alone and keeps any previous canonical receipt;
`canonical: null` in CLI output means **not checked**. The dual-atlas tests
require both files. `predev` and `prebuild` reject stale checked inputs.
Inspect reconciliation output before accepting a new receipt. The compiler
reports the site, offending entity, source and stage for rejected records.
Review changes to the manifest, generated pack, receipt and kit together.
Roll back as one unit; do not remove the curated host reservations or
regenerate the raw datasets to work around a rejection.

For another site, inspect `who-owns.mjs` and `inspect-zone.mjs`, sample the
district and typology, then document only site-specific observations. Reuse
the graph and add a tested adapter for the owning regional task. Do not copy
Pacific Place's mount IDs into another kit. Require an explicit ownership
handoff before suppressing any existing generic shell. Unknown tenant,
roof or access data produces no new sign, amenity or access geometry.
Regression-test source conflicts, slabs, voids, overlaps, access heights,
clearances, disposal and visibility at the actual authoring boundary.

Next validation set, not shipped: a standalone minimarket, independent
multi-floor venue, hotel with documented vertical amenities and a residential
block. Block wider rollout on unsupported identities, duplicate owners,
arrival instability, uncontrolled memory growth or frame-time regressions.
See [the measurement record](perf/site-pilot.md). Do not extrapolate this one
South kit to a city-scale generic site streamer.

## Automatic low-rise sites

Use `sites/cohorts.json` for rollout windows and `site-frontage.js` for
compatible assemblies. There is no list of hand-selected houses. The compiler
joins every building to the correct JKP7 ordinal in **each** atlas. It routes
known identities, curated or bespoke shells, parts, compounds, ambiguous
geometry and conflicting use away from this pilot. A group can set a common
bay pitch across cells without asserting common land ownership. Detached
houses, rows, clusters, estates, commercial frontages and ruko strips share
the same attachment and exclusion rules.

```sh
node scripts/inspect-zone.mjs --id w492938087 --json
node scripts/compile-site-cohorts.mjs --queue
node scripts/compile-site-cohorts.mjs --queue --canonical
npm run compile:sites
node scripts/compile-sites.mjs --check
npm run check
```

The queue streams one JSON record per joined shell, then pilot rejections
with site, entity, stage and source. Filter by district, `street.roadId`,
role and confidence. Compare the two `docs/site-cohorts*.json` reports,
not the sum of their counts. `sites/cohorts.samples.json` contains one
generated legacy manifest per type. Never edit generated mounts or samples.
An atlas or parcel hash change requires regeneration. `?cohorts=0` disables
the pilot without switching the rest of the renderer.

### Reading a frontage

`road.frontage` in the context and inspector is a **faces** hypothesis.
`road.name` in the context and `streetName` in the inspector are JKP7
labels, not proof of which way is in front. The nearest road to a centroid
may be behind the building. The query projects from the oriented wall,
includes footways, rejects the back half-plane, checks the street tangent,
grade and wall normal, then uses the stricter of mapped and JKP7 clearances.
It does not search through a blocking street for a more convenient driveway.
`availableDepthM` is a midpoint upper bound after the public strip and edge
gap, not a property boundary. `vehicle-capable` describes the street, not
a curb cut or parking entitlement. `no-setback` has a matched road but no
usable depth. Unknown data does not license a claim.

Example, atlas review 2026-12-13: [w492938087](https://www.openstreetmap.org/way/492938087)
is an unnamed commercial shell on the left of
[w18081033](https://www.openstreetmap.org/way/18081033) in way direction.
The model reserves 2.1 m of public strip, leaves at most 8.55 m at the
midpoint and fits an 8.52 m approach. The sheltered threshold ends at
2.10 m; only a door-width path continues toward the walk. In contrast,
[w492958427](https://www.openstreetmap.org/way/492958427) faces the left of
[w35309653](https://www.openstreetmap.org/way/35309653), a 1 m lane in
the atlas. No car access is inferred. The local civic override also vetoes
the proposed shop. Neither example establishes a tenant, driveway, garden,
parking space, rooftop use or legal lot. The backyard flag in JKP7 is a
model hint, not an observed pool.

### Expanding coverage

Choose a block by compatible frontage density and contrasting access,
then extend `windows` with half-open XZ metre bounds. Keep a holdout
with difficult corners or narrow lanes. The compiler checks end clearances,
the whole frontage rectangle against roads and side-street walks, neighboring
footprints and prior claims. It validates a temporary site manifest before
packing `[role,edge,widthCm,depthCm,x,z,pitchCm,roadId,accessCode]`.
Depth is the reservation, not the canopy projection. An extended path
requires a modeled public strip and a clear envelope to within 0.5 m of
the usable limit. Otherwise the compiler tries just the threshold. No
curb cut, public paving, route graph edge or vehicle is added.
The source midpoint and wall length bind identity. The final inset wall
anchors the kit. A second check uses live road geometry and the cell's
parcel ledger before emission. A changed use, road, access, competing owner
or occupied space must not cause a second frontage to be built. Review
compiler rejections and runtime vetoes separately.

Keep distinctive sites on the evidence-backed manifest path. The cohort
does not reconstruct a shared courtyard, discover actual doors or prove
an uninterrupted pedestrian route. Do not expand until runtime vetoes,
paired views and first-arrival budgets in the
[pilot report](perf/site-pilot.md) have been reviewed.

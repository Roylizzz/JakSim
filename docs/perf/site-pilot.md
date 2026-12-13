# Pacific Place site pilot: frame pacing and release decision

13 December 2026, Apple M4, Chrome 158.0.8127.108 headless, Metal,
1280 x 800 drawing buffer, DPR 1, MSAA 2, TAA off, production Vite build.
Working tree based on `af1666f`, not a clean checkout. No manual reduction
in quality. The application's adaptive quality remained enabled. This is
submitted frame rate, not a display presentation or GPU completion trace.

**Hold regional expansion.** Site compilation, residency and picking identity
are separate checks from visual stability. The 16.67 ms frame target is not
met consistently. The first arrival, the overview and a cold world switch
remain expensive. Site metadata is not the main measured cost.

## Replay

Run in order with no other browser workload. The first command rebuilds the
default atlas where needed, checks the site receipt, tests and builds. The
second replaces the two curated candidate images. The other runs use the
existing engine benchmark scenarios.

```sh
npm run check
node scripts/e2e/site-pan.mjs dist docs/screenshots/site-pp-after.jpg repeat sweep verify
node scripts/e2e/site-pan.mjs dist motion
node scripts/e2e/site-pan.mjs dist soak_all
node scripts/e2e/site-pan.mjs dist auto
```

The site path is orthographic, zoom 4.5, yaw 0.785 radians, clear at 14:00.
Wait for region residency, 16 s for the initial shot, then 6 s per region.
One lap samples 300 composer submissions, X offset `420 sin(a)` and Z offset
`115 sin(2a)` over one turn. The origin is (-1955,4551) in SCBD and
(-1718,-1727) in Tomang/Cideng. One starting submission accounts for the
301 streamer updates. Screenshots, the inventory walk and the pixel probe
are outside the frame timer. The initial callback-based baseline and a
timed-out screenshot attempt are excluded.

## Final site laps

17:09 production build `landmarks-south-Ber2CrJ5` / `city-world-CRo6JsCE`.
One headless Chrome process observed during this run. The engine reported
32.055 s to hydration. Both regions already reported resident at the start
of their timed laps. Residency does not imply all surrounding cells are warm.

| Scene / lap | FPS | Frame p50 / p95 / p99 / max, ms | Place p95 / max, ms | >20 / >33.34 ms | Builds / drops |
| --- | ---: | --- | --- | --- | --- |
| SCBD 1 | 34.64 | 22.1 / 40.5 / 373.4 / 559.1 | 1.9 / 2.9 | 186 / 24 | 20 / 0 |
| SCBD 2 | 43.33 | 21.4 / 32.5 / 82.2 / 297.3 | 1.6 / 2.8 | 191 / 8 | 19 / 0 |
| West 1 | 52.17 | 18.3 / 28.4 / 39.2 / 61.6 | 2.8 / 5.3 | 103 / 8 | 18 / 0 |
| West 2 | 52.17 | 18.9 / 25.9 / 30.6 / 60.9 | 2.7 / 3.4 | 114 / 2 | 20 / 0 |

End snapshots, not averages. CPU and GPU columns come from the last periodic
performance sample, calls/triangles and resource counts from the end inventory.
Heap is sampled independently and varies with garbage collection.

| Scene / lap | CPU / GPU ms | Calls / triangles | Geometries / textures / programs | Heap MiB |
| --- | --- | --- | --- | ---: |
| SCBD 1 | 10.6 / 16.0 | 681 / 4,661,140 | 4509 / 87 / 230 | 3663 |
| SCBD 2 | 24.3 / 15.6 | 684 / 4,690,437 | 4513 / 87 / 232 | 1282 |
| West 1 | 7.8 / 14.0 | 510 / 4,159,020 | 5282 / 89 / 235 | 2764 |
| West 2 | 6.8 / 14.3 | 508 / 4,165,302 | 5282 / 89 / 235 | 3018 |

All four laps: 18/18 place cells, two workers, 13 inventoried render targets
(111.98 MiB), no loop faults or context loss. At the initial SCBD pose
the eight visible detail cells accounted for 42 calls and 66,093 triangles.
The final 559.1 ms peak cannot be explained by the 2.9 ms maximum inside
`PlaceStreamer.update`. Worker callbacks, first upload, shader compilation,
other regional tasks and GC are not timed by that wrapper. Capture a correlated
main-thread and GPU trace of the first SCBD lap before choosing a remedy.
Do not cut facade geometry on the assumption that the site graph caused it.

Browser checks: one shared site object across seven host IDs, world mode
round trip with aircraft, pedestrians and detail visibility restored.
The HUD and streamer shared the same anchor object: 5,146 parked entries,
2,229 `parkVehicle` keys, 312 entries in the SCBD sample box. This does not
reproduce an earlier missing-anchor report, but does not confirm each fleet
vehicle was drawn. No new Pacific Place surface parking was invented.

## Earlier matched path, not a causal FPS estimate

Control and candidate were built at 16:52, before the subsequent shadow
registry, shared budget and pool joint fixes. The two runs used the same
camera path. Scene readiness was not identical: SCBD ended with 133 vs
1,588 Stage 1 trees added, and the West run also differed in culled trees.
Do not treat the percentages as an isolated streamer speedup. These were
temporary comparison builds, not commits.

| Scene / build | FPS | Frame p50 / p95 / p99 / max, ms | Place update p95 / max, ms | Total place ms | Frames >33.34 ms |
| --- | ---: | --- | --- | ---: | ---: |
| SCBD control | 30.75 | 25.6 / 62.3 / 168.3 / 560.8 | 4.5 / 21.5 | 193.1 | 79 |
| SCBD candidate | 32.34 | 23.3 / 47.1 / 383.1 / 598.0 | 2.0 / 3.6 | 125.0 | 49 |
| West control | 36.59 | 24.4 / 55.7 / 79.8 / 130.2 | 12.0 / 27.8 | 807.3 | 62 |
| West candidate | 52.46 | 18.8 / 26.6 / 29.6 / 31.5 | 2.8 / 3.7 | 318.1 | 0 |

SCBD p99 **regressed** here. The whole frame can still stall for hundreds
of milliseconds while the place update takes single-digit milliseconds.
The deterministic unit reproduction is stronger evidence for scheduling:
the stationary four-cell worker fixture now fills and stops; a delayed final
reply reserves the last slot. A stale completion cannot publish or release
a newer request after reindexing. The control previously dispatched 100 jobs
in 100 stationary ticks and dropped 95 results.

## Companion diagnostics

These use `landmarks-south-DNzBZUaY` / `city-world-2Y8mOcvi` at 17:01.
They predate the final stale worker reservation and shared sign material
fixes. The 300-frame site run returned 33.58 FPS SCBD, p95 49.1 ms,
p99 367.0 ms, max 522.9 ms, and 52.75 FPS West, p95 28.1 ms, p99 36.2 ms,
max 80.1 ms. Both ended with 18 cells, two workers, no context loss,
zero loop faults and zero dropped jobs during the lap.

The motion probe is **not** Pacific Place. It pans from Monas, then samples
a 480 x 160 crop at (-985,2512), zoom 3, with actors frozen and streaming
still live. A second Chrome process overlapped this probe, so its FPS is
not a performance baseline. At 1.8 s after arrival the stationary pair had
17,795 pixels with mean absolute channel error over 48. After another
3.2 s the stationary pair matched exactly, all aligned 2 px moves had
zero such spikes, mean absolute channel error at most 0.355/255. This
distinguishes a settling problem from persistent shimmer in that crop.
It does not establish the cause of each change or prove every pan stable.
The sampled static draw had 1,252,051 triangles in 141 `archSolidMerged`
calls, 393,312 in vehicles and 287,756 in `tree3LF`.

`auto` on the same build reported Monas 33.2 FPS, overview 24.2 FPS
(1,321 calls, 7,614,529 triangles in the last measured frame), street
50.8 FPS, pan/zoom 49.3 FPS and perspective 32.0 FPS. No loop faults
in these scenarios. GPU timer readings can lag these short scenarios.
Do not sum shadow, post and total GPU samples.

Five World B cycles: worst transition gap 1,735.4 ms. Compared to initial
inventory, after disposal +172 geometries, -2 textures, +60 programs,
+414.4 MiB JS heap. Concurrent hydration and caches were not isolated.
This neither proves a leak nor clears memory stability. Sixteen resizes
then added zero geometries, textures or render-target bytes, zero loop faults.
Repeat after warmup with equal residency before claiming lifecycle parity.

## Visual records

[Streaming control](../screenshots/site-pp-before.jpg) and
[candidate](../screenshots/site-pp-after.jpg) are same-pose comparisons
of a pre-existing authored complex. They are not a generic extrusion versus
a newly built mall. The bright roof clips some detail in direct sun.
The updated kit also has a pre-merge audit of its 24 pool parts on the
30.38 m support datum. Four coincident tread overlaps and two near-water
conflicts were resolved geometrically, not with a shader depth offset.
That audit does not certify every part of every SCBD building.

[Twelve views](../screenshots/site-pp-views.jpg), read left to right:
plan preset, NE and SW obliques; north, east and south approaches; west
approach, upward from the residential deck, pool from above; clay, wire
and normals. The four approaches use a test-only 2.1 m camera because
the live diorama presets retain their elevated pitch. The deck views also
use explicit poses. No product camera changes are required for inspection.

The twin shafts, gap and central dome read without facade colors. The
north entrance has an open bay below the canopy and the L-shaped pool
turns past the east tower. At street height the southern entrance is dark
and partially obscured by planting. The two side lobby signs have posts
in the direct sightline. Clay removes textures, not physical letter meshes.
These are inspection results, not proof of reference-level correspondence:
no current matched street photographs or survey were available. The
live browser sweep used the default atlas; the alternate atlas was
compiled and geometry-tested, not visually compared.

## Three-block frontage pilot, 13 December 2026

Production `city-world-e898DsVb`, M4, Chrome 158.0.8127.108 headless
Metal, 1280 x 800, DPR 1, MSAA 2, TAA off, adaptive quality on. Same
working tree and build for the three variants. Replay serially:

```sh
node scripts/e2e/site-pan.mjs dist cohorts control
node scripts/e2e/site-pan.mjs dist cohorts
node scripts/e2e/site-pan.mjs dist cohorts canonical
```

Hour 10, weather mode 1, orthographic zoom 8, pan amplitudes 125/70 m,
300 completed composer submissions per lap. Arrival starts on a camera
jump after boot hydration, not a cold app boot. First submission latency
is separate from the following 300 intervals. Repeat starts six seconds
after arrival lap completion. Each pair below is arrival / repeat. No
display presentation timing or GPU completion is implied.

| Build / center | First submit ms | FPS | Frame p95 ms | Worst ms | Place update p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Control Biak | 306.5 | 43.11 / 48.11 | 40.2 / 42.2 | 363.5 / 75 | 3.4 / 1.7 |
| Control Mesjid | 68.4 | 12.02 / 59.97 | 258.2 / 21.8 | 5168.2 / 26.1 | 2.4 / 0.1 |
| Control Kemanggisan | 37.1 | 30.11 / 60.02 | 116.8 / 20.2 | 1034.6 / 26.2 | 2.8 / 0.1 |
| Legacy Biak | 436 | 37.00 / 53.08 | 53.1 / 34.2 | 376.9 / 56.6 | 5.1 / 2 |
| Legacy Mesjid | 119.8 | 4.81 / 34.19 | 488.8 / 51.3 | 15084.3 / 968.9 | 8.7 / 0.9 |
| Legacy Kemanggisan | 78 | 25.79 / 60.01 | 125.2 / 20 | 1121.9 / 21.7 | 2.3 / 0.1 |
| Canonical Biak | 289.3 | 48.55 / 60.06 | 25.2 / 24.5 | 293 / 32.2 | 2 / 0.3 |
| Canonical Mesjid | 52.1 | 12.10 / 59.99 | 237.8 / 20.2 | 6359.5 / 23.7 | 1.6 / 0.1 |
| Canonical Kemanggisan | 24.1 | 32.07 / 59.97 | 115.6 / 19.9 | 830.9 / 20.9 | 2.5 / 0.1 |

Across the 5,400 reported intervals: two packing workers, 18 active
cells at lap ends, zero loop faults, stale drops or context losses.
End samples (not peaks): 352 to 503 draws, 2.32 to 3.30 M triangles,
3,626 to 5,175 geometries, 64 to 72 textures, 222 to 253 programs, 13
render targets (~112 MB), JS heap 1,765 to 4,012 MiB and adaptive GPU
estimate 10.26 to 28.57 ms. No soak or memory stability claim.

**Hold expansion.** An unrelated headless renderer overlapped both
legacy pilot attempts despite starting the retry with no other Chrome
running. The table uses the retry, not the faster lap per region. The
earlier legacy Mesjid arrival was 3.63 FPS, max 8582 ms. These results
cannot isolate the marginal cost of frontage. The control also stalls
for seconds. Total measured place update time across the retry Mesjid
arrival was 788.1 ms, less than one worst interval. Trace regional work,
main-thread stalls and GPU waits separately before attributing the gap.

| Atlas | Records | Form candidates | In windows | Compiled | Bound and emitted | Extended paths emitted |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Legacy | 108244 | 24237 | 133 | 117 | 87 | 46 |
| Canonical | 112748 | 25141 | 141 | 124 | 93 | 48 |

Legacy emits 14 wide, 12 strip, 18 estate, 10 house, 8 row and 25 cluster.
Canonical emits 14, 13, 20, 14, 8 and 24 respectively. In each atlas,
28 commercial proposals meet institutional shells. Two legacy estate
proposals and three canonical residential proposals meet ruko shells.
These keep their existing renderer. No missing or duplicate indexed hosts,
no failed fits among bound hosts, zero bindings in control. The counts
are cumulative emission observations, not simultaneous visible meshes.

Visually inspected [control](../screenshots/site-cohorts-before.jpg)
and [pilot](../screenshots/site-cohorts-after.jpg), legacy only. Left to
right: Biak / Petojo Selatan VII (-2009,-1637), Mesjid (-2399,2406),
Kemanggisan Utama (-4278,677). Zoom 10 above and 24 below. The first
strip loses speculative fascia and rooftop clutter; narrow paths are
visible through the green setback. House thresholds are shaded. The
wide gray Kemanggisan forecourt remains visually sparse and the approach
is difficult to distinguish from the existing surface. Quad geometry
and emission tests do not establish pixel visibility, cadastral ownership
or pedestrian connectivity. Canonical rendered and counted, not visually
compared. Neither atlas was compared with current street photography.

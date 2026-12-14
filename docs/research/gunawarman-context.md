# Gunawarman: connected restaurant frontages

Checked 14 December 2026 (Jakarta). This is an incremental pass on the
[Senopati approach](gunawarman-north.md), [southern street](gunawarman-south.md),
[corners](gunawarman-corners.md), [side streets](gunawarman-side.md) and
[public walk](gunawarman-streets.md). These are modeled parcel approaches,
not surveyed title boundaries. A business match does not verify a door,
parking count, sign position, curb cut or facade measurement.

## What changed

The four local builders now own 76 distinct footprints: 13 north, 29 south,
26 side and 8 corner. Seven of these were not owned by these builders before:
w528351519, w528351548, w528351547, w528332401, w393320621, w393320622 and
w498229925. One of those seven, w528351547, is deliberately not assigned a
retail identity. Count addresses separately from tenants: e.g. Houma and
Cantinero share No. 21, and Helen's and Captain Livehouse share No. 44.
Not every occupied footprint is an F&B tenant. This is not an exhaustive
inventory of all establishments in Kebayoran Baru.

There are 39 explicitly enabled frontages. A frontage supplies a facade frame,
the local point of entry (or stair landing), the actual point at the public
walk, occupied rectangles, and empty support rectangles on authored paving.
Its operator and architectural program determine eligible families. An
unresolved tenant is not a license to place a sign. A bakery pickup window
does not imply a dining terrace. A brand or tenant ID in relief is modeled
lettering, not an assertion that its exact wordmark has been reproduced.

## Placement contract

- The ordinary site context infers an edge from the compiled parcel. These
  curated buildings already have an explicit door and approach. Choosing
  the nearest side of the whole footprint again would, for example, split
  the pedestrian route and car access at FLOR, or move a corner entrance
  onto the postal street. Use those authored anchors in local metres, with
  positive v facing the approach, and query the current RoadCorridorIntel
  at the landing. Missing, displaced, reversed or highway approaches skip
  the additional assembly. It never replaces the authored host.
- Keep the direct door-to-walk segment clear using a 0.75 m margin per side.
  Only a flush entry mat can be on it. The test is continuous, not a handful
  of evenly spaced probes. This is an item-placement buffer, **not** a claim
  that every existing gate has 1.5 m of surveyed or wheelchair-safe clearance.
- For each supported rectangle, try families in order, then at most 25
  deterministic positions per family. The full oriented footprint must
  clear mapped road segments, service lanes, footways and the conservative
  sidewalk strip. ParcelOccupancyLedger reserves existing objects and
  previously accepted assemblies with 12 cm separation. Parking additionally
  requires a declared driveway and a mapped drivable approach. Markings and
  stops alone never create a moving car or a new traffic connection.
- Author details under the existing feature ID. Reuse materials and route
  shrubs through the district's native vegetation submissions. Planning
  happens during parcel construction, never in the frame loop. No edits to
  the underlying OSM extract and no extra fetch at runtime.

## What remains uncertain

- The data association for Yakiniku Jumbo conflicts across sources.
  [Chope](https://www.chope.co/jakarta-restaurants/restaurant/yakiniku-jumbo-gunawarman-senopati)
  lists Daksa I No. 11. Its [directions](https://www.google.com/maps/search/?api=1&query=-6.2347303,106.8071701&query_place_id=ChIJyY5zCmPxaS4RR4w16LtwM9o)
  put the point inside the small footprint ov_95a3299be9, north of Daksa I.
  [EatOut](https://eatout.id/tempat/yakiniku-jumbo-gunawarman-senopati)
  gives a different point farther east. Overture ties it to w528351537,
  across the street to the south. The [architect's photographs](https://www.nomurakougei.co.jp/en/achievements/page/yakiniku-jumbo-indonesia/)
  establish a screened facade, not a matching parcel extent. No new signed
  building for that restaurant without a stronger match.
- A street-address scan excludes parcels whose actual approach is on another
  street. Conversely a rectangular scan includes unrelated homes, service
  sheds and neighboring arterials. Neither count is an F&B coverage ratio.
  Field verification and a full Street View survey are outstanding.

## Reproduction and limits

Run `node --test tests/gunawarman-context-*.test.mjs` for the solver, geometry
and integration checks. `GUNAWARMAN_REPORT=1 node --test tests/gunawarman-context-atlas.test.mjs`
prints each enabled approach and its resolved road. For street and host
tests use `node --test tests/gunawarman-*.test.mjs`.

Both runtime atlases selected the same 102 assembled objects across 39
approaches: 35 entry mats, 16 welcome desks, 16 menu stands, 19 planted
beds, 9 two-seat dining sets, 6 tenant pylons and 1 marked parking bay.
This includes refitting existing details; it is not a net increase of 102
businesses, vehicles or buildings. The kernel declined 7 candidates
(5 occupied, 1 access corridor, 1 too small). Host-authored elements,
including separate relief letters and other parking, are outside this count.
The context assemblies cost 13,612 source triangles across the four builders,
excluding streamed foliage, not a measured GPU time.

For each assembled item, nine points are tested against upward-facing
triangles of the actual host surfaces, excluding the assembly's own base.
918 support samples per map passed. That check caught a floating mat at
Toby's before the entrance path was adjusted. Sampling is not a proof of
all possible mesh intersections or accuracy of unobserved surfaces.


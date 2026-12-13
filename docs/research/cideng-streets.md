# Cideng: road ownership and evidence

The supplied 527×531 view is centred on Cideng (approximately world XZ −1938,−1239).
Primary axes: Tomang Raya – Kyai Caringin – Balikpapan Raya – Suryopranoto across the
view, paired Cideng Barat/Timur alongside the canal, and the Biak approach.
North is clipped by the atlas at z = −1985. This is a view, not a kelurahan boundary.
Rebuild the TSV with `node scripts/index-cideng-streets.mjs --inventory`. Each of
the 1,015 records is an OSM way with a vertex in this approximate crop and a fusion
match, not a separate street. An empty surface is unknown. Width and lanes are
the atlas inputs, not physical survey measurements. Geometry and material labels:
[OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL,
local fusion extract dated 2026-12-08. Inspect an original way by replacing NNN
in https://www.openstreetmap.org/way/NNN with the numeric ID in column 1.

## Observed versus inferred

- [Cideng Barat, Signora, Apr 2025](https://www.google.com/maps/@?api=1&map_action=pano&pano=J33tYzAEZg1z_fHxRxGFzQ&heading=257):
  intermittent green cycle panels with white dashed edge, black/white kerb and
  brick-red paving. [Tarakan](https://www.google.com/maps/@?api=1&map_action=pano&pano=y5xqG9qg3YLu7PHVmrFFUg&heading=166)
  shows green markings by hospital gates. Use existing positive-normal side only;
  pattern, length, wear and green coverage are representative, not a continuous
  protected cycle route. Oblique RSUD drives w1486173080/81 meet the kerb near
  37/71 m along w28225256, not their centreline nodes at 30/76 m.
- [Cideng Timur at Lynt](https://www.google.com/maps/@?api=1&map_action=pano&pano=AHOsj88011OvUqu0oF_LBg&heading=82&pitch=8):
  red pavers, yellow guiding strip and a stall apron. [Bina Marga bulletin p26](https://binamarga.jakarta.go.id/uploads/buletin/Buletin%20DBM%20%28Edisi%2014%20-%20September%202025%29.pdf#page=26)
  records Cideng Barat tactile work. Positive (landward) sidewalk treatment is
  interpolated within five sections; no new slab. Bank/hotel driveways
  w1486173568/69/73 and service w674366437 need an opening only on their side.
- [Balikpapan](https://www.google.com/maps/@?api=1&map_action=pano&pano=ty5g1qdNfa-d1Z41gBhDpw&heading=263)
  has mapped zebras; keep native geometry, railings and BRT. [Siantar](https://www.google.com/maps/@?api=1&map_action=pano&pano=R-_-NcRo-ZzSfXH14tUVOA&heading=125)
  runs under an overhead connector, not a tunnel. No guessed ramps, islands or signal heads.
- [Kyai Caringin approach](https://www.google.com/maps/@?api=1&map_action=pano&pano=iA0PkRw-HyFWsfQBTkqVUw&heading=95)
  appears to have two general lanes plus cycle markings alongside separated BRT.
  **Unresolved:** w28225256 (10.1 m canonical) still models 3 traffic lanes.
  Do not just change paint or tags: traffic independently infers 3 lanes from width.
  In contrast the explicit subset of 4–6 m one-way sections carrying three lanes
  would place centres 1.33–2 m apart. They are constrained to 1–2 usable lanes
  at runtime without changing route, width, directions or levels. This is a
  space constraint, not a lane census. Both canal bridge layers survive.
- Zebra nodes n13623561694 and n13623561693 at Tanah Abang II and n13635187340
  on Tomang Raya have explicit crossing:markings=zebra but no compiled crossing way.
  Insert only when the exact grade, width and interior vertex still agree and no
  earlier crossing is nearby. Native clipping and NPC anchors remain the owner.
- Concrete, pavers and unpaved are opt-in on locally tagged ways. Within this set
  narrow single-lane shared/service streets avoid full road striping; otherwise
  no-mark suppression follows lane_markings=no. Surface colour and joint spacing
  are art direction. The main road shader decodes ROADCLS before using legacy flags.
- Shared corners lost at different fillet sampling densities include Tarakan,
  Delima, Tomang Pulo, Binatu, Taman Batang Hari and Ampasit. Split only the fillet
  calculation at exact same-level paired vertices; no synthetic graph link.
  `node --test tests/cideng-network.test.mjs` follows the production road builder
  to its crossing flush on both extracts and both sample densities, checks shared
  half-metre vertex keys, material tags, crossing anchors and kerb clipping.
  This test does not claim on-device rendering, route time or frame-rate validation.

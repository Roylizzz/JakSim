# Istora Mandiri | Sudirman public approach to SCBD

The old generic pavilion at XZ (−2392,4476) sat by the GBK bus stops,
roughly 277 m from the nearest Istora entry. It did not connect to the
station walking spurs. The corrected portals start at mapped OSM nodes
and extend **away** from their approach, leaving the through-walk intact.

| Access | OSM node | Spur | Open at X/Z |
|---|---|---|---|
| A | n10121357663 | w1263553288 | −2172.44,4307.39 |
| B | n10121357658 | w1263553286 | −2105.25,4263.91 |
| A–B lift | n10121357659 | w1263553287 | −2142.70,4287.66 |
| C | n10121357662 | w1263520678 | −2141.19,4354.79 |
| D | n10121357661 | w1263520676 | −2006.07,4258.96 |
| C–D lift | n10121357660 | w1263520677 | −2110.25,4335.83 |

* [OSM A](https://www.openstreetmap.org/node/10121357663) and the other
  five nodes in the repository's `public/data/osm-fusion.json.gz` give
  reference letters, lift type, operator/access tags and positions. The
  browser does not fetch this large file. Each already-compiled walking
  spur must still end at the point in both atlas variants. Missing or
  moved spurs cannot reserve unrelated ground.
* [North pavement, 26 Aug 2023](https://commons.wikimedia.org/wiki/File:Istora_Mandiri_MRT_Station_Entrance.jpg)
  shows the folded silver eaves, dark recessed glazing, vent grille,
  clear paved strip, shade and stainless hoops. These guide the shared
  construction language, not a claim that every entrance is identical.
* [MRT Jakarta, 2022](https://landingpage-dev.jakartamrt.co.id/id/info-terkini/stasiun-istora-mandiri-sediakan-akses-sepeda-nonlipat)
  confirms access for nonfolding cycles. [Liputan6, 2019](https://www.liputan6.com/photo/read/4133686/foto-tempat-parkir-sepeda-di-stasiun-mrt-sepi-peminat)
  documents station bike parking. The four-hoop shoulder by A, planting
  rhythm and native mahoni proxy are proposed placements, not an audited
  inventory. No additional shelters, cabinets or arbitrary ad boards.
* Modelled depths, clear widths and visible stair heads are estimates
  within the available corridor. Neither the underground concourse nor
  any terrain cut is simulated. The C portal and CD lift face the footway
  beside the exchange, not the private forecourt. Retain a break in
  automatic GBK furnishings and tree scatter across doors and lift aprons.

Run `node --test tests/istora-arrival.test.mjs` to rebuild the envelopes
against raw and filleted ground lines. Inspect A through the AB lift at
(−2156,4298), C through the CD lift at (−2125,4346), and D by Northway at
(−2009,4262). Apertures and lift doors should face their walking spurs.

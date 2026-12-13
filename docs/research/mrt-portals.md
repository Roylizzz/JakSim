# MRT Jakarta underground portals | Bundaran HI to Senayan

Istora Mandiri keeps its curated approach (`istora-arrival.md`). The other
five underground stations now use the same stair head and lift kiosk
(`placeMrtPortals` in `src/world/streetscape/istora-arrival.js`), placed by
`src/world/streetscape/mrt-portals-plan.js` and mounted by the central
task `mrtPortals` (`mrt-portals.js`).

## Evidence

| Item | Source | Status |
|---|---|---|
| Threshold position, entrance letter | OSM `railway=subway_entrance` nodes in `public/data/osm-fusion.json.gz` | VERIFIED (data) |
| Lift position | OSM `highway=elevator`, `wheelchair=designated` | VERIFIED (data) |
| Walking direction | Connector way ending on the node (footway: portal extends past it; steps: portal lies along the flight) | INFERRED |
| Direction at Bundaran HI A, B, D, E, F, lift | No connector; drive-corridor tangent, descending toward the station centre | INFERRED |
| Stair head form, fascia order, materials | Istora photographs (see `istora-arrival.md`) applied as a shared typology | INFERRED, not a per-door survey |
| Station codes 08, 10, 11, 12, 13 | Sequence from MRT Jakarta route numbering that gives Istora M 09 (AR 2024 p.100) | INFERRED |
| Depth 12.5 m stairs, 3.1 m lifts | Istora estimates; shortened only when the corridor forces it | PROPOSED |

The underground concourse and terrain cut are not modelled.

## Removed placeholders

These pavilions were not on any mapped entrance and are gone:

* `senayan-gbk-dpr.js` block B: two pavilions near Bundaran Senayan,
  about 250 to 300 m from the Senayan Mastercard entrances.
* `jaksel-env-details.js` block 3: one Senayan pavilion (about 140 m
  off) and one Benhil pavilion (about 350 m off).
* `sudirman-mid-corridor.js` block B: two Setiabudi canopies, 20 to 30 m off B and D.
* `transit-decor.js`: four Bundaran HI pavilions at z 1066 to 1142, north of every mapped entrance.
* `dukuh-atas-kota-bni.js` 12B: generic pavilions on the A/D roofs. The
  roofs (w494142767, w494142758) now belong to `MRT_PORTAL_SHELL_CURATION`.

## Owned shells

Small mapped structures that are the entrance or lift itself are owned
so the generic extruder does not stack a box on the stair well:
Dukuh Atas roofs A to E and two lift shafts (OSM), plus Overture 4.2 m
kiosks over the Senayan and Setiabudi lifts and Bundaran HI A.
`MRT_PORTAL_SHELL_HOSTS` ties each shell to its node; the test checks the
distance. The untagged 25.5 x 7.5 m building `w492893119` over Bundaran
HI B is not claimed: there is no evidence it is the entrance.

## Skipped thresholds (reported, never nudged)

| Node | Why |
|---|---|
| Setiabudi A `n10121357652` | Envelope reaches asphalt or a walk in every allowed direction |
| Bundaran HI B `n11871166079` | Inside unidentified building `w492893119` |
| Bundaran HI F `n11871166077` | Threshold sits on a mapped walk edge |
| Bundaran HI lift `n13736908074` | Threshold sits on a mapped walk edge |
| Bundaran HI C, E (canonical atlas only) | Canonical road widths close the envelope |

`node --test tests/mrt-portals.test.mjs` locks the node table against OSM,
the skipped set per atlas, asphalt, building and mutual clearance, the
shell hosts, and the `?curation-only` split.

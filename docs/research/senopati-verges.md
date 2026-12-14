# Senopati, the Gunawarman fork and the two back streets

Evidence reviewed 13 December 2026 UTC. See also the parcel notes for BRAUD.
No base-map material, imagery or commercial art is copied into the build.

## Evidence and fidelity

* **Verified, corridor scale.** [Untar, April 2024, pp. 817–819, figs. 2–6](https://journal.untar.ac.id/index.php/jstupa/article/download/27521/17990/89748#page=6):
  the 2023 field observations distinguish a two-way section with cycling
  shoulders on both sides from two same-direction lanes with a cycle lane on
  the left. Photos and text document guiding blocks, streetlights, benches,
  mahogany and short shrub borders. These are observations, not the paper's
  proposed upgrades. [Detik's June 2024 report](https://news.detik.com/berita/d-7412713/jalur-sepeda-di-senopati-jaksel-dijadikan-parkir-liar-begini-kondisinya)
  corroborates the cycle route. Parked vehicles in press photos don't constitute
  a reason to scatter vehicles on the sidewalk.
* **Verified, object type.** [Rizali et al., 2024, figs. 2 and 6](https://e-journal.trisakti.ac.id/index.php/dimensi/article/download/21325/12086#page=12)
  show an ornamental cyclist bracket, small saucer-shaped pedestrian luminaire
  and finial on Senopati, contrasted with the tall, spiral-wrapped Gunawarman
  masts. [Detik's street photos](https://news.detik.com/foto-news/d-5834416/ada-sepeda-di-lampu-jalan-senopati-lho)
  independently document the cyclist. The metal relief, dimensions, spacing,
  lighting intensity and understated spiral are stylized, not surveyed.
* **Verified, local topology.** OSM contributors (ODbL), both bundled 0.5 m
  world extracts. No new turn, traffic light or zebra is inferred. Two
  shared nodes disappeared in the smoothing stage: Senopati / District 8
  service exit at (-2296.5,5153.5), and Belitung I / Belitung III at
  (-2004.5,5350.5). Pin the vertices only if both raw ways meet at grade,
  before filleting. Keep canonical no-U-turn relation r15028881 intact. The
  existing unmarked opening at (-2146,5212.5) stays unmarked. Leave the
  paired TPB Senopati nodes n11682215456/7 to the existing transit renderer.

## Coverage in metres

Lengths are **carrier centreline lengths**, desktop atlas. Not all metres
receive fixtures. Short branches, split tips, existing crossings, mapped
services, private approaches and occupied ground must stay clear.

| Way | Length | Treatment |
|---|---:|---|
| w28197757 | 228.78 | Senopati west, both shoulders, including the previous missing frontage |
| w650254719 | 41.61 | one-way continuation, north shoulder |
| w650428282 | 189.63 | retail fronts, one-way left only, transit clearance |
| w651979441 | 34.44 | final one-way stretch before the SCBD merge |
| w651967814, w457855456 | 83.06, 56.70 | Gunawarman fork, no mirrored cycle overlays |
| w28191706, w651972556 | 59.09, 238.88 | Tulodong Atas elbow and long north back road |
| w521807779, w521807782 | 36.50, 83.62 | northern lanes adjoining the market |
| w1047091107 | 134.95 | rear lane south of BRAUD |
| w652015785 | 222.74 | Belitung I behind the south shop row |

**Inferred, not cadastral.** The model's 8 m asphalt ribbon is narrower than
the real ROW. Keep the existing vehicle paths and use a compressed 1.02 m
paint band on clear stretches, not a second road. Stone runs end at 2.10 m
from the asphalt; the walk turns outside the junction at the bakery. The
six dropped approaches align to modelled aprons (Uncle Z, the east court,
four Belitung fronts), not new assertions about vehicular rights. The narrow
streets take traversable drainage covers, not the main collector's pavement.
Their existing local furniture owners remain intact. The filter on the
legacy garden pass prevents its cone troughs and automatic palms occupying
the authored courts; source tree records and the global tree system remain
unchanged. Global foliage still undergoes its own placement and budget checks.

## Verification

Run `node --test tests/senopati-verges.test.mjs`. Tests exercise both
atlases, exact joint preservation on desktop and lite, opening each existing
kerb without touching its opposite, and real toolkit emission against local
OSM rings and carriageways. Bounds are sampled at geometry vertices, not an
exhaustive collision proof. The test counts submitted planting, not final
visible plants. Useful camera targets: (-2247,5179) west return and shops,
(-2168.3,5197.7) ornament and north walk, (-2110,5298) Belitung approaches.

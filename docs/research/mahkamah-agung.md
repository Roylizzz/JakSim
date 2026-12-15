# Mahkamah Agung RI • Medan Merdeka Utara, Gambir

Public exterior pass, 2026-12-15. Host `w28703035` (not the Constitutional Court).
The north side of the eastbound atlas segment `w382743656` faces Monas.
This is a visual reconstruction, not a survey.

## Evidence and limits

* [MA annual report 2024, p. 6](https://www.mahkamahagung.go.id/laptah/laptah2024/files/basic-html/page6.html)
  describes 15 floors. The 20-level inference on atlas part `w1251158690`
  is **not** treated as an observed floor count. The renderer uses the tower
  silhouette; the 70 m crown datum and ~75.7 m total are estimates.
* [MA news, 5 Feb 2026](https://marinews.mahkamahagung.go.id/berita/mahkamah-agung-pasang-tenda-ada-hajatan-apa-0PM)
  and [its exterior photo](https://marinews.mahkamahagung.go.id/static/2026/02/05/kantor-mahkamah-agung-RxO59.jpeg)
  show the vertical screen, darker centre, corner setbacks and temporary
  event structures. This is not evidence for a permanent building on the plaza.
* [Frontal view and planted edges](https://blue.kumparan.com/image/upload/fl_progressive%2Cfl_lossy%2Cc_fill%2Cq_auto%3Abest%2Cw_640/v1634025439/01j5q401q14wp4n1f8g26bemdx.jpg)
  and [older close view](https://assets.puzzlefactory.com/puzzle/567/379/original.jpg)
  show an open paved square, geometric inlay, flag, broad stairs, four
  fluted rectangular piers, dark raised letters, glazing and an oval gold seal.
  Different paving colours and lamp designs appear across photos. The lighter
  stone, muted red/charcoal pattern and twin lanterns follow the tower-era view.
  A central fountain and triangular pediment were not supported.
* [Skyline, 2016](https://commons.wikimedia.org/wiki/File:Gedung_Mahkamah_Agung_(30198685366).jpg)
  and [across the public green, 2018](https://commons.wikimedia.org/wiki/File:Supreme_Court_of_Indonesia_in_Jakarta.jpg)
  support a broad stepped lantern, low white dome, dark vertical glazing and mixed
  canopy. These older views are not evidence for current individual plants.

## Ownership and tests

The main outline and stepped `w1251158689` / `w1251158690` parts share one
feature. Only the anonymous estimated Overture `ov_4dff9438b6` is excluded,
and only in the presence of this named host. Whether that polygon actually came
from a temporary tent is unknown. Source maps remain untouched.

The pedestrian strip fills the gap behind the road renderer's sidewalk.
Curb intervals follow the projected joins on the north side only. The previously
overshooting green island now ends within the east end of `w1379388381`
before the bend in `w499207014`. Parking count and striping, sampled tree
species, garden dimensions, stair count, architectural depths, seal relief and
upper-side elevations are illustrative. The side parking arrangement retains
two existing vehicle anchors in a newly defined apron; it is not a claimed
survey of real parking bays. No invented ad, business or event tent.

`node --test tests/mahkamah-agung.test.mjs` exercises both compiled atlases,
normal/lite road fillets, ground clearances, open plaza, raised type, ownership,
topology and placement. Browser QA uses the full local app with `cohorts=0`
for the existing local asset set, not a production deploy.

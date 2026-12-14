# Pacific Century Place · SCBD Lot 10

Pacific Century Place is separate from Pacific Place mall and from the District 8 towers.
The simulation has overlapping source polygons. Both atlases place the entire
tower `w498714773` inside the lower podium `w1244589742`, with a separate L-shaped
west drop-off canopy `w943484447`. The old tower builder extruded another dark solid
through the glass lobby and repeated the same four-way branding over the tower.
The new ground-level owner is the podium. The shaft starts at the club level.

## Evidence and limits

- [Hidetoshi Ito, Takenaka Corporation, Steel Construction Today & Tomorrow 73, April 2025, pp. 14–16](https://www.jisf.or.jp/en/activity/sctt/documents/SCTT73.pdf#page=15):
  Table 1 gives 209.25 m and a two-storey penthouse; text accompanying Fig. 3
  gives a 55.1 × 45.5 m typical plate, with 10.8 m structural bays and
  cantilevered corners. Fig. 2 shows the inset club, projecting office faces
  and roof truss. Photo 1 is the reference for the green curtain wall, close
  horizontal silver blades, two recesses, two high citi marks, one large FWD
  and two smaller FWD marks at the right ends of the visible podium faces.
- [Maps photo, Ahmad Fajar](https://www.google.com/maps/place/Pacific+Century+Place/@-6.2281108,106.8086853,3a,75y,90t/data=!3m8!1e2!3m6!1sCIHM0ogKEICAgICy-Ibo-wE!2e10!3e12!7i1920!8i2560)
  supports the exposed long pool and street-side massing. East/south are the
  inferred visible pair, based on the long face, projecting end of the podium
  and adjoining parcels. No claim that the hidden sides are blank in real life.
- [Takenaka exterior](https://www.takenaka.co.jp/majorworks/images/AB120512017_01_l.jpg),
  [arrival](https://www.takenaka.co.jp/majorworks/images/AB120512017_03_l.jpg)
  and [PDW landscape](https://pdw.co.id/work/pcp-tower-55) inform the glass
  lobby, side wings, under-slat walk, stone supports, planted edges and view
  terraces at levels 7 and 40. The [operator](https://pcp-jakarta.com/)
  confirms Lot 10, the 25 m pool and two spas. Public marketing counts 40
  floors while the structural paper counts 41; floor numbering is not a basis
  for overriding the surveyed height.
- Door widths, louvre cadence, 4.5 m typical floor interpretation, terrace
  elevation and exact garden extent, mechanical equipment count, planting
  and individual mounting positions are model decisions, not survey data.
  The east threshold joins the existing stone walk. The west approach remains
  under the separate canopy at the mapped service loop `w706910852`. No new
  roads, imported imagery, speculative exterior café brands or duplicate trees.

## Review

Run `node --test --test-concurrency=1 tests/scbd-pcp-*.test.mjs tests/scbd-evidence.test.mjs`.
The lot test checks both atlases, height, plate size, tower vertex containment,
minimum sampled road clearance, ownership and geometry budget. It cannot
verify the look of the shader or exclude every possible runtime conflict.
Inspect from east-southeast at target (-2109,103,4873), above the crown
(-2109,203,4873), the south pool (-2109,24,4880) and from the west
at (-2129,8,4872). Check the live model separately from isolated mesh tests.

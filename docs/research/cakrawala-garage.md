# Rear of Menara Cakrawala / Djakarta Theater

The old shared renderer scattered cars **on** an unmarked, sealed roof and put
solid walls at the two mapped service-lane endpoints. This parcel is now
independent of the other garage at Menara Thamrin (w340868932).

## Evidence and limits

* [JSI](https://jsi.co.id/menara-cakrawala) locates the complex on MH Thamrin;
  its [2015 report](https://jsi.co.id/assets/source/files/annual_reports/2015.pdf#page=149)
  documents a multi-storey car park. No claim that it is shared with Sari
  Pacific. Do not infer a roof parking programme from the capacity.
* [Satellite](https://www.google.com/maps/@-6.18617,106.8244566,213m/data=!3m1!1e3)
  and [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9)
  (local Vantor WV02 strip, 2025-07-21) show a pale top and a darker rectangle
  at its eastern end, no legible roof stalls or parked rows. We read this as
  a lightwell, not a surveyed opening. The low hipped roofs to the north
  replace the previous oversized dome and duplicate estimated gapfill volume.
* [April 2021 street imagery, looking north](https://www.google.com/maps/@-6.1868287,106.8246099,4a,75y,355.44h,90t/data=!3m5!1e1!3m3!1sYDC8dvsAmZ5BxUoE214x5w!2e0!7i16384)
  supports a narrow unmarked gang, thin drainage edges, plants and a pale
  cinema rear with dark openings, distinct from the marquee facing the avenue.
  This is historical evidence, not verification of current traffic orders.

## Simulation assumptions

* Both atlases place w975867449 and w913747758 against the west/east walls
  of w483591633. Restore collinear junctions on the simplified KH Wahid Hasyim
  map and keep the four short one-way throats. A synthetic **ground** aisle
  joins those two mouths; door sizes, internal turns, circulation, lane widths
  and P markers are a game interpretation. Never extend vehicle traffic into
  the path w1433472331 to Masjid Al-Hikmah (w483591600).
* Ten modelled floors, nine sheared ramp runs through matching slab cut-outs,
  a separate roof, support frame, side protection, marked bays and native parked
  vehicle anchors. Internal levels, props and planted pockets are illustrative
  rather than a survey, parking inventory or current operator signage. The
  vehicle simulator has a ground connection only; parked cars upstairs are
  static and never routed vertically.
* Regression: `node --test tests/cakrawala-garage.test.mjs` checks both maps,
  mobile-lite vs desktop junction connectivity, eligible car paths, portals,
  ramp headroom, tyre/plant support and two native cars passing in opposite
  directions (13 m before the door to 18 m beyond). No change to Sari Pacific,
  Thamrin 10 or the unrelated Menara Thamrin garage.

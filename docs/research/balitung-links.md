# Balitung street-to-parcel links

Evidence reviewed 2026-12-14 (Jakarta). The screen match uses the existing
half-metre OSM extracts (`world` and `world-canonical`), especially the wedge of
[Taman Balitung](https://www.openstreetmap.org/way/28207743), the north row of
shops and the fork at the Gunawarman. No change to a footprint, highway width,
one-way direction, turning permission, crossing or bus stop.

## What is observed and what is fitted

* [Jakarta's park directory](https://flona.jakarta.go.id/v140/t601/-/katalog/102)
  calls the park Balitung. Use the road labels carried by the extract:
  [Jalan Belitung I](https://www.openstreetmap.org/way/652015785),
  [II](https://www.openstreetmap.org/way/756604723) and
  [III](https://www.openstreetmap.org/way/28207717). A [DKI street
  register](https://jdih.jakarta.go.id/dokumenPeraturanDirectory/0031/202025112.pdf#page=23)
  also uses Belitung I. Labels are mapped; nameplate locations are inferred.
* The [municipal account of footway work](https://m.beritajakarta.id/read/70354/sudin-bina-marga-jaksel-lakukan-penataan-trotoar-di-empat-lokasi)
  is context for the covered drains on the Gunawarman to Senopati approach,
  not proof of identical work on every residential lane. The park-side
  tactile returns meet the two modeled park paths. Park reference:
  [interior](https://i.ytimg.com/vi/9IOhhnGJtd0/hq1.jpg),
  [entry](https://i.ytimg.com/vi/9IOhhnGJtd0/hq2.jpg).
* All widths, lamp and drain spacing, precise threshold locations, and
  narrowed walking strips are **model fits**, not measurements or a new
  Street View survey. The DKI atlas nameplates and lamps are candidates;
  runtime stop, occupation and safety clearances may reject them. The
  neighborhood channel covers are deliberately narrow, not a claim of
  standard accessible sidewalk widths.

## Contract

Sign +1 means left looking along the oriented road, -1 right. Positions in
`balitung-verges.js` are local east/south metres. A negative half width
keeps props clear without cutting the kerb. A positive one also opens the
native kerb and installs a graded surface up to the private lip.

* [Senopati w650428282](https://www.openstreetmap.org/way/650428282):
  -1 south retail entrances and four vehicle slots, +1 north shopfronts
  and the Cheongdam 43C bay. Keep the existing marked crossing and shelter.
  The station list is checked against road direction, length and endpoints.
* Belitung I +1 retains four north carports and the west pedestrian
  approaches; the eastern run joins the additional forecourts. II -1 and
  III +1 have the two park returns, connected around their common node.
  II +1, III -1 and [Erlangga w651979440](https://www.openstreetmap.org/way/651979440)
  -1 connect the blocks opposite the park.
* [Erlangga V w28207656](https://www.openstreetmap.org/way/28207656):
  +1 north yards and -1 twelve residential plots. A terminating side road's
  virtual end radius no longer cuts a hole behind the T.
* [Gunawarman w652042270](https://www.openstreetmap.org/way/652042270)
  +1 walking connection to the corner parcel; the -1 hotel apron retains
  its existing owner. [w1047091107](https://www.openstreetmap.org/way/1047091107)
  -1 is the parking edge across a bend. Leave the service way in place.

`tests/balitung-links.test.mjs` samples the generated, upward-facing triangles
near both edges and across the widths of 31 vehicle and 48 walking intervals
(including retained ones), plus the park route and T junctions. It runs both
atlases and both road fillet modes. This tests road-side support, not every
private surface, live furniture acceptance, pedestrian navigation or GPU speed.

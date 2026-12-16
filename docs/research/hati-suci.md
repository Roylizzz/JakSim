# Hati Suci: east of the Millennium / Boulevard block

The two schools on opposite sides of Jalan Hati Suci have different footprints,
addresses, roof colours and courts. They do not share the Boulevard tennis court.
The scope includes their surroundings, the RPTRA and the office strip, not the
hotel or its service buildings. Local units are metres; X east and Z south.

* [Sekolah Hati Suci](https://hatisucischool.sch.id/) at no. 2, school
  [history](https://hatisucischool.sch.id/history.html), [national school record](https://referensi.data.kemendikdasmen.go.id/pendidikan/npsn/20104743).
  The founding year of the institution is not proof of a plaque or building date.
  Follow the tiled quadrangle with its open tree-shaded green court and the
  separate grey-roof east wing. Treat the gate position and galleries as estimates.
* [SD Negeri Kampung Bali 03 Pagi](https://referensi.data.kemendikdasmen.go.id/pendidikan/npsn/20104573)
  at no. 7: [Street View, Apr 2025](https://www.google.com/maps/@-6.1834486,106.8173395,5a,90y,270h,98t/data=!3m5!1e1!3m3!1sIGBUidLLk0bvqbZKFSbBPA!2e0!7i16384)
  shows reddish masonry, green trim, planted drainage edge and a low wall with grille.
  Keep the green yard on the west, the street on the east. No public path crosses it.
* [RPTRA photos, 2024](https://www.tgrcampaign.com/read/674/meriahnya-semarak-17-an-di-rptra-hati-suci-mengenang-sejarah-proklamasi-hingga-menjajali-beraneka-permainan-tradisional)
  include [painted sports surface and fence](https://tgrcampaign.com/media_library/posts/mceclip358.jpg).
  A gabled open shelter follows the low-confidence pavilion outline, not a
  second house over it. The two service roads north of this surface remain open.
  The relative positions, markings, equipment and shade pattern are interpretive.
* Wisma Sakura at no. 4: [five storeys, west-facing, with parking](https://www.sewa-kantor.net/2676/disewakan-murah-kantor-bersama-di-wisma-sakura-thamrin-jakarta-pusat-furnished/),
  [exterior photograph](https://www.sewa-kantor.net/images1/1266_1.jpg).
  White bands, recessed glazing, a vaulted entrance and surface parking.
  The photo is historical, not a December 2026 inspection. Stall count, placement
  and mechanical penthouse are estimates. No brand assumed on the other three
  short buildings on this side of the block.
* Massing/roof context: [Esri World Imagery, Vantor, 21 July 2025](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=106.81474%2C-6.18418%2C106.81820%2C-6.1810&bboxSR=4326&imageSR=4326&size=1180%2C1070&format=jpg&f=image);
  geometry from the two project OSM atlases. Roof heights, path widths and
  individual plants are approximate. No external imagery is shipped.

## Decoding and tests

[Relation 7296736](https://www.openstreetmap.org/relation/7296736) encloses an
open [garden](https://www.openstreetmap.org/way/497048610) and
[pitch](https://www.openstreetmap.org/way/497048608). In the legacy archive the
garden became a second school building and the outer shell lost its inner ring;
the canonical archive instead treats the pitch as an extra 7 m school. Match
the exact mapped area polygons before restoring the opening, preserving record
indices. Only the proven duplicate loses its tree-blocking volume. Dataset files
are untouched. The adjacent road w949365345 is wider in the old atlas, so the
west elevation of w497096981 is set back in that version only.

Run `node --test tests/hati-suci.test.mjs tests/tanah-abang-parcel-rail.test.mjs`
to check the two encodings, school and park surfaces by vertical ray, geometry
topology, vehicle anchors, tree/road clearances and building heights.

# Museum Nasional · Medan Merdeka Barat

The selectable campus is one mapped building, `r9123397`, in both Jakarta
atlases. The western service mass and northern block are visual subdivisions,
not independent building IDs. The three neighbouring buildings are covered in
[mni-south.md](mni-south.md).

## Evidence and interpretation

- [World Imagery, Esri](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=106.8205,-6.1768,106.8238,-6.1744&bboxSR=4326&imageSR=4326&size=990,720&format=jpg&f=image)
  shows the dark roof around the open garden, a pale western return, two
  separate flat service roofs, a long connector and a tapered rear block.
  The available aerial has parallax and no acquisition date. It informed
  the roof breaks, not the ground alignment. Google Maps was not accessible.
- The [2025 front elevation](https://commons.wikimedia.org/wiki/File%3AFront_facade_-_National_Museum_Indonesia%2C_Jakarta_%282025%29_-_img_02.jpg)
  and [elephant close-up](https://commons.wikimedia.org/wiki/File%3AKing_Chulalongkorn%27s_Elephant_Statue_at_National_Museum_of_Indonesia_%282025%29_-_img_03.jpg)
  show the double pediment, dark lettering, shutter rhythm, six front
  columns, open drive-through, stepped stone pedestal and dark-edged pool.
  The monument is anchored to `w1472988296`. The roof of the porte-cochère
  consumes `w1472988298` only when its museum parent exists.
- [Galeri Nasional](https://gni.kemenbud.go.id/pameran-virtual/poros/partisipasi-publik/monumen-ku-yakin-sampai-di-sana)
  identifies the open spiral as *Ku Yakin Sampai Di Sana* by Nyoman Nuarta.
  [ANTARA](https://www.antaranews.com/berita/5328937/fadli-zon-tingkat-kunjungan-museum-nasional-terus-meningkat)
  reports that visitors now enter through Sunken behind that sculpture,
  not the ceremonial porch of A. The [June 2026 view](https://www.metrotvnews.com/read/KXyCWjgw-hadirkan-instalasi-interaktif-museum-nasional-indonesia-jadi-ramah-semua-usia)
  shows the glass and steel structure, second portico, red reveals and
  upper programme board.
- The entrance follows mapped stairs `w1528462837` to the western return
  `w1544856683`. It is an exterior model: the landing steps down toward the
  doors within a raised terrace, without cutting through the shared terrain
  or simulating an underground interior. Paths from the sidewalk, planters,
  exact equipment layout, sculpture profiles and heights are visual estimates.
  No claim is made that restoration work is complete.
- Curb stop `Museum Nasional` at (-541, -806.5) is independent of the median
  TransJakarta island. The parcel owns the canopy. Its passenger stop and
  seating target remain in the transit system.

## Regression check

Run `node --test tests/museum-nasional.test.mjs tests/mni-south.test.mjs tests/monas-medan-merdeka.test.mjs`.
The museum tests raycast the six mapped vehicle links at three heights
and three lateral offsets, both sidewalk gates, the garden, A and B roofs,
the Sunken return and the two distinct monuments. They do not establish
traffic routing or survey precision.

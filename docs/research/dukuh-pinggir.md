# South of Thamrin Residences: RW 06, Kebon Melati

## Bounds and confidence

The photograph-like screenshot is a **JakSim view**, not a reference photograph.
The HUD cursor is not the centre of either tower. Aligning the Waduk Melati bank,
w498751669, w849812136 and the opposite side of Jl KB Melati identifies the
low-rise return as Dukuh Pinggir, south of Thamrin Residences, not a continuation
of the apartment podium or a shop terrace in Senopati.

- Geometry anchor: the two checked-in OSM atlases. 48 shared building IDs (46
  unnamed low-rise plots, w492962207 Masjid Jami Al Mujahidin, w492962221 Balai
  RW 06). No speculative shop, car park, tenant pin, ad, dome or minaret.
- [Google Maps aerial](https://www.google.com/maps/@-6.19724,106.81610,364m/data=!3m1!1e3)
  checked at district level: dense, mixed dark/clay/light sheet roofscape;
  larger opening south-west of the west end is deliberately not infilled.
- [Media Indonesia, 2023, photographs and account](https://mediaindonesia.com/weekend/616624/hidden-gem-hijau-di-balik-hutan-beton-thamrin):
  near-contiguous housing, planted pots at drains and on small porches, wire
  bottle-collection cages, planted open areas. The model's example collection
  cage at the RW porch represents this neighbourhood practice; its precise
  placement is **not** confirmed.
- [UI-hosted field report, 2025](https://fia.ui.ac.id/kampung-kebon-melati-oase-hijau-yang-bertahan-di-tengah-pusat-bisnis-jakarta/):
  narrow asphalt lanes, old houses, small terraces and upstairs laundry.
- [Jakarta municipal drainage work and site photo](https://www.beritajakarta.id/read/144414/pasukan-biru-tanah-abang-kuras-saluran-jalan-dukuh-pinggir-v):
  Dukuh Pinggir V, RW 06. Covered drain inlets are representative, not a
  reconstruction of buried utilities.
- [Published grant list, entry 280](https://monitorindonesia.com/metropolitan/read/2024/01/579462/daftar-penerima-hibah-pemprov-dki-2023-senilai-rp-3-1-triliun-2):
  mosque name and street corroborate the OSM label.

Only the OSM masks and the two public names are attributed at individual host
level. Height estimates, finishes, roof type assignments, railings, access
sides, exact signage, plant placements and private paths are interpretations
of the documented neighbourhood, **not** per-address Street View matches.
Unshared extra building IDs in the canonical atlas keep their existing
geometry and are treated as obstacles, not erased. No public routing edits.

## Checks

Run `node --test tests/dukuh-pinggir.test.mjs`. Both atlases build real toolkit
geometry for 48 keyed hosts. The test checks IDs, materials, finite positions,
roof heights, two labelled public buildings, 48 private thresholds, 13 court
walks, sampled ground clearances and cross-host intrusions, and bounds on
triangles and native shrub requests. Eight boulevard stubs follow the mitered
walk edge calculated from the actual way width (split vs canonical); other
entries end on a private walk or in the local street margin. This test is not
a full-city WebGL render, a pedestrian routing simulation or a guarantee of
every possible triangle intersection.

# Gunawarman, from the Senopati fork to Wolter Monginsidi

**Sources and fidelity.** Reviewed 13 December 2026 UTC. References guide
original geometry, not textures copied from map or press imagery.

* [Rizali et al., Dimensi, Sept. 2024, fig. 6, p. 29](https://e-journal.trisakti.ac.id/index.php/dimensi/article/download/21325/12086#page=15)
  records the northbound one-way collector, the yellow guiding strip and
  10 m lights on both sides, with a spiral from 3 m above the pavement.
  The model uses light metal with a dark folded helical strip. Pole spacing,
  planting rhythm, night intensity and colour are interpreted; no animated
  advertising or fictitious cycle lanes. The pair of Senopati fork roads
  remains with the existing owner.
* [Jakarta Bina Marga, July 2019](https://m.beritajakarta.id/read/70354/sudin-bina-marga-jaksel-lakukan-penataan-trotoar-di-empat-lokasi):
  the footways include access to covered drainage. [PPSU, October 2024](https://www.beritajakarta.id/read/140173/kanstin-di-jalan-gunawarman-dicat-ulang)
  reports kerb work. [PPSU, November 2025](https://www.beritajakarta.id/read/148889/pasukan-oranye-rawa-barat-gercep-tangani-genangan-dan-pohon-sempal)
  describes the collector inlets, and [SDA, September 2026](https://www.beritajakarta.id/read/155364/saluran-air-di-rw-07-rawa-barat-dikeruk)
  records channels on the Ciawi side. Grates, flush lane covers and planter
  spacing are model interpretations, not measured engineering details.
* OSM contributors, ODbL. Both bundled half-metre atlases: 5 northbound
  main ways (901 m), 41 local ways (4005 m), two park rings w28207639/40,
  footway w731130823, services w731130822 and w802380415, paired platform /
  stop nodes Gunawarman 1 and 2 and Wolter traffic signals. These figures
  are carrier lengths, not continuous metres of installed furniture.
  Neither extract has a dedicated crossing way at the Ciawi I split.
  Remove the two procedural zebras and their matching pedestrian anchors
  there; preserve the signalled Wolter end and leave the park path unmarked.
* Preserve four exact shared at-grade vertices during road filleting:
  both Senjaya arms, Ciawi IV / Cipayung II, and Gunawarman / Wolter.
  No new roads, junction permissions or transport signs. Existing haltes
  keep their renderer. Maintain a free strip at each vehicle apron,
  recessed instead of landing on a high kerb. Driveway positions are
  calibrated to model thresholds, not a survey or a claim of access rights.
  The shared north kerb of Erlangga II needs two adjacent intervals to
  clear one entrance. See the neighbouring parcel notes for identity.
* Run `node --test tests/gunawarman-street.test.mjs tests/senopati-verges.test.mjs`.
  Both atlas modes and mobile-lite / desktop centreline smoothing are
  checked. Vertex checks do not prove triangle interiors or final foliage
  visibility. Inspect street shots near (-2207,5354), (-2205,5586),
  (-2205,5771), (-2239,6004) and (-2245.5,6126).

## East approaches and F&B thresholds

* **Observed topology:** Added east Kertanegara w1111124544, Cikatomas I
  w95226492 and the narrow Ciragil pair w28194742/w18565483 from both
  local atlases. No routing, speed, access-right or zebra changes. Reserve
  20 walking intervals plus 40 roadway and 21 lane vehicle cuts. Seven of
  the new walks meet private paths 0.90 m beyond the asphalt, y=.46.
  FOOGU w528332471 already reaches the edge on Ciawi I: reserve its door
  but leave the landing to the parcel. Approach axes are model fits.
* **Observed issue:** the general furniture pass used to put parked cars
  at +1.35 m and signs at +1.55 m on the collector. The tactile strip
  spans +1.325 to +1.595. [Dishub enforcement, June 2026](https://m.beritajakarta.id/read/153617/ini-hasil-penindakan-parkir-liar-di-kawasan-senopati)
  covers Gunawarman and Senopati sidewalks; [DKI Bina Marga's public
  realm guidance](https://binamarga.jakarta.go.id/uploads/produk_hukum/250623-1.pdf#page=29)
  places signage in the furniture band. Ignore the automatic valet,
  stall, traffic-sign and furniture scatter on these specific ways.
  Keep parcel-managed parking, real stops and signals.
* **Inferred not surveyed:** one native DKI plate per qualifying name at
  a real shared node; its overhang points into the named street. Base and
  arm fit on the equipment strip. Lane lights use the same native cluster
  assembly, with spacing and side selected around doors and junctions.
  Counts in the geometry test are placement candidates, not a claim
  about observed poles: the live stop, crossing, sterile and water masks
  can reject them. Mobile-lite omits micro props and text together.
  No new material, shader, route or commercial identity. Check nearby
  Ciawi I (-2226,6089), Cikatomas I (-2064,5943), Kertanegara (-2055,5737)
  and Ciragil I (-2051,6026) in a close oblique view.

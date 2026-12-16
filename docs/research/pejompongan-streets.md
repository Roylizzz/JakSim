# Pejompongan Raya / Gatot Subroto / Tentara Pelajar

Checked 16 December 2026. This pass is for the public streets, not a survey
of the adjoining buildings, a traffic order, or measurements of real bridge heights.

## References

- [OpenStreetMap](https://www.openstreetmap.org/#map=18/-6.20432/106.80263)
  © OpenStreetMap contributors, local fusion extract from 8 December 2026.
  Use its road nodes, layers, oneway, crossing and lane_markings tags in both
  atlases. Surface users, ramps, toll motorway and transit lanes remain separate.
- [Distamhut/DLH DKI, table II-7 rows 5, 7, 9, 10](https://lingkunganhidup.jakarta.go.id/uploads/images/galery/publikasi_data_20260110061559.pdf#page=56):
  public green areas by FO Slipi, Pejompongan Raya, Manggala and Tentara Pelajar.
  The published inventory describes green areas, **not** a tree census.
- [Pejompongan at Gatot Subroto, Hariadhi, 27 August 2026](https://commons.wikimedia.org/wiki/File:Kemacetan_di_pertigaan_Jalan_Gatot_Subroto_dan_Pejompongan_Raya_menuju_Jembatan_Slipi_by_Hariadhi.jpg)
  and [World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=106.799,-6.2068,106.8045,-6.2012&bboxSR=4326&imageSR=4326&size=1450,1450&format=jpg&f=image)
  (capture date not verified) for roadside canopy, ramp islands and the split decks.
  [Jakarta Pusat, Gelora V](https://pusat.jakarta.go.id/berita/general/perekonomian-dan-pembangunan/Ini%20Rekayasa%20Lalu%20Lintas%20Sistem%20Satu%20Arah%20di%20Jalan%20Gelora%20V)
  confirms the surrounding street names. Do not infer temporary signs or events.

## Implementation and limits

- Bridge joints are not zero elevation. The old generic 36 m fall took three
  carriers to roughly 1.6–1.7 m above the intersecting street before subtracting
  the girder. Borrow the unbranched tail of three approaches. Leave the fourth
  (w28799347) tied to the loop junction w28229376 → w557524217. Keep bus lanes
  beside the road and toll structures on separate profiles. Both traffic and
  rendering use one set of sample points. Elevations, easements and offsets are
  fitted to JakSim widths and levels, not survey values or legal clearances.
- w760400329 (n3266324632 + n7103233006) and w760400330 are different:
  traffic lights vs uncontrolled. Fit both to both sides of Pejompongan and
  treat the two turn-lane fragments w1486028767/69 as one movement.
  Preserve five explicitly unmarked paths (w1486028775/77/78/80/83) without
  auto-paint. n13658928923 on the Dipo side has no verified striping: keep
  only the movement. Widths and kerb landings are fitted from the host roads.
- Native vegetation follows road chainage, with separate exclusions for
  flyover projections and all crossings. Plant species, exact counts and
  positions are illustrative. No ad inventory, extra private drives or new
  roads were inferred from the aerial.
- Run `node --test tests/slipi-approaches.test.mjs` for both data sets
  × full/lite, with native road ribbons and the traffic graph. Tests check surface
  separation at projected centreline crossings, not underside clearance at every
  point of the span. Plant counts depend on the resident native vegetation.

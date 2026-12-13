# SCBD Eastway: Tulodong entrance to the Gatot Subroto / Senopati exit

This is **one** eastbound, two-lane vehicle tunnel. A sign naming Senopati
identifies an exit destination, not a second tunnel below Jl. Senopati.

## Evidence

- [District operator, site plan, p. 48](https://www.scbd.com/download/1551679830-ar_2017_pt_da_tbk.pdf-1707199410.pdf#page=48)
  and [underpass photograph, p. 95](https://www.scbd.com/download/1551679830-ar_2017_pt_da_tbk.pdf-1707199410.pdf#page=95)
  document the existing district connection and its retaining walls. Historical
  context, not a current survey of turn restrictions.
- [West ramp, November 2022](https://www.google.com/maps/@?api=1&map_action=pano&pano=CYkFFI0w1lF7LP9ojXCxwg&heading=89)
  and [closer view of the headwall](https://www.google.com/maps/@?api=1&map_action=pano&pano=qIwZEbKXfVcev0-8AFb8lQ&heading=89):
  white edges and dashes, transverse pair, alternating kerb paint, silver
  rails, 30 km/h fascia, Gatot Subroto left, Widya Chandra/Senopati right.
  The SCBD header retains a stylized light field, not the temporary ad.
- [East ramp looking west, November 2022](https://www.google.com/maps/@?api=1&map_action=pano&pano=rFZJx2CEq0XbPWlLQDP2Bg&heading=269):
  solid white divider and a planted parapet. No reverse gantry at this mouth.
- [Satellite, Pacific Place and the two surface junctions](https://www.google.com/maps/@-6.225808,106.809740,445m/data=!3m1!1e3):
  hatched junctions, separated side roads, median strips. Only these two
  junction hatches are modeled here. Sidewalk widths, sign sizes, placement
  of roadside fixtures and Y profiles are approximations, not surveyed data.
  This pass does not change surface traffic directions or signal logic.

## Ownership

Previously the canonical map kept the native tunnel and also emitted a
second elevated/depressed surrogate. The bridge classifier accepted any
nonzero Y, including negative road Y. It could mark this tunnel as a flyover
and smooth out profile boundaries before underpass correction. The opaque
fake shadows across both openings blocked the view into the carriageway.

Canonical route, in travel order: w1109088785, w759491855, w28197464,
w28197468. Legacy omits both tunnel-tagged pieces. There only, the single
syn_scbd_up_tunnel bridge between the two surviving endpoints carries the
same descent and covered segment. The authored west opening follows the
existing aperture from X=-2147 to -2071 at Z=4664.8. The exit starts at
(-1845.5,4664). Both crossings are at Y=-4.60 below the surface streets.
Physical lane arrows or crossings must not be inferred from an OSM split.

The renderer owns lane paint, crossings and outer sidewalks on w22094392,
w28197433, w28197304 and w458015977. The landmark builds the sloped kerbs,
walls, open portals and signs; shrubs go through the shared street streamer.
The site-kit planter strips, not a second set of block hedges, flank the cuts.

## Regression

Run `node --test tests/scbd-eastway.test.mjs`. On both compiled atlases the
test uses the road builder through ribbon generation on a local slice,
checks the profile and traffic-node heights, outboard-only sidewalk widths,
paint containment, shrub candidate clearances and empty portal volumes.
It does not establish browser appearance, the final count of accepted shrubs
or the actual routing of every AI vehicle. Inspect both faces at street level,
then pan through Northway and Southway from above before release.


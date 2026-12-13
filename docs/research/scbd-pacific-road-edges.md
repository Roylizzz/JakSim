# Pacific Place: service lanes and Southway crossing

Reviewed 2026-12-13. Metres in JakSim XZ; north is −Z. This is an
alignment fix to existing roads and parcel thresholds, not new traffic
routes or an inventory of every SCBD street.

## Evidence and limits

- **Verified, use and orientation.** [Pacific Place visitor services](https://pacificplace.co.id/visit-services)
  identifies step-free ramps at East and West, charging and cycle parking at South.
  The [visitor transport guide](https://pacificplace.co.id/visit-getting-here) lists the
  Sudirman and Tulodong approaches. The [2023 SIAR survey, Figs. 6 and 9](https://proceedings.ums.ac.id/index.php/siar/article/download/3024/2983#page=7)
  identifies west, east and south entrances. The [Jakarta event access guide](https://www.salesforce.com/ap/events/world-tour/jakarta26/accessibility/)
  identifies the ground-floor East Lobby as a pickup/drop-off point.
- **Verified in the two local OSM extracts**, not a live resurvey. The mall-facing
  side of [w1505405301](https://www.openstreetmap.org/way/1505405301) is east of
  the northbound western drive. On [w1506002546](https://www.openstreetmap.org/way/1506002546)
  it is west of the southbound eastern drive. On [w537600144](https://www.openstreetmap.org/way/537600144)
  it is north of the westbound southern loop, not the through road w650540794,
  basement link w537600146 or Eastway tunnel w28197464. All three drives
  are single-direction, 3.5 m wide **in this model**. No new surface route,
  crosswalk, stop, signal or parking bay is implied.
- **Verified in the extracts.** The way [w760209976](https://www.openstreetmap.org/way/760209976)
  (canonical xwMeta; matching legacy polyline) continues east from
  w1506080925 at (−1896.5,4567). It crosses w457844180, w650564059 and
  w650447884. The existing clipper retains one pedestrian anchor and three
  distinct paint runs, not one stripe over the islands. The paint now follows
  each carrier at a nominal 18 mm offset. The last run is trimmed away from
  the curved edge. The existing mapped endpoint remains unchanged.
- **Inferred, not measured.** Stone joints, slotted drain finish, tactile band,
  the boarding opening aligned with the existing South shelter and exact
  crossing fit are model details. They are not claims of specific as-built
  materials, a surveyed access slope or a currently running shuttle service.
  No location or width was extracted from Google imagery. OSM way links above
  identify the records; live OSM pages were not available for a date comparison.

## Checks

Run `node --test tests/scbd-pacific-road-edges.test.mjs tests/scbd-pacific-frontage.test.mjs tests/scbd-eastway.test.mjs`.

The road regression exercises native smoothing, zebra splitting, generated
kerb triangles and ray tests with and without the cuts. The model has six
one-sided arrival openings (two west, two east, South Lobby and the shelter)
plus three through openings on the existing pedestrian crossing. Only eight
of the twelve mouth-centre probes hit raised kerbs before the fix; none hit
afterwards. All six opposite arrival kerbs remain. These are point probes,
not proof of pixel-perfect city-wide clearance. The fit includes the wider
w652238731 junction return and tests every new landing vertex against the
local ground-road index, separately from the underpass.

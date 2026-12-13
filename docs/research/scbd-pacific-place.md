# Pacific Place Jakarta: seven existing hosts

This note covers the mall, north hotel/office, north arrival canopy, west
and east porte-cochères and both south apartment towers. Pacific Century
Place/FWD and ASHTA are separate developments. All coordinates use the
existing JakSim XZ frame in metres. No images or map tiles are included.

## Source decisions

- [Smallwood, design architect](https://smallwood-us.com/projects/pacific-place-jakarta/)
  distinguishes retail, offices, hotel, serviced units and private apartments.
  Its project description identifies a transparent pedestrian-facing retail
  base with stone, metal and glass, and **below-grade** car parking. The
  [hotel project](https://smallwood-us.com/projects/the-ritz-carlton-jakarta-pacific-place/)
  also describes the basement. The remodel does not add speculative surface
  stalls, entrance ramps for vehicles, or a vehicle simulation underground.
- [CTBUH / CVU complex](https://www.skyscrapercenter.com/complex/193),
  [One Pacific Place](https://www.skyscrapercenter.com/jakarta/one-pacific-place/12703/)
  and [Pacific Place Apartments](https://www.skyscrapercenter.com/building/pacific-place-apartments-1/12704)
  support 190 m / 37 storeys north (w1039442041) and a matching pair of 180 m
  apartment towers (w1244589747 / w1244589748), rather than the former 196 and
  192 m pair with duplicate hotel lettering. The 32-storey apartment datum
  includes the podium. The model distributes 25 balcony levels over the
  seven-storey retail base; spacing, railing profiles and internal level
  distribution are estimates, not construction documents. Another
  [engineering project summary](https://haerte.co.id/component/spsimpleportfolio/item/11-pacific-place)
  lists 205 m for the overall project without a specific tower ID; the
  per-tower measurements take precedence.
- [Mall visitor services](https://pacificplace.co.id/visit-services) confirms
  step-free arrivals at west and east, EV charging at One Pacific Place and
  South Lobby, and ground-floor bicycle / large-motorcycle parking at South.
  The west and east roofs follow w1505405302 and w1506002548, with supports
  on the building side of w1505405301 and w1506002546. The north
  w1244589746 canopy is open below the fascia rather than sitting on a
  2.2 m-high solid volume. Approach gradients, EV hardware and bicycle rack
  positions are inferred. Furniture clears the south doors.
- [2024 exterior photo](https://finance.detik.com/berita-ekonomi-bisnis/d-7440649/ini-dia-pemilik-mal-pacific-place-mal-dan-hotel-mewah-jakarta)
  shows the built ribbon emblem and stacked tenants. [H&M](https://www.pacificplace.co.id/directory/hm-rSE5J)
  and [CGV](https://www.pacificplace.co.id/directory/cgv-cinemas-nqOE6)
  are confirmed in the operator directory. The blue ribbon emblem uses
  three shaped extrusions. The physical lettering approximates the facade
  signs, not an official brand artwork file. Existing terrace uses are
  supported by the [restaurant](https://www.pacificplace.co.id/directory/cork-screw-LvJ36)
  and [bakery](https://www.pacificplace.co.id/directory/paul-siqdf) listings.
  Neither listing fixes the exact table placement.
- [Ritz-Carlton, hotel operator](https://www.ritzcarlton.com/en/hotels/jktrt-the-ritz-carlton-jakarta-pacific-place/experiences/)
  confirms a garden at level 8 and outdoor pool. The separate [2024 residence
  pool renovation photographs](https://www.esparindo.com/renovasi-kolam-pacific-place-residence)
  show a shallow return, planted islands and timber bridge. The southeast
  pool was almost entirely **inside** the east tower. It now fits between
  towers with its return south of the east facade. The side planters are
  rooted using the existing site vegetation pipeline only.
- [Overhead context](https://www.google.com/maps/@-6.225006,106.809878,300m/data=!3m1!1e3)
  corroborates two H roof markings, the southwest/east stagger, garden oval
  and south pool relationship; exact acquisition date not visible.
  Geometry is fitted to the compiled OSM rings. West tennis court
  w1505237986 is retained. The shorter east court now aligns to w1505237984
  (x −1925.5…−1910; z 4533…4547); the earlier center was about 10 m off
  and crossed the planted ring. No court use beyond the mapped pitch is
  assumed. No current dated Street View panorama was available for the
  exact locations of the service cabinets, charging bays or lobby doors.

## Site v1 evidence check, 2026-12-13

Operator text, not a photographic measurement:

- [Hotel overview](https://www.ritzcarlton.com/en/hotels/jktrt-the-ritz-carlton-jakarta-pacific-place/overview/)
  lists SCBD in the address, PA.SO.LA on hotel level 6, and the spa in
  the garden on the eighth floor. Neither floor supplies an absolute Y.
- [H&M](https://www.pacificplace.co.id/directory/hm-rSE5J) lists mall level 1
  and East Lobby. [CGV](https://www.pacificplace.co.id/directory/cgv-cinemas-nqOE6)
  lists mall level 6 and East or West Lobby. The latter two routes have not
  been traced indoors. The existing hub tenant list is a rendering subset,
  not a complete register. Do not copy it into verified occupancy.
- South lobby racks and charging are in the existing kit. Its road connection
  and accessible path are not validated by this two-entrance graph. The
  north walk changes elevation between atlas variants. No vertical connector
  is inferred from contact in plan.
- The model's pool bridge ledges originally overlapped by 40 mm and the
  lowest tread was 15 mm above the water. The v1 kit uses 10 mm joints and
  50 mm clearance. These are model clearances, not as-built measurements.

## Checks

`node --test tests/scbd-pacific-place.test.mjs tests/scbd-evidence.test.mjs tests/ownership-index.test.mjs`

The two-extract regression exercises numeric batch feature IDs, finite
positions, ground-level vertex clearance to the road index, north
through-lane headroom, ramp count, both tower heights, balcony rhythm,
roof-pool and court bounds against the combined podium and apartment
outlines, and a triangle ceiling for the newly added helper geometry.
Vertex checks are not a full mesh intersection analysis. Use a high
southwest view of (−1952, 4616) for the two pools/roofs and a north
approach toward (−1959, 4422) for the porte-cochère.

## East, West and South arrival refinement

[Pacific Place transport guide](https://pacificplace.co.id/visit-getting-here)
confirms approach by Sudirman or Tulodong Atas 2, and nearby Istora MRT.
[East lobby event access](https://www.salesforce.com/ap/events/world-tour/jakarta26/accessibility/)
identifies the ground-floor East Lobby as a taxi and rideshare drop-off.
The East and West rehab connects the existing accessible ramps to their
arrival-side paving. It does not alter lane ownership. The South Lobby's
existing canopy, micromobility stands and exterior dining have different
circulation needs: continuous cross-terrace paving, a 6.2 m clear portal
run to the mapped south forecourt loop, raised planting outside the
walk, and a parcel-side textured threshold, not a new Eastway crossing.
The south receiving road is OSM w537600144, not the main Eastway or the
underpass below it. Shapes, paving finish, street furniture and signage
mount locations in the new south work are inferred, not surveyed.

[Bentuk's Pacific Place placemaking portfolio](https://bentuk.com/project/pacific-place-2/)
shows the three diagonally separated blue-and-gold ribbons, warped
standing wayfinding blade, and roof over a clear, stone-paved frontage.
The mall emblem now uses six solid ribbon faces and returns on the
existing stone panel. The east and west canopy bays use thin glazing over
metal cross-bars rather than a solid underside. A low, curved wayfinding blade at the South Lobby
uses the same design vocabulary; no claim that the identical blade was
photographed at that exact point. Reference images are not shipped.

# Grand Hyatt Jakarta and Plaza Indonesia, Bundaran HI

The corner is one architectural composition, but not one elevation or one
owner. Atlas IDs: w538319724 (hotel), w538319726 (mall). The Plaza and
Keraton retain their own builders. The ground plane uses the existing
quantized atlas; do not rasterize imagery into the map or add a second
street centreline for the private deck.

## What was observed

- [Google Maps, satellite](https://www.google.com/maps/@-6.1935,106.8224,427m/data=!3m1!1e3):
  V-shaped hotel, planted pool garden to the **west** behind the wings,
  public path around the SE corner separate from the curved vehicle approach.
  Imagery date not shown (the copyright year is not a capture date).
- [Street View, April 2025](https://www.google.com/maps/@-6.1943574,106.8228718,6a,75y,337h,90t/data=!3m5!1e1!3m3!1spoIt6_-QGi_hKq8IScNILg!2e0!7i16384):
  hedge, ribbon sign, curbside green lane, dashes and median bus platform.
  A May 2022 pedestrian view also shows a dark patterned strip in grey paving.
  Existing street and transit layers own the bike and bus corridors. No
  event banners or traffic-control clutter inferred as permanent.
- [Day facade, 29 December 2025](https://commons.wikimedia.org/wiki/File:FACADE_PLAZA_INDONESIA_COMPLEX_DAYTIME_2025.jpg):
  three setbacks with four faceted window bays per step, slim full-height
  atrium glazing, burgundy crown lettering, glazed ends and vaulted roof
  terraces. Above the porte-cochère: planted fluted rim, green glazing, two
  small pyramid lights and an inward-facing row of architectural lights.
  Distinct elevated entrance deck, flag line, PI lettering above the display,
  dark lower glazing, palms and layered hedge in front.
- [Owner report, 2025, pp. 3, 8, 17](https://www.plazaindonesiarealty.com/uploads/downloads/annual-report/2025/2025-annual-report-01.pdf#page=17):
  oblique massing, shoulder displays, warm nighttime facade wash and white logo.
- [Hyatt](https://www.hyatt.com/grand-hyatt/en-US/jakgh-grand-hyatt-jakarta)
  and [hotel event spaces](https://www.hyatt.com/grand-hyatt/en-US/jakgh-grand-hyatt-jakarta/meetings):
  the 43 m lagoon and Balinese garden are on level 5, not the crown.
  Penthouse Glass Terrace is on level 26; Diplomatic Suite has seating
  under a glass awning and an outdoor fountain. Keep the Club Olympus
  garden, pool, courts and pavilion builder on the western podium.

## Interpretation and checks

The geometry is a maquette, not a survey. The modeled floor heights, upper
terrace assignment (especially the fountain side), exact canopy supports,
private incline, planting and light spacing are estimates. The roof retains
the previous central skylight and mechanical detail. The ramp is scenery,
not a new routable connection. East drive joins w203858769 and leaves
w537312091 clear. Mapped MRT portals are built separately by the transit
renderer; the old duplicate west canopies at z1068 and z1142 were not those
portals. South-side beds follow w203858742 and w1506349642, leaving gaps
at service drives and the footpath.

Run: node --test tests/grand-hyatt-jakarta.test.mjs tests/plaza-indonesia*.test.mjs tests/club-olympus*.test.mjs tests/plaza-ne-roof*.test.mjs tests/mrt-portals.test.mjs

The visibility regression uses real meshes. A full-depth solid once buried
the glass by 0.47 m even though every window was emitted. Check each guest
bay and atrium opening with a ray from outside, not by counting triangles.
At the entrance, also test panel backing, deck support, ramp heights and both
compiled atlas variants. Suggested camera poses [x,z,zoom,yaw,hour]:
[-630,1082,5,0.785,9], [-578,1138,10.5,0.785,9], [-540,1139,12.5,1.3,11],
[-630,1082,4.7,0.785,19.5].


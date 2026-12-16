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



## Thamrin-side overlap follow-up

The Dec 2025 photograph and [owner report pp. 7 and 17](https://www.plazaindonesiarealty.com/uploads/downloads/annual-report/2025/2025-annual-report-01.pdf#page=17)
show the hotel in front of The Plaza office mast from the HI viewpoint. The
[office operator](https://www.theplazaofficetower.com/) confirms the
shared podium. The nearest tower-face separation along Z in the render
is 3.97 m; apparent upper intersection is occlusion. The folded glass in
the hotel end wings is a narrow recess on each flat end, not corner-wide
glazed bands. Those wings stay in place.

The actual mesh error was below: the green barrel-vault gallery shared
the opaque east screen backing. It now sits separately in front of the
housing on a fluted solid base. Continue the stepped stone podium east of
the hotel with the glazed link, planted coping and suspended canopy
seen in the Dec 2025 photo. [LV's store page](https://us.louisvuitton.com/eng-us/point-of-sale/indonesia/louis-vuitton-jakarta-plaza-indonesia)
confirms the location. The owner photo, not the store pin, anchors the
raised silver panel volume, black sign bands and lower glazing. Remove
the generic mid-Thamrin billboard occupying that same corner; the actual
shoulder and north displays stay where modeled. Trim widths, roof
planting and door/panel dimensions are not surveyed. There are still no
new drivable lanes or access permissions in this art pass.

## Street-level planting and BRT approach

The [December 2025 facade photograph](https://commons.wikimedia.org/wiki/File:FACADE_PLAZA_INDONESIA_COMPLEX_DAYTIME_2025.jpg)
and [owner oblique, p. 17](https://www.plazaindonesiarealty.com/uploads/downloads/annual-report/2025/2025-annual-report-01.pdf#page=17)
show the layered landscaping below the LED and around the arrival deck.
Keep palm crowns on the shoulders, not over the central PI inscription.
The hedge, low planting beneath the ramp, pond returns, shaded verge by
Saleh Ishak and split planting along Thamrin are reconstructions. Plant
counts, species, spacing, furniture and dimensions are estimates, not a
2026 survey.

The former five planter anchors fell inside their own late no-tree masks.
A raised root alone does not protect a tree from the district flush.
PI_HARDSTAND covers paving and the pond without removing authored trees;
test all roots against those masks and actual soil meshes. Check both
atlases for walls, walks, entrance A and drives. The landing faces
w741785159, not a second crossing at Z=1112. Keep the road-edge paint
cut back from that zebra and both mapped driveways. See
tests/plaza-indonesia-gardens.test.mjs.

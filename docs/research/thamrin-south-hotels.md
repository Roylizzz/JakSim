# Thamrin south hotels · checked 16 December 2026

The atlas supplies footprint and street geometry, not cadastral limits. Fit
entrances to the street named by the hotel or shown in the exterior photos.
Do not infer a sealed parcel, drive-through, underground ramp, food tenant
or roof use solely from apparent empty land. All equipment layouts, furniture
counts, dimensions and plant spacing here are approximations.

## Hotel Indonesia Kempinski · w120691276

- [Grand Indonesia photo](https://www.grand-indonesia.com/assets/source/assets/thumbs/images/about-us/cover_1440_820_facad-kempinski.jpg.webp),
  [operator](https://www.kempinski.com/id/hotel-indonesia) and
  [building history](https://setiapgedung.id/2022/02/hotel-indonesia-kempinski.html):
  high teal E–W Ramayana wing to the south, white N–S Ganesha wing to
  the east. The old model interchanged these. Keep the arched segments
  at the east end and the lobby opening onto the mapped drive w229295072.
  [Balcony rooms](https://www.kempinski.com/en/hotel-indonesia/rooms-suites)
  overlook the roundabout. Only a subset of bays receives balconies.
- [Kempinski](https://www.kempinski.com/en/hotel-indonesia/press-room/ramadan-moments-at-hotel-indonesia-kempinski-jakarta)
  refers to Ramayana level 17. [Indonesia Travel](https://www.indonesia.travel/id/en/travel-ideas/gastronomy/15-sky-high-entertainment-sites-to-enjoy-the-remarkable-night-in-jakarta)
  mentions access from L17 and L11 of the residence. These are access
  levels, not a reason to put a pool on top of the historic tower.
  The [Esri aerial](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/19/271184/417714)
  places the deck on the adjoining East Mall roof, west of the oval.
  [Pool photo](https://media.timeout.com/images/106404226/image.jpg):
  irregular rounded outline, white coping, blue shade, pergola, sunbeds.

## Dukuh Atas

- **Mercure Jakarta Thamrin** w120827522, formerly All Seasons.
  [Accor](https://all.accor.com/hotel/8307/index.en.shtml), [archive](https://www.booking.com/hotel/id/all-seasons-jakarta-thamrin.html)
  and [Esri aerial](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/18/135596/208857):
  open Skyloft terrace alongside the covered restaurant, service plant
  higher, staggered facade. Front apron on Talang Betutu w28215610,
  link to existing west parking w482147027. Basement parking known,
  ramp location and replacement physical nameplate not established.
- **AI Hotel** w123620142 and **Smart Hotel** w120827500:
  eastern frontage toward Tanjung Karang w674066756. [AI exterior](https://id.trip.com/hotels/central-jakarta-city-hotel-detail-104533168/ai-hotel-jakarta-thamrin/review.html)
  and [J.CO outlet listing](https://momsmoney.kontan.co.id/news/ngemil-tengah-malam-lebih-hemat-pakai-promo-jco-24-jam-cek-outlet-jamnya)
  inform dark alternating screens and the two ground-floor signs.
  [Smart exterior](https://www.traveloka.com/id-id/hotel/indonesia/smart-hotel-thamrin-jakarta-2000000198569):
  tapered reflective glazing. Don't assume an active Sizzler tenancy.
  The 2026-11-18 Overture trace ov_10ba8755f0 intersects the porch.
  Keep its footprint as an open corner extension rather than the old
  inferred kampung house blocking the door. This use is an estimate.
- **Liberty** w499209228: [operator](https://libertyhotelthamrin.com/contact/)
  and [17 January 2026 photograph](https://cdn-ak.f.st-hatena.com/images/fotolife/s/sumdayoo/20260117/20260117145053.jpg):
  canopy, planted ledge, gold fins, guest parking and steps face
  Sungai Gerong w492962093, not Kendal.
- **Clay** w303431173: [exterior photo](https://y.cdrst.com/foto/hotel-sf/3d36e/granderesp/clay-hotel-jakarta-exterior-120152a2.jpg)
  shows perforated violet panel, inclined braces, glazed canopy and
  steps on the west-facing Blora side w228957024.

## Thamrin Nine · w851599140

One mixed-use tower. Distinguish [Pan Pacific Jakarta](https://www.panpacific.com/en/hotels-and-resorts/pp-jakarta/experiences.html)
from [PARKROYAL Serviced Suites](https://www.panpacific.com/en/serviced-suites/pr-ss-jakarta/enjoy.html).
The shared semi-open pool on level 71 is not a second rooftop pool.
HUD correction only: exact bay and internal route still need a plan.
No extra active hotel inferred from pipeline announcements.

## Checks

Aerial acquisition dates unknown. Compare both local map packs with
`node --test tests/hotel-indonesia-plan.test.mjs tests/dukuh-hotels.test.mjs`.
The checks validate footprint anchors, sampled street gaps, roofs and
supported planting; they do not validate NPC routing, property lines,
live signage for every tenant or final-year Street View coverage.

# Jalan Veteran I, Ragusa and Hotel Sriwijaya

Public-facing reconstruction, 2026-12-15. Frame identified by the Istiqlal
dome, the elevated railway, the curved Veteran I row and the junction with
Veteran. The three hotel volumes belong to **Veteran**, not Veteran I. The
viewport includes other buildings: this ledger covers only the five street
hosts and those three hotel wings. It is not a land register or a tenant survey.

## What the frontage evidence supports

- `w493611541`, south to north: [Dapur Babah Élite](https://tuguhotels.com/restaurants/jakarta/dapurbabahelite/)
  spans the pair at 18–19; [Tao Bar](https://tuguhotels.com/restaurants/jakarta/dapurbabahelite/venues/)
  is not a separate street entrance. [Detik, January 2023](https://awsimages.detik.net.id/community/media/visual/2023/01/20/dapur-babah-punya-semur-lidah-dan-ayam-hong-yang-lezatnya-juara-10.jpeg?q=90&w=700)
  shows the teal wall, timber, barred window, projecting oval and menu stand.
  [Pin](https://makandeket.com/restoran/dapur-babah-elite): -6.16989539, 106.82986968.
- One intervening shop per [Kumparan](https://kumparan.com/kumparanfood/6-tempat-makan-enak-dekat-istana-merdeka-1rgR1qF535L),
  then [Ragusa Es Italia, No. 10](https://eatout.id/en/tempat/ragusa-es-italia-pasar-baru-pecenongan)
  at -6.16978, 106.82987. [Cove, February 2023](https://blog.cove.id/content/images/2023/02/ragusa-es-italia.webp)
  shows the flat projecting shade, detached slatted red/blue sign, left blue
  folding door, tiled lower front, two pots, cart and clear tactile pavement.
  The cart depicts the photo, not a claim that the same vendor is still there.
- [Bakmi Kelinci Pasar Baru](https://linktr.ee/bakmikelincipasarbaru_1957)
  is at [No. 9](https://www.waze.com/live-map/directions/id/daerah-khusus-ibukota-jakarta/bakmi-kelinci-veteran?to=place.ChIJIWnC4FH1aS4R6ZojGsou8PU).
  A round yellow blade is an interpretation of the [PertaLife reference,
  October 2024, p.28](https://pertalife.com/web/userfiles/media/default/potret-oktober-edisi-35-oktober-2024.pdf#page=28)
  from the photo review; direct PDF re-fetch was unavailable. Adjacent northern
  bay inferred by numbering. No other similarly named branch assigned.
- `w493611559`: [21 Factory](https://www.21factory.biz/), No. 21, at the north end
  consistent with the place record; [Pondok Wong Palembang](https://eatout.id/tempat/pondok-wong-palembang-pasar-baru-pecenongan)
  at the south end by the -6.17053, 106.82964 listing, not in place of 21 Factory.
  Different address listings exist, so sign positions are indicative.
- `w492891278`: [Ambo Jowo](https://www.nibble.id/restoran-baru-di-jakarta-juli-2026/)
  on the retained corner host. [May 2026 photo](https://cloud.jpnn.com/photo/arsip/normal/2026/05/10/rumah-makan-ambo-jowo-di-jakarta-foto-source-for-jpnn-seh1c-o8zt.jpg)
  supports the off-white corner, dark trim, red sign and red canopy.
- `w493611549`: inherited [Kopi Konnichiwa](https://tripkuliner.id/cafe/12-cafe-terbaik-di-gambir/)
  approximate host, not a new pin or independent confirmation of operation.
  `w493611550`: four unbranded bays. Twelve bays overall have no confirmed
  tenant. Kept unsigned rather than importing old or guessed campaigns.
- `w493611561`, `w493611562`, `w493611564`: [Hotel Sriwijaya](https://hotelsriwijaya.com/contact-us/)
  at Jalan Veteran No. 1. [Exterior photography](https://www.tiket.com/id-id/hotel/indonesia/hotel-sriwijaya-jakarta-605001685002838858)
  supports striped awnings, the paired white columns, layered portico, red
  hotel sign, steps and adjacent restaurant. One entry faces the mapped
  approach, not the Veteran carriageway. The dining sign is descriptive only.

## Geometry, limits and QA

The existing two atlas variants supply the footprint and road axes. East-facing
fronts increase northwards. The southern two source polygons reach into the
driveable lane by about 2.35 and 0.92–0.95 m. The visual shell and pedestrian
occupancy both use the same road-aware cut. Original atlas rings stay intact.
Entry and public-strip intervals take priority over furniture in the occupancy
ledger. Aprons end at the existing tactile pavement; no duplicate footway,
parking bays on the sidewalk, speculative parking or invented ad boards.
Plants go to the shared street streamer, not a separate mesh set.

Widths, heights, rooftop pitches, materials, side and rear windows, entrance
offsets and plant positions are artistic estimates. Street pins support the
order of businesses, not legal parcel limits or door locations. This is not a
live Street View survey. No active status is implied for unverified units.

Run `node --test tests/veteran-i.test.mjs` for both maps and both road fillets.
Checks include street-pin projection, order, retained polygon area, unblocked
entry, geometry/road clearance and hotel approach. Camera at 1384×730:
`__jaksimJump(174,-1510,4.3,.84,0,9)`; Ragusa closer at
`__jaksimJump(265,-1529,36,1.42,0,10)`. Local Chrome QA uses
`?e2e=1&cohorts=0`; it does not check the streamed cohort mode.

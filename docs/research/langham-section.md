# The Langham, Jakarta: site and vertical section

Reviewed 13 December 2026. One operator/OSM identity, **w513330871**.
The hotel faces the oblique north edge on service road w1034685719.
Revenue / QNB (w513330872) is east of the L6 court. Treasury (w513330873)
is the taller tower immediately south. Neither is a second hotel entrance.
ASHTA and 25hours are a separate site.

## Why the section is not 65 identical slabs

- [ASRI hotel](https://asri.co.id/project/the-langham-jakarta/) and
  [residences](https://asri.co.id/project/the-langham-residence/) confirm the
  mix. The [operator's 2021 release](https://www.langhamhospitalitygroup.com/en/media/latest-news/the-langham-jakarta-opens-on-9-sep/)
  markets 65 storeys and 223 guest rooms. Neither is a building height.
- [PNJ construction field report, §3.1.1 A/B, pp. 22–23](https://id.scribd.com/document/402764414/PELAKSANAAN-PEMBANGUNAN-HOTEL-LANGHAM-RESIDENCE-JL-SENOPATI-JAKARTA-SELATAN-pdf)
  gives 19 apartment and 13 hotel floors, 42 levels to the roof plus two
  to the lift machinery, and about 1,426 m² per repeated floor in either use.
  Both are better guides to the façade than multiplying guest floor numbers.
  The modeled tower plate is about 31.7 × 45 m, set back from the full podium.
- **No surveyed as-built height claimed.** The compiled atlas says 175 m/43;
  [CTBUH explicitly estimates 161 m](https://www.skyscrapercenter.com/complex/342)
  from 43. The PNJ report quotes two lift machinery roof levels (+125.95
  for Office 3 and +211.55 for the hotel) above the same basement datum.
  Units in the transcription are inconsistent. For skyline continuity only,
  interpreting the difference as 85.6 m and adding it to the existing model's
  130 m Revenue gives a **working visual crest of 215.6 m**, not direct
  conversion of a construction datum. The main terrace at 197 m and the
  projecting blade above it are a proportion study, not separate survey points.
  Recalibrate the pair together if as-built levels become available.

## What the photos constrain

- [Northwest view from the operator](https://www.langhamhotels.com/content/dam/langhamhotels/dynamicmedia/asia/the-langham-jakarta-tljkt/tljkt-exterior-02-crop2.jpg):
  stacked recesses in the residential section, deep transfer band,
  more horizontal hotel glazing and asymmetric high glass blade with **one**
  round monogram. The east-facing inset above the rooms isn't an exposed pool.
  The return elevations and service enclosure are inferred.
- [Indigo entrance photos](https://www.indigo.co.id/the-langham-jakarta)
  show the gold name over a dark braced canopy, glazing and fountain. Preserve
  the existing [north approach](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.226984,106.806544&heading=185)
  and the previously authored roadside flag wall. The wayfinding link is not
  a claim that a particular dated panorama was retrieved for this revision.
- The [operator](https://www.langhamhotels.com/en/the-langham/jakarta/wellness/swimming-pool/)
  distinguishes the 20.2 m **L6 outdoor** pool and the **L63 indoor** pool.
  [North façade view](https://cdn.wezoree.com/upload/user_photos/26642/preview-venues-the-langham-jakarta-portfolio-photo-534866.jpg),
  [overhead](https://cdn1.matadornetwork.com/blogs/1/2023/01/The-Langham-Hotel-in-Jakarta-Indonesia-560x420.jpg)
  and [poolside](https://www.timeout.com/jakarta/hotels/the-langham-jakarta)
  place the long infinity edge across the two towers, not along them. The
  marker ring, parasols, submerged pink seats, shaded beds, lawn opening
  and palms are modeled; the deck width, exact walk-out, height and planting
  positions are estimates. West approach remains passable at grade on L6.
- [Artesian](https://www.langhamhotels.com/en/the-langham/jakarta/dine/artesian-jakarta/)
  combines an interior lounge with a planted terrace. The pergola and counter
  use the [2024 bar photographs](https://s3.cosmopolitan.co.id/articles/tljkt-artesian-bar-2024-lowres-1724400436DkirD.jpg);
  exact roof placement is illustrative. No heliport or exterior L63 pool.

## Review

Run `node --test tests/langham-section.test.mjs tests/ashta-parcel.test.mjs`
for both atlas variants, including numeric feature IDs, neighbor/road vertex
checks, both door approaches, open loggias and the L6 passage. Review the
blade from the northwest (-2332,4835), canopy from the north (-2331,4798)
and court from north above the projecting water edge (-2297,4834).

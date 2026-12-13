# Hotel sites outside Bundaran HI

Scope: hotels that were still procedural or curated by typology only, outside a 320 m radius of the Bundaran HI roundabout. The Bundaran HI hotels and the Wahid Hasyim cluster (Oria, Tamarin, Cipta, Aone, Cemara and the Aloft tower, all owned by `sabang.js`) are out of scope.

Code: `src/world/landmarks/hotel-sites-plan.js` (evidence, frontage solver, curation) and `hotel-sites.js` (kit). Test: `tests/hotel-sites.test.mjs`.

## How the street relationship is solved

- The frontage is the footprint edge whose outward ray meets the asphalt of the address road first, with no other building in between. A match on the road name is `VERIFIED`. A tower deep inside a compound falls back to its own service drive, which is `INFERRED`.
- The forecourt depth is the gap to the carriageway minus a 2.4 m sidewalk.
- A porte-cochere needs columns on paving. Its deck may span the hotel's own drive.
- Without room for columns, the entrance gets a cantilevered canopy that stops short of the asphalt.
- The entry slides along the edge until it fits.
- Totem, flags, pos satpam, gate pavilion, planters and bollards are each checked against asphalt and neighbouring footprints. A prop that does not fit is dropped.
- The forecourt is registered as a parcel exclusion and a no-tree rect.

## Evidence per site

Photos were viewed as references only, under their Commons licences. Floors and heights come from the cited listings.

| OSM | Hotel | Evidence | Status |
|---|---|---|---|
| w1282469318 | Mercure Jakarta Gatot Subroto | [Commons photo 2025-02-14, CC BY-SA 4.0](https://commons.wikimedia.org/wiki/File:Hotel_Mercure_Jakarta_Gatot_Subroto_(2025).jpg). Two glass blocks with an open amenity floor between them and a dark vertical panel on the upper block. 30 storeys (listings). Reviews put the pool on the 17th floor. | Massing VERIFIED. The pool on the setback terrace is INFERRED. The crown carries no sign (none visible). |
| w482135257, w482135255 | Hotel Kartika Chandra and complex | [Commons 2012-06-28, CC BY-SA 2.0](https://commons.wikimedia.org/wiki/File:Hotel_Kartika_Chandra_(27720805950).jpg) and [Commons 2022-06-01, CC BY-SA 4.0](https://commons.wikimedia.org/wiki/File:Hotel_Kartika_Chandra_-_Jakarta_(01-06-2022).jpg). Salmon walls, tiled eaves, a tiled gapura gate, a granite sign with a gold KC mark, and gold KARTIKA CHANDRA letters on the roof block. 1970, 11 storeys. | VERIFIED. The block role of w482135255 (Hollywood XXI, Medika Plaza) comes from Overture places. |
| w482135253 | favehotel Gatot Subroto | 8 storeys, 2013 (listings) | Facade INFERRED. The brand colour sits on the canopy and totem only. |
| w119540851 | Hotel Maharadja | [Commons photo, CC BY-SA 3.0](https://commons.wikimedia.org/wiki/File:Maharadja_Hotel.jpg). Cream neoclassical slab, punched pilaster grid, cornice and balustrade, end penthouses, roof sign HOTEL MAHARADJA, BTS masts, pink granite podium with a planted terrace. | VERIFIED |
| w655687746, w655687749, w655687744 | Le Méridien Jakarta | [Commons Aug 2026](https://commons.wikimedia.org/wiki/File:Le_M%C3%A9ridien_Jakarta_(Agustus_2026)_01.jpg). Mint slab with blue framed bay windows and a front core lettered Le MERIDIEN under a two-step cap. The footprints have no OSM name; Overture places name w655687746 "Le Méridien" and w655687749 "Srikandi Room". | Facade VERIFIED. The role of each footprint is INFERRED. Heights are the mapped Overture heights. |
| w396809779 | Four Seasons Hotel Jakarta | [Forbes Travel Guide](https://www.forbestravelguide.com/hotels/jakarta-indonesia/four-seasons-hotel-jakarta): 20 storeys. [Four Seasons hotel facts](https://press.fourseasons.com/jakarta/hotel-facts/): Pelli glass tower, Bensley gardens. About 91 m. | Height VERIFIED (was 72 m). The 5th-floor pool deck is not built: no podium footprint hosts it. |
| w660496976, w460901031 | Manhattan Hotel Jakarta | CTBUH: 31 storeys, 120 m. Rooftop infinity pool and bar ([Trivago](https://www.trivago.co.uk/en-GB/oar/manhattan-hotel-jakarta?search=100-474311), [Frommers](https://www.frommers.com/destinations/jakarta/hotels/manhattan-hotel-jakarta/)). | Roof programme VERIFIED. Facade INFERRED. |
| w243873184 | Fraser Place Setiabudi | 31 storeys. Outdoor pool in landscaped gardens (listings). A balcony appears in one listing only. | Pool VERIFIED. Balconies weak. |
| w229773651 | Ascott Sudirman Jakarta | Ciputra World 2 residential tower, 171 m (CTBUH). Rooftop infinity pool (Hotels.com). | Which CW2 tower Ascott occupies is unconfirmed; the OSM name tag is kept. |
| w501899731 | Somerset Sudirman | In Sudirman Hill Residences, Jl. Karet Pasar Baru Barat V/92 | Facade INFERRED |
| w229124388 | Swiss-Belresidences Rasuna Epicentrum | [Official site](https://swiss-belhotel.com/swiss-belresidences-rasuna-epicentrum?langid=11): private balconies. 37 storeys from one listing ([Traveloka](https://traveloka.com/en-au/hotel/indonesia/swiss-belresidences-rasuna-epicentrum-1000001619593)). | Balconies VERIFIED. The faces carrying them are INFERRED (long faces). |
| w485291134 | Fraser Residence Menteng | 20 storeys (listings) | Facade INFERRED |
| w156830044 | Amaris Hotel Tendean | 18 storeys ([Traveloka](https://www.traveloka.com/en-au/hotel/indonesia/amaris-hotel-tendean-301541)) | Facade INFERRED |
| w485992338 | Horison Ultima Menteng | [Koran Jakarta 2023-09-09](https://koran-jakarta.com/2023-09-09/satu-lagi-hotel-bergaya-klasik-hadir-di-kawasan-menteng): classic style, rooftop pool, 114 rooms | Style and pool VERIFIED. Storeys UNKNOWN; the mapped 42 m is kept. |
| w121129296 | Oakwood Suites Kuningan | 8 storeys, 1995 (listings) | Facade INFERRED |

## Not done, and why

- **Gran Meliá Jakarta (w121158378).** The source says 16 levels, but the OSM footprint is 76 by 74 m and no source shows the tower's plan, so the massing is not guessed. It stays procedural.
- **Duplicate Peninsula footprint (w506322564).** It nearly duplicates w1050185304, which `osm-buildings.js` already curates. Suppressing it is compiler scope.
- **Le Méridien storeys.** Sources give 20 (main) and 22 (annexe). The mapped Overture heights are kept until a section or storey count settles which footprint is which.

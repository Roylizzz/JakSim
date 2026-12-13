# Gedung Jaya / McDonald's Thamrin Jaya

The restaurant is the two-level corner tenant of `w155111929` on the **west**
side of Jl. M.H. Thamrin, north of Jl. K.H. Wahid Hasyim. It is not a
standalone drive-through and not a tenant of the renovated Sarinah podium.
The [McDonald's Indonesia locator](https://www.mcdonalds.co.id/locations)
lists Thamrin Jaya; [ANTARA, July 2023](https://www.antaranews.com/berita/3637722/kembalikan-nostalgia-mcdonalds-resmikan-gerai-thamrin-jaya)
distinguishes it from the old site across the intersection.

## Evidence used

- [detikFood, July 2023, street view from the south](https://awsimages.detik.net.id/community/media/visual/2023/07/06/mcdonalds-thamrin-jaya_43.jpeg?q=90&w=1250):
  large raised south-facing arch on the reflective fascia, cable-free light slots under the overhang, recessed door and sign, tactile path, cones, trees.
- [InfoBrand, oblique photo](https://cdn.infobrand.id/assets/images/compressed/posts/2023/07/07/mcdonalds-kembali-hadir-di-kawasan-sarinah-usung-konsep-desain-ray.webp):
  second large arch **below** the soffit facing Thamrin, smaller projecting sign,
  bronze reveal, potted shrubs and open upper return.
- [detikFood, two-floor photo tour](https://food.detik.com/foto-kuliner/d-6810824/intip-suasana-mcdonalds-thamrin-jaya-yang-baru-buka):
  restaurant area reported as 528 m²; outdoor tables face the junction on the
  **second floor**. Not a table layout or surveyed floor plan.
- [Pikiran Rakyat, March 2024, across the junction](https://www.pikiran-rakyat.com/nasional/pr-017829043/jalan-mh-thamrin-jakarta-pusat-lengang-pada-hari-pertama-ramadhan-2024-fenomena-langka):
  pale office spandrels behind fine dark ribs, open balcony below a single
  curved display, free-standing JAYA directory to the west of the shop.
  The current illustrated banner is original static artwork, not a live ad.
- [Investor, July 2023](https://investor.id/lifestyle/335242/gerai-mcdonalds-thamrin-jaya-usung-konsep-klasik-dan-kekinian)
  distinguishes the upstairs semi-outdoor balcony from outdoor seating beside
  the entrance. [Kompas](https://www.kompas.com/food/read/2023/07/16/110300875/intip-mcdonalds-thamrin-yang-resmi-dibuka-di-seberang-sarinah)
  describes ordering and window seats downstairs, not a measured patio plan.
  The user-supplied night collage shows pale umbrellas and strings of bulbs.
  [Satellite](https://www.google.com/maps/@-6.186809,106.822725,62m/data=!3m1!1e3)
  shows a clipped corner and shade structures south of the tower. It does not
  establish tenancy or the number of tables. Checked 2026-12-13.

## Alignment and limits

The two shipped atlases reverse the footprint winding, but share the same
SE corner (-518, 344.5) and the same SW corner (-540, 343). The southern
road `w458636896` bends along the west edge of this building. The former
ground cafe, its umbrellas and hanging lights conflicted with that lane.
The new court is a separate inferred surface on the north side of Wahid
Hasyim (w492263527), south of the service way. No crossing is implied.
The model now uses a cut-away on both floors, not glass pasted on an
uninterrupted tower. The adjoining EV hardstand and parking use one apron
west of mapped water `w28934575`; the second overlapping slab and unverified
rider shelter have been removed. This follows the simulation's water mask,
not a claim that the water is uncovered in every present-day photo.

46 m height and roof equipment are retained model estimates. Store geometry,
table and pot counts, crease levels, directory position, EV canopy details,
native tree species and furniture spacing are visual approximations.
No current campaign, occupancy, live signage, or unobserved
tenant identity is asserted. No direct Street View coverage is claimed.

Check: `node --test tests/thamrin-jaya.test.mjs tests/thamrin-precinct-detail.test.mjs`.
The dual-atlas test raycasts three entrance approaches and the upper deck void;
road distance is measured at emitted vertices, excluding the shared roof kit.
The full precinct test separately exercises the roof kit and checks topology.

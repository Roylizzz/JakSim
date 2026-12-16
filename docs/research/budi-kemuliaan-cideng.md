# Budi Kemuliaan and the Kali Cideng building row
The user frame looks north from Kebon Sirih over the BI gardens. This patch owns
only the exterior hospital wings west of Baitul Ihsan and the neighboring
roof row near Tanah Abang Timur. It does not add interior or service routes
or change any public street, bus, canal or footway geometry.

- [Operator profile](https://rsbudikemuliaan.id/profil) and
  [official history](https://rsbudikemuliaan.id/sejarah) establish the site at
  Jl. Budi Kemuliaan 25. The [provider's street-facing exterior photograph](https://d1ojs48v3n42tp.cloudfront.net/provider_location_banner/37954d60-2c0d-48d9-934e-9b17f8b75393_provider_location_image_url.webp)
  shows the cream body, light-green name panel and curved roof lip. The
  [published 2022 exterior photograph](https://cdn-healthcare.hellohealthgroup.com/2022/08/1661831495_630d8947dcbe56.52498195.jpg)
  shows the red heritage roof, dark lower wall and pale green porch posts.
  Match to the mapped shoulder masses and exact height are visual estimates.
  The aerial view did not support retaining the previous model's circular
  painted rooftop pad. No conclusion about authorized hospital operations.
- Esri World Imagery tiles [hospital](https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/19/271162/417709)
  and [Kali Cideng row](https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/19/271164/417708)
  compared against the atlas. The hospital L-volume carries a moss green
  roof, not a repeated teal parapet; the three neighboring host shapes
  have different clay roof runs. Behind Kebon Sirih, a long clay hip
  (`w497570556`), an open courtyard (`r9117637`), a pale hipped roof with
  arrays (`w497570558`), and an inset light-bordered dark deck
  (`w497570567`) are distinct, not the same repeated office style.
  Flight date and dimension/site survey were unavailable. No unsupported
  institutional, school, bank, or tenant names shown on these four hosts.
- Thin pockets of actual native greenery on the property verge replace a
  placeholder parking/gate/utility cluster. Exact trees, materials, and
  precise paving boundaries are approximations. No new parking capacity or
  doors through inaccessible land were invented.
- `node --test tests/budi-cideng.test.mjs` runs the actual mesh factory against
  both built atlases, checking roof limits, open courtyard, preserved
  host ownership, and clearance from traffic, water polygons and buildings.

- Rear parcel pass: the [hospital's published exterior](https://68gixzjfiljgjx5v.public.blob.vercel-storage.com/1761700178255hero1.jpg)
  distinguishes the front landscape from the rear apron. The Esri overview
  shows the back parcel as repeated low planted bands. Aerial acquisition date,
  species, use and private access are unverified. Model 12 low bands, pale
  weathered pavers, an adjoining continuous edge, and bank-side planted
  pockets; not parking, an institutional building, a branded area, or a new
  pedestrian connection. Existing service ways w917321446 and w594852447 are
  untouched. Test `node --test tests/bi-rear-parcels.test.mjs` verifies both
  atlases for native plant types, road clearance, and no building or water
  intrusion.

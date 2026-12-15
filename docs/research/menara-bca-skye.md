# Menara BCA, SKYE and East Mall | 2026-12-15

## What the references establish

- [JLL exterior](https://property.jll.co.id/id/listings/menara-bca-jl-mh-thamrin-no-1)
  ([29 July 2020 asset](https://jll-global-gdim-res.cloudinary.com/image/upload/v1596046252/AP_ML20200729/Menara-BCA_20200729_eeaff314-b35c-e711-8118-e0071b710a01_001.jpg)):
  the fin field with three slots and a white logo toward the taller core,
  taper to the recessed end, stepped dark spine and roof mast.
- [Ismaya reopening](https://ismaya.com/happening-now/above-the-city-renewed-skye-reopens)
  and [SKYE](https://skye56.com/): the venue is on L56, not a second
  pavilion perched on the highest point of the sloping glazed crown.
- [Willis Kusuma Architects, Mario Wibowo photography, 2026 entry](https://restaurantandbardesignawards.com/entry/16884)
  ([pool view](https://d41cusswgf7lq.cloudfront.net/store/2026/skye-jakarta/image/file/xlarge-71bc31273dbfded623d6c4848354e9a7.jpg)):
  low pool, fluted wall with warm SKYE lettering, low tables, curved
  banquettes, planting and a straight-edged overhang. Use these for the
  remodel, not old pictures of loose furniture.
- [Daytime aerial, archival file dated 2018](https://irp-cdn.multiscreensite.com/61d4ea87/dms3rep/multi/2018_06_29_48511_1530269157._large.jpg)
  and [night aerial, undated](https://nibble-images.b-cdn.net/nibble/original_images/club_bar_di_jakarta_skye.webp):
  pool lies **across the narrow end**, between the crown and the recess,
  not parallel to the long facade. The crown has a visible inner truss.
  These establish the arrangement, not present-day detailing.
- [Grand Indonesia](https://www.grand-indonesia.com/id) distinguishes the
  Menara BCA approach from mall entrances. [Esri World Imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer)
  around -6.19664,106.822448 (z19, acquisition date unknown) supports the
  long glazed canopy and turn. Roof displacement and occlusion preclude
  reading precise dimensions or doorway positions off this imagery.

## Local model and limits

OSM-derived world and world-canonical: w492250605 owns the tower and
SKYE, adjacent to East Mall w120691243. Use the edge facing w489759494
for a separate public landing, not the wall shared with the mall. The
shorter canopy w1374482408 covers the w1374482407/6 branch; the long
w1376348439 roof follows w1376348438 and the continuation of w1376348437.
Keep those as independent owners. The generated road remains the travel
surface. No extra parking, road, lane directions, tenants or ad panels
were inferred from the space beneath the roof.

In local coordinates +u is toward the SSE tip; +v faces Teluk Betung.
230 m and 56 floors are the map record. The deck at 215.4 m and upper
rim are a silhouette fit, **not** a surveyed elevation for floor 56.
Truss spacing, furniture, pool motif, lighting, columns, vestibules,
bollards, plants, exact driveway-side door and path widths are artistic
fits. The public arrival is a reconstruction, not a routing or access
survey. No aerial or photo textures are shipped.

Run `node --test tests/menara-bca.test.mjs tests/skye-rooftop-plan.test.mjs`
for roof ownership, water orientation, clearances and both road atlases
in full and lite modes. Sampling ground edges is not a road survey or
proof of clearance against every object in the city.

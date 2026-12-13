# SCBD Park: retail walk and opposite venues

Reference pass: 2026-12-13. The screenshot cursor (-6.22794,106.80922) is
west of Lot 8. Use the [wider area](https://www.google.com/maps/@-6.227302,106.809744,241m/data=!3m1!1e3),
not the HUD text "District 8", to identify the north-south shopping street.

**Verified anchors:** local OpenStreetMap extract, ODbL, December 2026.
The named nodes below are inside their respective host polygons. Check
with `node --test tests/scbd-park-shells.test.mjs`. This is evidence of
tenancy at the time of mapping, not a guarantee a particular business is
open today. No imagery is embedded, used as a texture or traced.

| Host | Source and visible detail | Model choice / limits |
|---|---|---|
| w228375703 | ALVA n3722288372. [ALVA](https://support.alvaauto.com/hc/id/articles/8227430858895-Dimana-Lokasi-ALVA) lists Lot 6; [showroom facade](https://www.indotelko.com/amp/read/1728570712/bangun-ekosistem-kendaraan-listrik-alva-buka-experience-center-scbd) shows charcoal cladding, slatted glass canopy, white angular wordmark and bolt. | Put the sign on the west service lane, not over the dining frontage. Canopy bay count inferred. No presumption of sole tenancy. |
| w228375704, w1047093428 | East halls on the other side of footways 777631605 / 557560308. [Area operator](https://jihd.co.id/storage/filemanager/JIHD%20-%20AR%20%26%20SR%202025%20-%20WEB.pdf#page=68) lists a range of operators, not a unit-by-unit lease register. | Stepped light and dark sheets, screened dining entries, not rooftop lawns or photovoltaic arrays. Exact roof seams and unit divisions inferred; no arbitrary signs. |
| w498977779 | Titik Temu n3742367709. [Venue](https://www.titiktemu.cafe/scbd), [Platform Architects, exterior and gallery photos](https://www.designboom.com/architecture/platform-architects-titik-temu-cafe-tropical-house-jakarta-indonesia-10-16-2024/), October 2024. | Open second storey, separated red tile gables, upper seating and white frontage. Gable spans and access to the rear gallery interpreted, not surveyed. |
| w498977780, w557560306 | Imperial Kitchen n3740002425; Ramen 38 n11565244218. [SCBD Park opening-era storefronts](https://www.lemon8-app.com/hrrs_fbsyh/7302279321773670913?region=id). | Timber supports versus dark slatted screen; dimensional lettering to east. Confirm current full tenant names in person before claiming a current lease. |
| w557560303 | K3 Mart n4242555864. [Street photo, 2023](https://food.detik.com/foto-kuliner/d-7050889/serasa-di-drakor-jajan-ramyeon-hingga-tteokbokki-di-k3mart). | Tall turquoise shopfront with two contrasting stripes, upper glass and raised letters. Temporary opening banners not reproduced. |
| w528667325 | Mr. Park n7315487507 on the south service road. [Operator](https://mrpark.co.id/about/), [exterior reference](https://www.indoweb.org/love/bbs/board.php?bo_table=yellowpage&wr_id=2320). | Address conventions conflict (Lot 6 vs Lot 7 vs Lot 8). Use the local point, not the broad lot address; stone entry frame and stairs are an interpretation. No second rooftop tenant assumed. |
| w528667349 | Beer Hall on the original named OSM polygon. [Operator](https://biko-group.com/beer-hall), [venue photos](https://manual.co.id/article/beer-hall-biko-scbd/). | Industrial brick and steel hall rather than a residential hip. Southway entrance position and gable inferred. |
| w492281468 | The H Club on named polygon. [Design Awards](https://restaurantandbardesignawards.com/entry/14625), [Jakarta Post arrival photo](https://www.thejakartapost.com/longforms/longform-hw-group/skin/img/longform/hw-group/hw-02.jpg). | Dark concave ribbed screen over a rising soffit, white stacked H mark at left, tiered water feature. Oriented toward service loop 457856827 / 457856830. Roof wing, height and dimensions inferred. |

**Unknown or ambiguous:** the seven remaining small shop/service footprints
retain neutral frontage treatments. In particular, historical nodes for
Kinokawa, Tazawa, Fan Fries and Jon & Lou are not proof of a current
branded storefront. No generic signs on the long service elevations.
The rear of w557560305 is drawn back where its extracted footprint overlaps
the filleted parking approach; only the shell changes, not the OSM data.

**Geometry checks:** both compiled atlases; non-finite vertices, heights,
foundation depth, ground road clearance, vertices inside neighbours, facade
letter orientation for the H Club, tiled cafe roof and aggregate triangle
budget. These are structural checks, not proof of pixel-perfect similarity.


## Map-wide corrections in this pass

- **Lot 8 versus Lot 14.** The [Bengkel operator](https://bengkelspace.id/about_us) identifies Fairgrounds Lot 14. The [SCBD area operator’s 2025 report](https://jihd.co.id/storage/filemanager/JIHD%20-%20AR%20%26%20SR%202025%20-%20WEB.pdf#page=68) describes Lot 8 as an activity, dining and nightlife destination. The west-side SESA entrance is tied to its mapped address and [store opening reference](https://mediaindonesia.com/ekonomi/628794/sesa-organic-market-hadirkan-produk-organik-untuk-penuhi-konsumen). The old full-span blue shed on Lot 8 is replaced by distinct roof volumes and a pedestrian approach. At [Lot 14](https://www.google.com/maps/@-6.226478,106.807290,130m/data=!3m1!1e3), the muted terracotta hip is visible in satellite imagery. The service path remains clear; the Bengkel sign is a directory entry, not a claim that the whole building is Bengkel.
- **Parking and pedestrian space.** Four recognized OSM parking areas switch from overlapping generic and custom producers to one set of authored courts. Aisles and paths follow the atlas, while the sparse vehicle mix and stall count are visual estimates, not a survey or an event capacity.
- **Southway and the park edge.** [Street View, August 2024](https://www.google.com/maps/@?api=1&map_action=pano&pano=bCArCySpbScNH1FkLE_lWA&heading=359) shows the three-board gantry; the [entry approach](https://www.google.com/maps/@?api=1&map_action=pano&pano=bCArCySpbScNH1FkLE_lWA&heading=61) shows the arched white parking canopy. The render fits each to the mapped roads. The sign frame is adjusted to clear the modeled slip road, so its chainage is not a surveyed location.
- **PCP arrival, Lot 10.** Compare the [architect’s exterior photographs](https://pdw.co.id/work/pacific-century-place-scbd-jakarta-27) and [landscape project](https://pdw.co.id/work/pcp-tower-55). The west canopy uses exposed slats, not solid blue glazing. Two planting beds fit outside the mapped drive; exact planting species and hardware are inferred.
- **Vegetation.** Native JakSim wind trees and shrubs are used around the park, with exclusions for roofs, active lanes and walking lines. These are inferred plant groupings, not an inventory. Photographs and satellite views can come from different dates, so no wholesale claim about current tenants or the rest of SCBD is implied.

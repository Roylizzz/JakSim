# Western edge of the Slipi–Pejompongan frame

Checked 16 December 2026. The two hosts in this pass sit **west** of Gatot Subroto. Other frontage buildings use their own owners. No change to the raw map, road graph or rail alignment.

## GP Plaza · w493550878

* **Verified:** [developer report, p. 105](https://gapuraprima.com/wp-content/uploads/2024/06/Annual-Sustainability-Report-2023.pdf#page=105) describes the 26-level mixed office and residential project with pool and helipad. [CTBUH](https://www.skyscrapercenter.com/building/gp-plaza/23135) lists 23 above-ground floors and explicitly estimates 90 m. The two counts are not interchangeable; the model uses 23 above ground. No exact height or basement count asserted. The legacy source field of 22 levels is retained unmodified in the underlying atlas.
* **Verified visible form:** [CTBUH construction-stage street view](https://s3.amazonaws.com/images.skyscrapercenter.com/thumbs/53325_500x650.jpg), [front arrival photograph](https://www.99.co/id/komplek-apartemen/73672-gp-plaza/units) and [Cove pool photograph facing Graha Vivere](https://media.coveliving.io/56447/conversions/DHP00505-xlarge.jpg): two angled blue-glass wings with dark vertical loggias and scattered pale panels, curved podium, silver porte-cochère, landscaped arrival, and a rounded pool on the lower podium. The elongated northwest end of the outline should not become a tower.
* **Plan check:** [Esri World Imagery, north up](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=106.7975,-6.2045,106.8015,-6.2005&bboxSR=4326&imageSR=4326&size=980,980&format=jpg&f=image) shows the angular crown, octagonal landing deck, green area south and service drive. In both JakSim atlases the one-way elbow w1211611881 runs across the eastern edge of the mapped form. It passes beneath the projecting canopy, not through the glazed lobby. The west and south edges step back from w1103286367.
* **Inferred:** exact division of levels, silhouette breaks, pool outline, specific planter and tree positions, colours and finishes. Aerial perspective was not treated as an orthographic roof survey. The unbuilt strip south of the drive stays open and planted. No unsupported storefront or ad copy.

## Manggala Wanabakti · w367730782

* **Verified plan:** [Esri World Imagery, north up](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=106.7988,-6.2075,106.8026,-6.2037&bboxSR=4326&imageSR=4326&size=960,960&format=jpg&f=image) and both local OSM-derived atlases. Rectangular parking block on the pond edge, open terracotta upper deck with perimeter parking and a clear centre. No central green roof box or twin solar shelters seen. West-end road stub w974020175 meets the garage, not a continuous solid plinth.
* **Inferred:** level count, height, below-roof circulation, position of the ramps and markings, canopy spans, parked-car count and vegetation. Ramps are mesh connections with actual holes and driving headroom, **not** new NPC routes or a claim about surveyed circulation.

## Checks

`node --test tests/manggala-gp.test.mjs tests/dpr-senayan-palmerah.test.mjs` exercises both compiled atlases, desktop and lite, including reachability through ramp openings, native car supports, on-road intrusion, neighbour clearance, roof/pool separation and mesh topology. The shared Chrome obliques are a separate visual check, not survey evidence.


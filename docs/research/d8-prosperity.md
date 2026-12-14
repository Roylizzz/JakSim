# Prosperity Tower / Lot 28 / w498714774

Checked 13 Dec 2026 UTC. Do not place [Prosperity](https://asri.co.id/project/district-8-office-towers/)
on the separate Pacific Century Place way (w498714773, Lot 10) or on Black Owl.
[Indonesia Eximbank](https://www.indonesiaeximbank.go.id/lib/upload/report/book-ar-exim-2024-27525-.pdf#page=676)
lists Prosperity Tower, District 8, Lot 28. This is not evidence for a second
building, an exterior Eximbank sign or a billboard.

**Where the geometry comes from.** Both city atlases give a five-vertex,
roughly 47 by 67 m outline and a 43-level host. Use this extent for the
plinth only. The extra vertex in the middle of the west wall is not a reason
to displace the axis of the roof. The eastern wall, not the varying start
vertex of the way, locates the tower and the approach to w915043419.
Retain the small north-east corner correction for the turn on this lane.

* The supplied [GMaps overhead](https://www.google.com/maps/@-6.228189,106.807053,200m/data=!3m1!1e3)
  and [Esri World Imagery](https://www.arcgis.com/home/webmap/viewer.html?center=106.807053,-6.228189&level=18&basemap=satellite)
  show a long service recess. The paired curved roofs to its southwest
  belong to Residence 8. Never georegister the roof as the ground footprint
  in this oblique image. No helipad, double curve or rental terrace assumed.
* ASRI [street approach](https://asri.co.id/wp-content/uploads/district84.jpg)
  and [looking up](https://asri.co.id/wp-content/uploads/district82.jpg)
  show the District 8 office family: vertical mullions, inset corners with
  intermittent dark returns and central fins rising above lower shoulders.
  The [broker photo](https://cdn.coldwellbanker.id/office-buildings/screenshot-873-1728550880.png)
  also shows the single dark belt behind a continuous corner post.
* [Pedestrian survey](https://repository.pradita.ac.id/id/eprint/144/1/Rana%20Zahra%20Tamsil%20%28WK%29.pdf#page=193),
  printed p.174, row 55, records a pedestrian connection and shows dark
  supports, overhead glazing and flanking planting. The photograph does not
  survey the entire route. The model joins the existing planted threshold
  to the west kerb of the internal lane; it does not add an invented street
  crossing. The canopy structure and dimensions, placement of the retained
  entrance name, upper setbacks, number of bays, belt, rear elevations,
  individual roof services and exact levels are inferred, not surveyed.
* 43 levels are also listed in [CTBUH](https://www.skyscrapercenter.com/jakarta/district-8-office-tower-2/22644/).
  Its 189 m is explicitly an estimate. [SGPC](https://setiapgedung.id/2022/08/district-8-scbd.html)
  lists 187 m; retain the explicit 205 m atlas height as a modelling datum
  rather than presenting a new measurement. The previous screen reached
  200.2 m and the info panel said 45 levels.

**Checks.** Run `node --test tests/district8-prosperity.test.mjs tests/district8-west.test.mjs`.
The first checks a real landmark callback, the double setback, longitudinal
well, cabinet and a clear path past the door kit on both compiled atlases.
The second checks neighbouring parcels, road clearance and total source
triangles. These are geometric checks, not measured GPU performance or
a guarantee of detailed Street View coverage.

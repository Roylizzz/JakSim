# Cideng Siantar | Daylight, water and walking space

[DSDA Gambir, map p.1](https://portaldatadsda.jakarta.go.id/z/PHB%20GAMBIR.pdf#page=1)
marks Cideng Siantar between Cideng and the Duri junction. It maps the hydraulic
connection, not the extent of open water at the surface. The same map distinguishes the narrower PHB Pane (#07)
and Kuantan (#06). This pass does not turn those drains into open rivers
or change road classes, bridge heights, traffic links or the hospital parcel.

The [city's 23 Sep 2015 channel photo](https://multimedia.beritajakarta.id/photo/potret_jakarta/c5e2bf197886bd8f3e28ffff6d99db22.jpg)
shows a guarded edge and interrupted masses of green. The
[Siantar view by Tarakan, Apr 2025](https://www.google.com/maps/@?api=1&map_action=pano&pano=R-_-NcRo-ZzSfXH14tUVOA&heading=125)
keeps the connector open, with larger crowns behind the compound wall.
The [Musi view, Apr 2025](https://www.google.com/maps/@?api=1&map_action=pano&pano=mScWvZh3BsL9I4A7BivSNA&heading=257)
shows short planting at a fence, not a continuous avenue through gates.
The [city report on the Jalan Musi rain garden, 21 Jan 2022](https://www.beritajakarta.id/read/94740/pembuatan-rain-garden-di-rth-jalan-musi-telah-rampung)
supports mixed foliage in this neighborhood but does not pin down that
bed's exact polygon. No fake pond, private gardens or billboard have been
added. Shade and understorey species are native visual proxies. Their
individual spacing and heights are design choices, not surveyed positions.

### Why the two variants differ

The 2017-06-02 OSM PBF records in `public/data/osm-fusion.json.gz`
explicitly mark [497608690](https://www.openstreetmap.org/way/497608690),
[28706831](https://www.openstreetmap.org/way/28706831) and
[497608689](https://www.openstreetmap.org/way/497608689) with
`tunnel=yes` and `layer=-1`. The canonical migration retains these
tags, so the compiled canonical surface intentionally omits these reaches.
The older core data carries the same alignment as exposed, without those
tags. The observed guard near Tarakan does not prove the entire alignment
is uncovered today. Respect each atlas: do not inject a duplicate channel,
guess widths, overwrite road or rail elevations, or plant a phantom bank.
The treatment below is conditional on an already exposed core channel.

### Ownership and verification

* The 7.5 m core way w497608690 uses the existing clipped retaining-wall
  rail. The former independent row started its posts at 0.55 m, 11 cm
  above the carved top at 0.44 m. The shared cap follows actual bends,
  bridge cuts and the selected terrain mode.
* Native shade remains in the initial wind bake. The side offsets move
  roots off the terrain carve (its outer edge is 3.6 m from the water).
  West activation adds one late shrub group, measured against live roads,
  raw bridge alignments, tracks, wall contours and parking perimeters.
  Missing channels must not produce detached greenery.
* Inspect X/Z (−2078, −1254) at the Musi bridge, (−2161, −1198)
  beside the residential blocks, and (−1900, −1294) south of Tarakan.
  Run `node --test tests/cideng-siantar.test.mjs`. Before dynamic exclusions
  the core candidates number 23 canopies and 188 low plants; those are
  planning counts, not claims about simultaneous visible instances.

# Senopati bend: public side of the threshold

14 December 2026. Extends [Senopati street](senopati-verges.md) and
[Balitung links](balitung-links.md), not a second road or traffic layer.

**Evidence and interpretation.** OSM contributors, ODbL, both bundled 0.5 m
world extracts: [Senopati](https://www.openstreetmap.org/way/28197757),
[the one-way continuation](https://www.openstreetmap.org/way/650564071),
[Gunawarman west](https://www.openstreetmap.org/way/651967814),
[east](https://www.openstreetmap.org/way/457855456),
[Belitung I](https://www.openstreetmap.org/way/652015785) and
[Tulodong Atas](https://www.openstreetmap.org/way/28191706).
[DKI public works](https://m.beritajakarta.id/read/70354/sudin-bina-marga-jaksel-lakukan-penataan-trotoar-di-empat-lokasi)
documents the corridor's footway and drain context.
[Untar fieldwork](https://journal.untar.ac.id/index.php/jstupa/article/download/27521/17990/89748#page=6)
documents guiding blocks and planted street furniture. These sources do not
establish the surveyed positions of individual ramps, signposts or warning
pads. Their positions are fits to modeled parcels. No new zebra crossings,
signals, traffic links, businesses, outdoor ads or parking on the bike lane.

* The outside bakery return meets the two existing walk ends. Separate the
  west drive and pedestrian contacts at Nos. 32/34/36; reserve each on its own
  side, not across the carriageway. Miter both fork walks on smoothed road
  normals. Only the corner of w124080224 uses the parcel builder's corrected
  footprint in the local occupancy test. No global obstacle was erased.
* On the one-way north frontage, join w650564071 to w650428282 at the
  shared node. Lower four new private entries, avoid the bus-stop pair
  and preserve the existing unmarked crossing. The tactile band follows
  the ramp plane, with warning panels on both sides at the crossing.
* On w1047091107, match the existing longitudinal bays to their actual
  start and end. Reserve motorcycle and walking contacts independently on
  the opposite edge. On Daksa V, meet the narrower covered approach. On
  Belitung I, the cut-free walk turns from w760603601 onto w652015785 and
  continues to the first parcel. Keep the hotel's vehicle entrance intact.
* The two full-detail public name blades use actual labels, the existing
  atlas capacity and a genuine at-grade junction. Placement remains
  conditional on the prop solver, near-stop, existing sign and space checks.

**Reproduction.** Run `node --test tests/{balitung-links,senopati-verges,gunawarman-street}.test.mjs`.
The landing test calls the geometry builder with untagged occupancy and
a raw building guard. It checks 40 vehicle and 55 walking intervals,
**including existing contacts**, on two atlases with normal and lite
road fillets; six surface probes per contact. Additional 0.243 m samples
across selected bends require exactly one upward support face. The
crossing pads and both desktop sign positions are tested separately. These
are CPU mesh and placement checks, not a GPU render or street survey.

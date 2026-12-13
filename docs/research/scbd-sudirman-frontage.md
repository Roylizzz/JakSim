# Sudirman | Istora, IDX, Mandiri and Sequis frontage

**Evidence, not invented crossings.** OpenStreetMap contributors (ODbL),
`public/data/osm-fusion.json.gz` plus both compiled world atlases. The
[sidewalk](https://www.openstreetmap.org/way/998288836) is separate from
the [one-way cycle track](https://www.openstreetmap.org/way/1263520690).
The gate pairs below survive in both atlases as same-grade vertices.
The pedestrian passage from C, the C–D lift and D attaches to this walk
on w1263520678, w1263520677 and w1263520676 respectively. See also
[Istora](istora-arrival.md) and [the exchange plaza](scbd-sudirman-arrival.md).

|Vehicle way|Sidewalk crossing|Cycle crossing|
|---|---|---|
|w749330604|n9217457064|not claimed|
|w22094234|n9217457063|n11739285614|
|w454806860|n9217457062|n11739285613|
|w458016259|n9217457056|n11739285612|
|w1109105146|n9217457060|n11739285611|
|w1109105151|n10148088284|n11739285610|
|w755874317|n9217457059|n11739285609|
|w1109105149|n10148088279|n11739285608|
|w1109105148|n9217457058|n11739285607|
|w1109105145|n10148088274|n11739285606|

One more [private, one-way egress](https://www.openstreetmap.org/way/1481292144)
crosses both ribbons between the driveways on either side. Its two
intersections are **geometric**, not nodes. Remove the conflicting raised
kerb there only while its entire two-point alignment still matches.
None of this establishes marked zebras. No new painted crossings, bus
stops, APILL, traffic graph joins or public access through a private lot.

**Section.** Keep the existing mapped track, not the second green strip
and box planting formerly placed at a fixed offset from the two arterial
road centre lines. The new frontage plan keeps procedural lamps, raised
kerbs and scatter out of the mapped walking/cycling space. On wider bays
there is space for a recessed seat beside the planting; the station
section is lower. The stone shoulder stays on the road side of the
public walk, clear of the private entrance ramps and the bank sign.
Materials and planting rhythm are fitted interpretations. JakSim's
road-class heights separate surfaces for rendering, not a surveyed
accessibility-grade profile.

* [DKI accessibility guidance, pp. 6–7](https://jdih.jakarta.go.id/dokumenPeraturanDirectory/0031/2019INGUB003114.pdf#page=7):
  separate furnishing zone and 30 cm guide tile with four ribs. The guide
  is part of the original footway shader, not another floating strip.
* [DKI Parks, p. 5](https://flona.jakarta.go.id/assets/data/data-peraturan/INSEKDA-e0049_TAHUN_2024-TENTANG%20PENDATAAN%20RUANG%20TERBUKA%20HIJAU%20KE%20DALAM%20SISTEM%20INFORMASI%20SEMARAK%20HIJAU.pdf#page=5):
  Sudirman planting and hardscape composition. [DKI cycle infrastructure](https://www.jakarta.go.id/jalur-sepeda-bike-sharing).
  The kernel's species, seating, drain ends, guides and street-bay spacing
  represent the corridor, not a current street-by-street inventory.

**Reproduction.** Run `node --test tests/scbd-sudirman-frontage.test.mjs`.
The fixture uses real roads and meshes in the local corridor, including
both legs of the Southway bend. With/without the correction, the numbers
of obstructed vertical kerb samples fell from 329/727 to 0/727 (default)
and from 326/726 to 0/726 (canonical). These are ray samples, not a
count of physical obstructions. Separate tests check the parallel outer
kerb, dropped/raised hosts, substrate under plants and all new vertices
against the road/footway/cycleway index. The isolated bay emitter uses
2,256 triangles, 147 native shrub rows and up to six street trees; the
shared plant intake and live crown clearance may reject individual rows.

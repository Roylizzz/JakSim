# Pejompongan / Slipi public exteriors, 2026-12-16

Camera reconstruction: the 50 m scale and the cross-section of Gatot Subroto
match an orthographic yaw near -2.36, zoom 2.13, target (-2808,2272). The cursor
coordinate was not used as the centre of a blind radial generator. The clipping
edge takes in GP Plaza, the Manggala car park, the BPK roof cluster and the JDC
forecourt as well as the Dipo and BNI sides. See also [public approaches](pejompongan-streets.md)
and [BPK](pejompongan-bpk.md).

## References and status

* **w626432196**, south side of Pejompongan (w28229175), with service path
  w1214928085 on the north and w1486028772 on the south. [BNI on the
  three-part brief](https://bni.co.id/id-id/beranda/kabar-bni/berita/articleid/5985),
  [BNI annual report](https://bni.co.id/Portals/1/BNI/Perusahaan/HubunganInvestor/Docs/BNI_AR2020-Id.pdf#page=758),
  [consultants' built north view](https://www.dpelab.com/menarabni),
  [photo](https://static.wixstatic.com/media/fdd2d7_f374ceb5e202410ab7cc5a7a2578219f~mv2.jpg),
  [certificate photo](https://www.gbcindonesia.org/certbuilding/menara-bni)
  and [crown detail](https://foto.kontan.co.id/q-8Qs7LFn3aHyqtB5JhjN5QfaGw%3D/smart/2021/08/22/370716729.jpg).
  The long mapped outline is the compound, not the tower. East tapered curtain,
  swept metal seams, slanting crown, top drum, low lobby rim, six-level middle
  parking with a blue court and planting and a lower west ballroom with a
  perimeter display. No invented named campaign, no duplicate Grha BNI.
  Office uses BNI's 31-floor count (some media count 32); 120 m retained as
  **estimated**. Court colour follows the D+E completed photo, not the
  redder aerial. Louver spacing, roof details, garden sizes and display
  content are interpretations. Deck circulation is visual, not driven NPC parking.
* East of Gatot Subroto, **w320470787**, **w122159905**, **w500026934**,
  **w467587438**: [Dipo/Apartment pair](https://www.flickr.com/photos/thisisinbalitimur/23428518133),
  [JLL Dipo Business Center](https://property.jll.co.id/id/listings/dipo-business-centre-jl-jend-gatot-subroto-kav-50-52),
  [DIPO Gatsu](https://www.dipo.co.id/network/mitsubishi/dki-jakarta/jakarta-pusat/dealer/11/gatsu-%28slipi%29).
  Glass and a high terrace belong to Dipo, not to the adjacent pale, staggered
  residential cross. The rukan and low dealership have separate facades and
  paved strips. Store module widths, canopy proportions, side walls and
  the exact sequence of equipment and parking bays are **estimates**.
  Existing service aisles w654730757, w654730753, w1046082596 retained.
* **w120908549**, east of w469430264, [Hadiprana's JDC renovation](https://hadipranadesign.com/en/portofolio/renovasi-gedung-jakarta-design-center-),
  [JDC](https://www.j-d-c.com/about). The red letter boxes, dark inset
  glazing, light closed upper face and broad canopy replace the generic
  four-sided mall perimeter. The separate interior Melandas building record
  w1229607599 is only suppressed when its host exists. Roof plant, entrance
  dimensions, landscaping and remaining faces are **estimated**.
* Both repository world atlases and [Esri contextual aerial](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=106.799,-6.2068,106.8045,-6.2012&bboxSR=4326&imageSR=4326&size=1450,1450&format=jpg&f=image)
  compared visually. Image dates vary; references do not establish a current
  plant-by-plant survey, current occupants of the other housing strips or
  exact public lane markings. Existing native trees, parked cars, LMK batches,
  logo helper, geometry and time-of-day materials retained.

## Checks

Run `node --test tests/pejompongan-junction.test.mjs tests/pejompongan-bpk.test.mjs tests/slipi-approaches.test.mjs tests/manggala-gp.test.mjs tests/dpr-senayan-palmerah.test.mjs`.
The six-host test samples mesh ground edges every 0.5 m against the road
index of each atlas (lite and full), the returned parking anchors, BNI roof
zones, the through aisle, triangle budget and basic topology. It is not an
assertion about every proxy, hidden interlocking volume or all of Jakarta.


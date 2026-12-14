# Sudirman Kav. 56 | Radjiman entrance and two returns

Reviewed 14 December 2026 WIB. No new road, lot boundary, tenant, tree
asset or brand slot. Retain independent picking per host. No photo is
bundled or mapped onto the building.

## Evidence

- [Direktorat Jenderal Pajak](https://pajak.go.id/id/alamat-kantor/kantor-pelayanan-pajak-wajib-pajak-besar-satu)
  confirms the name and address. The [regional office listing](https://www.pajak.go.id/id/alamat-kantor/kanwil-djp-wajib-pajak-besar-0)
  identifies levels 4, 19 and 20. [ANTARA at inauguration](https://www.antaranews.com/berita/621478/sri-mulyani-resmikan-gedung-radjiman-wediodiningrat)
  confirms 20 storeys. Keep the atlas height of 80 m, not a surveyed datum.
  [Keude Radjiman](https://www.pajak.go.id/index.php/id/siaran-pers/pembukaan-keude-radjiman-momentum-memaknai-hari-pahlawan)
  was an event in the lobby; not evidence for permanent external shops.
- [Entrance photo, Alinea, 3 March 2023](https://static.alinea.id/2023/03/03/170485/berlebihan-sorotan-publik-terhadap-kemenkeu-imbas-rafael-alun-cs-ByQshatMJ5.jpg):
  dark stepped stone, relief lettering in gold, planting to each side,
  metal-clad round columns and circular soffit recesses. Three lines of
  extruded type represent the government, department and building; the
  fine-print address is omitted at diorama scale.
- OSM contributors, ODbL. [Tower w656621437](https://www.openstreetmap.org/way/656621437)
  shares matching arcs with [w656621438](https://www.openstreetmap.org/way/656621438)
  toward Sudirman and [w656621439](https://www.openstreetmap.org/way/656621439)
  behind it, on both compiled atlases. The two low hosts are unnamed
  commercial polygons in the input. Their shared podium interpretation is
  **inferred**; do not label them as independent shops or assert a tenant.
  The isolated commercial-pavilion labels were removed. Source data unchanged.
- On the SE side of Sudirman the road segment [w1109105150](https://www.openstreetmap.org/way/1109105150)
  returns between [w1109105151](https://www.openstreetmap.org/way/1109105151)
  and [w1481292144](https://www.openstreetmap.org/way/1481292144).
  Set the door opposite the straight section. The walk from the NE side of
  the site turns under the colonnade, avoiding the drop-off. No extension of
  hardscape onto [footway w998288836](https://www.openstreetmap.org/way/998288836)
  or [cycle track w1263520690](https://www.openstreetmap.org/way/1263520690).

## Fit and uncertainty

The lobby door, transfer of the observed sign to the loop island, roof
plant, service enclosure, planting species, lamp spacing, louvre rhythm,
colours and exact dimensions are **modeled estimates**. Front and rear
heights retain the prior curated envelope. No complete aerial or Street
View survey was available; no claimed interior route or garage access.
Local details do not affect the traffic graph.

The previous glass ring scaled about its arithmetic mean escaped the
concave host on six vertices (max 0.331 m on the legacy atlas). Test
`node --test tests/scbd-radjiman.test.mjs` on both atlas variants. Checks
include actual emitted vertices, roof clearance, both approaches, bounds
of the lettering, sampling the paving triangle edges at <= 22 cm against
filleted roads, native trees and shrub requests. This does not count accepted
vegetation instances in the full renderer or prove pixel stability.

Suggested views, world XYZ: [-2329.73,10,4450.39] → [-2310,3,4481]
from across Sudirman; [-2340.93,6,4465.9] → [-2307.15,1.6,4485.57] from
the SW exit; inspection centre [-2288,4517] radius 73 m for the roof.

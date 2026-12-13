# SCBD public approaches: ownership and limits

This patch follows existing paths and grade boundaries, not an administrative
radius. Reference: [operator's site and tunnel plan](https://www.scbd.com/download/1488441398-ar-danayasa-2015-lowres_2.pdf-1707199092.pdf#page=31).
The older plan establishes relationships, not present tenants or current paint.
All w/n references below are [OpenStreetMap contributors](https://www.openstreetmap.org/copyright),
ODbL, local 2026-12-08 PBF in `public/data/osm-fusion.json.gz`, checked against
both compact extracts. The half-metre coordinates are model-space approximations.

## Sudirman, Istora, Pintu Satu GBK and Polda

- Keep the two bicycle paths, w1263520690 and w1263553273, from Sudirman at
  the SCBD fork toward Senayan. They have distinct asphalt ribbons and should
  not look like the sidewalk or be re-created on the vehicle road.
  [MRT Jakarta at Istora](https://landingpage-dev.jakartamrt.co.id/id/info-terkini/stasiun-istora-mandiri-sediakan-akses-sepeda-nonlipat)
  and [Jakarta's cycling network](https://www.jakarta.go.id/jalur-sepeda-bike-sharing)
  corroborate bicycle access, not exact paint dimensions. Thin edges are illustrative.
- Cut the kerb at confirmed Sudirman crossings on w749330604 and w22094234
  (n9217457064, n9217457063 and n11739285614). Do not turn a bare crossing
  node into a signal or a zebra. At GBK, n11739544824, n7101917260,
  n11739544825 and n11739544853 on the paired Pintu Satu Senayan ways
  w18057975 and w652355153 explicitly say crossing:markings=no. The previous
  procedural end paint and matching pedestrian anchors at those mouths are
  suppressed, not the unrelated crossings at the other ends.
- [July 2018 Street View](https://www.google.com/maps/@?api=1&map_action=pano&pano=3zOOgnSiEICbw_E1I3jmrw&heading=65)
  shows a low inclined roof in the Sudirman fork. The public footpath
  w1244589751 connects to covered w1244589750 and only then to the below-grade
  w1244589749. It is not a glass bridge. The roof belongs to the frontage
  kit; the ground module cuts the opening and the road builder supplies the
  floor and cheeks. The 24.01 m model descent ties into the existing −3.2 m
  convention, not a measured grade or an accessibility certification.
- Four Semanggi through routes sit under the already elevated cloverleaf
  decks w11669102, w11669062, w514053343 and w28138314. Canonical retained
  a separate buried stub below each synthetic continuity route. Prefer the
  exact directed native chain (east w551564891, south w551564892, west
  w369519940, north w369519946 then w369519948) only if the deck, incoming
  and outgoing joins, layer, tunnel, width, directions and fallback endpoints
  agree. The native layer tag survives: the bridge is raised, not these
  connectors. On legacy, use its four original through connectors. Keep
  the unrelated Eastway underpass and all private tunnels independent.

## Westway and Gatot Subroto

- [Gate looking SW, May 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.22354,106.81481&heading=225)
  shows two marked crossings, an intervening pedestrian refuge, low vegetation,
  split drives, black/white kerbs and segmented green markings. Both explicit
  zebra nodes survive as interior vertices but neither crossing way exists in
  the compiled list. Insert n13630389486 on w652553883 (outbound, 7 m)
  and n13630389487 on w652553884 (inbound, 8 m) as separate native paths.
  Keeping one anchor per drive allows vehicle yielding: a midpoint on the
  refuge would not bind either side. Tiny half-metre-grid shifts prevent a
  false third binding to w652553885. The native clipper cuts the paint into
  two 6–7 m runs. The centre is never painted. The existing loop assembly
  handles the two outer slopes only. The separate refuge owns its paving.
- Green edge panels and dashed border on the left edge of w652553885 use
  the current road shader, no added asphalt or bike route. Length, frequency,
  wear and outer-edge treatment are approximate. No extra pedestrian light
  was inferred from the presence of a signal in the photograph.

## Senopati, Gunawarman, Tulodong and Suryo

- Keep the existing entry junction and previous Tulodong refuge. Respect
  n7114747110 on w650428282 as an explicitly unmarked crossing and retain
  the kerb opening at n7114871905 on w28197697 without asserting stripe
  style. Fifteen explicitly unlined ways on these approaches and Gatot
  retain their curb colour and traffic semantics. In particular Senopati's
  w28197697 splits into w652189417/418 on Suryo Raya. A no-marking tag
  does not imply two-way travel or fewer lanes.
- Preserve 16 otherwise rounded-away turn contacts, including the west
  roundabout w567640858 → w567641403, Daksa IV by Gunawarman,
  Tulodong service courts and the westbound Gatot service fork. Only a
  shared, exact, same-grade OSM vertex is pinned. No traffic exemption
  or link to a nearby private lane is synthesized.

## Checks and remaining uncertainty

Run `node --test tests/scbd-{gateways,loop,eastway}.test.mjs tests/cideng-network.test.mjs`.
The new tests exercise native production preparation through crossing flush,
both compact extracts and both road sampling modes. They validate segment
ownership, directed seam keys, deck spacing, pedestrian grade, source controls,
clipping and binding thresholds. Modeled deck-to-deck vertical differences at
closest alignment are ~5.1–5.9 m, not guaranteed truck headroom. The tests
do not simulate a phone, prove frame rate or verify all unnamed service
paths. Private service tunnels w537600146 and w1109104904 still have no
surveyed portal grade; no ramps or public traffic have been added there.

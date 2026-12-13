/**
 * Pure-data spatial plan & Stage-0 tree exclusion rects for the Jl. M.H. Thamrin Precinct
 * (Patung Kuda Arjuna Wijaya -> Bank Indonesia South Botanical Park -> Kebon Sirih ->
 *  Thamrin 10 -> Sari Pacific -> Menara Cakrawala / Djakarta Theater XXI -> Gedung Jaya ->
 *  Kebon Kacang / Jl. K.H. Wahid Hasyim).
 *
 * Zero Three.js or DOM imports so tests and Stage-0 tree filtering stay fast and pure.
 */

export const THAMRIN_PRECINCT_NO_TREE_RECTS = Object.freeze([
  // 1) Thamrin 10 Food & Creative Park open-air container culinary courtyard + East Valet Lot
  [-458, -304, 117, 172],
  // 2) Hotel Sari Pacific Jakarta arrival valet forecourt & circular fountain island
  [-456, -422, 212, 268],
  // 3) Gedung Jaya west parking and adjacent canal
  [-574, -540, 285, 346],
  // 4) Air Mancur Thamrin & Patung Kuda Arjuna Wijaya monument pools & plaza
  [-542, -488, -424, -304],
  // 5) Bank Indonesia South Botanical Park (real OSM lawns w655649081 & w655649079)
  [-695, -548, -158, -66],
  // 6) Kebon Kacang / Jl. K.H. Wahid Hasyim commercial parking courts & SDN Kebon Kacang 05 upacara courtyard
  [-748, -636, 308, 370],
  [-618, -582, 415, 442],
  // Only the Anjungan steps. Planter vegetation is supplied by the landmark.
  [-469.1, -451.2, 405.8, 449.2],
]);

export const THAMRIN_PLAZA_ANCHORS = Object.freeze([
  { label: 'Thamrin 10 3D Monument Sign', x: -451.0, z: 142.0, minClr: 5.0 },
  { label: 'Thamrin 10 West Container Row', x: -435.0, z: 142.0, minClr: 8.0 },
  { label: 'Thamrin 10 Center Culinary Plaza', x: -410.0, z: 142.0, minClr: 8.0 },
  { label: 'Thamrin 10 East Container Row', x: -380.0, z: 142.0, minClr: 8.0 },
  { label: 'Thamrin 10 Live-Music Stage', x: -410.0, z: 161.0, minClr: 6.0 },
  { label: 'Thamrin 10 East Rear Valet Lot', x: -330.0, z: 148.0, minClr: 12.0 },
  { label: 'Sari Pacific Valet Fountain Island', x: -443.0, z: 238.0, minClr: 4.0 },
  { label: 'Gedung Jaya West Parking', x: -560.6, z: 314.0, minClr: 5.0 },
  { label: 'Bank Indonesia South Botanical Park East Lawn', x: -575.0, z: -112.0, minClr: 12.0 },
  { label: 'Bank Indonesia South Botanical Park West Lawn', x: -645.0, z: -100.0, minClr: 14.0 },
  { label: 'Air Mancur Thamrin Central Plume', x: -515.3, z: -330.4, minClr: 12.0 },
  { label: 'Kebon Kacang East Commercial Court', x: -655.0, z: 325.0, minClr: 3.0 },
  { label: 'Kebon Kacang Mid Commercial Court', x: -652.0, z: 355.0, minClr: 5.0 },
  { label: 'Kebon Kacang West Commercial Court', x: -735.0, z: 325.0, minClr: 5.0 },
]);

import { BI_REAR_VEGETATED_RECT } from './bi-rear-parcels.js';

/**
 * Pure-data spatial plan & Stage-0 tree exclusion rects for the Jl. M.H. Thamrin Precinct
 * (Patung Kuda Arjuna Wijaya -> Bank Indonesia South Botanical Park -> Kebon Sirih ->
 *  Thamrin 10 -> Sari Pacific -> Menara Cakrawala / Djakarta Theater XXI -> Gedung Jaya ->
 *  Kebon Kacang / Jl. K.H. Wahid Hasyim).
 *
 * Zero Three.js or DOM imports so tests and Stage-0 tree filtering stay fast and pure.
 */

// The low pale roof compound and adjoining lawn are covered by individual
// low-confidence, nameless infills in the extended atlas. Ignore only those
// estimates, and defer to any newer identified or measured replacement.
const BI_LOW_ROOFS = new Set([
  'ov_0dc390a1ed','ov_13e4521427','ov_2554ed7145','ov_2e1133b969',
  'ov_7f8c063dcf','ov_cba0f4d531','ov_d2f8b96948','ov_e2b72780e5',
]);
export function isBiRoofFill(r) {
  return BI_LOW_ROOFS.has(r.id) && r.cf==='low' && r.hs===2 && !r.n && !r.lv && !r.t &&
    r.heightSource==='missing_procedural_estimate' &&
    r.prov?.source==='overture' && !r.prov.osmSourceId;
}
export function useBiRoofGroup(records) {
  return !records.some(r => BI_LOW_ROOFS.has(r.id) && !isBiRoofFill(r));
}

export const THAMRIN_PRECINCT_NO_TREE_RECTS = Object.freeze([
  // Bank arrival aisles and marked surface court (bespoke planting).
  [-411,-349,-32,71],
  [-464,-449,38,79],
  // 1) Thamrin 10 construction frontage and retained food-court garden
  [-464, -350, 116, 173],
  // 2) Hotel Sari Pacific Jakarta paved arrival terrace and forecourt
  [-459.5, -422, 184, 277],
  // 3) Gedung Jaya west parking and adjacent canal
  [-624, -540, 278, 354],
  // 4) Air Mancur Thamrin & Patung Kuda Arjuna Wijaya monument pools & plaza
  [-542, -488, -424, -304],
  // 5) Bank Indonesia South Botanical Park (real OSM lawns w655649081 & w655649079)
  [-702, -533, -158, -44],
  // Keep the patterned, low-planted rear ground between the two Cideng rows.
  BI_REAR_VEGETATED_RECT,
  // Thamrin City arcade and southeast sign sightlines (authored planting).
  [-1280,-1220,1130,1176], [-1133,-1089,1319,1332],
  // 6) Kebon Kacang / Jl. K.H. Wahid Hasyim commercial parking courts & SDN Kebon Kacang 05 upacara courtyard
  [-748, -636, 308, 370],
  [-618, -582, 415, 442],
  // Only the Anjungan steps. Planter vegetation is supplied by the landmark.
  [-469.1, -451.2, 405.8, 449.2],
]);

export const THAMRIN_PLAZA_ANCHORS = Object.freeze([
  { label: 'Thamrin 10 Entrance 4 Worksite', x: -451.0, z: 142.0, minClr: 5.0 },
  { label: 'Thamrin 10 Worksite Boundary', x: -435.0, z: 142.0, minClr: 8.0 },
  { label: 'Thamrin 10 Interior Garden', x: -410.0, z: 142.0, minClr: 8.0 },
  { label: 'Thamrin 10 Retained Shelter Zone', x: -380.0, z: 142.0, minClr: 8.0 },
  { label: 'Thamrin 10 South Garden', x: -410.0, z: 161.0, minClr: 6.0 },
  { label: 'Thamrin 10 Rear Context Check', x: -330.0, z: 148.0, minClr: 12.0 },
  { label: 'Sari Pacific Arrival Terrace', x: -443.0, z: 238.0, minClr: 4.0 },
  { label: 'Gedung Jaya West Parking', x: -560.6, z: 314.0, minClr: 5.0 },
  { label: 'Bank Indonesia · eastern grove', x: -575.0, z: -112.0, minClr: 12.0 },
  { label: 'Bank Indonesia · western plaza', x: -649.0, z: -100.0, minClr: 14.0 },
  { label: 'Air Mancur Thamrin Central Plume', x: -515.3, z: -330.4, minClr: 12.0 },
  { label: 'Kebon Kacang East Commercial Court', x: -655.0, z: 325.0, minClr: 3.0 },
  { label: 'Kebon Kacang Mid Commercial Court', x: -652.0, z: 355.0, minClr: 5.0 },
  { label: 'Kebon Kacang West Commercial Court', x: -735.0, z: 325.0, minClr: 5.0 },
]);

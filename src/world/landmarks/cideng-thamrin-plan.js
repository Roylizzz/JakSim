// See docs/research/cideng-thamrin.md. Retire generated shells only while
// the same source/version of the estimate remains. Do not edit the atlas.
const WORKS = new Map([
  // Above the low canopy and first two sheds on the north construction line.
  ['ov_c2ad71752a','low'], ['ov_890df00911','low'], ['ov_f923244ae1','medium'],
  // Temporary yard at the water side, and the two stacked terrace-house fills.
  ['ov_f46923d707','low'], ['ov_4d226073da','low'], ['ov_9086b550f3','low'],
  // Between towers: below the actual lower connector, not a separate house.
  ['ov_cedbd09085','medium'],
]);

// Two machine-detected roof strips across the Topas/Lippo edge. Keep the
// measured traces; their use as open shelters and clearance are estimates.
// Do not replace any future tagged, surveyed or relocated building.
export function isTopasServiceRoof(r,q) {
  return (r.id==='ov_2913bfd7d1'||r.id==='ov_a575c3fa79') &&
    !r.n && !r.lm && !r.t && !r.lv && r.h===4.2 && r.hs===2 && r.rf===1 &&
    r.cf==='low' && r.prov?.source==='overture' && !r.prov.osmSourceId &&
    r.heightSource==='missing_procedural_estimate' && r.r?.length===1 &&
    r.r[0].length===8 && r.r[0].every((v,i)=>i%2
      ? v*q>=582.5 && v*q<=586.5 : v*q>=-542.5 && v*q<=-529);
}

export function isCidengWorksiteFill(r) {
  if (r.id==='w492893121') {
    // 2017 building=yes. The 10.5 m storey stack was a guess. 2025 imagery
    // and the updated OSM construction area show the east yard, not an office.
    return !r.n && !r.t && !r.lv && r.hs===2 && r.h===10.5 &&
      (!r.heightSource || r.heightSource==='legacy_compact_height_unprovenanced') &&
      r.r?.length===1 && r.r[0].length===12;
  }
  const level=WORKS.get(r.id);
  return !!level && r.cf===level && !r.n && !r.t && !r.lv && r.hs===2 &&
    r.prov?.source==='overture' && !r.prov.osmSourceId &&
    r.heightSource==='missing_procedural_estimate';
}

// Keep the unfinished slab, gate, MRT B and service path clear both at boot
// and when the central district streams its curated trees.
export const CIDENG_WORKS_PAVING=[
  [-636,-593,743,766],[-660,-593,766,907],[-593,-517,822,834],
  [-593,-527.6,749,757],[-594,-527.6,727,748.9],[-557.5,-518,834,844.1],
];

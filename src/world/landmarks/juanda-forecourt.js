// North side of Jl. Ir. H. Juanda (w696175331), bank forecourt next to KFC.
// OSM 2026-12-05: w492968941, side lane w974536543. Esri/Vantor 2025-07-21
// https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/19/271142/417719
// Neither source supports two freestanding houses. Leave the bank and its
// canopy alone, and preserve packed indices and any later surveyed replacement.
export function isJuandaForecourtFill(r, buildings, q) {
  if (r.id !== 'ov_261cbcdd62' && r.id !== 'ov_86e7cdc8ca') return false;
  if (r.k !== 'b' || r.n || r.t || r.lv || r.lm || r.cf !== 'low' || r.hs !== 2 ||
      r.ovSrc !== 'gob' || r.prov?.source !== 'overture' || r.prov.osmSourceId ||
      r.heightSource !== 'missing_procedural_estimate' || r.r?.length !== 1) return false;
  // Site clipping slightly changes the corners between the two atlases.
  const ring = r.r[0];
  if (ring.length < 6 || !ring.every((v, i) => i % 2
    ? v * q >= -1855.5 && v * q <= -1849
    : v * q >= -265 && v * q <= -251.5)) return false;
  return buildings.some(b => b.id === 'w492968941' && !b._skipOverlap);
}

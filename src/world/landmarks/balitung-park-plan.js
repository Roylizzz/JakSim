// Only these unmeasured Overture predictions cover mapped hardcourts. Preserve
// OSM replacements, future measurements, named buildings and the adjacent roof.
// See docs/research/balitung-park.md.
export function isBalitungCourtGapfill(r) {
  return (r.id === 'ov_b3e2a97a7f' || r.id === 'ov_844566808e') &&
    r.heightSource === 'missing_procedural_estimate' && !r.n &&
    r.prov?.source === 'overture' && !r.prov.osmSourceId;
}

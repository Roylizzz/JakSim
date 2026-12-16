// No atlas mutation. The unlabelled Overture rectangle is directly on top
// of both open courts. Four other estimates occupy garden/sidewalk edges.
// Suppress only these observed candidates while the matching OSM wings
// exist: a surveyed, named or repurposed feature always survives.
const OWNER={
  ov_8df877bab9:'w492263530', ov_659bcd6394:'w492263530',
  ov_3fcc0268dc:'w127338668', ov_3caf1a54ee:'w486500801',
  ov_a6bc37887c:'w486500803',
};
export function isTheresiaCourtFill(r,buildings){
  const id=OWNER[r.id];
  return !!id && !r.n && !r.t && !r.lv && !r.lm && r.hs===2 &&
    (r.cf==='low' || r.cf==='medium') && r.heightSource==='missing_procedural_estimate' &&
    buildings.some(b=>b.id===id && !b._skipOverlap);
}


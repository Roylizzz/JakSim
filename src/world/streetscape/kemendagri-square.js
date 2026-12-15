// The public photographs in docs/research/kemendagri-public.md show the
// tiled apron, not a little residential roof. Scope to this single low-
// confidence gap fill and keep any surveyed or named replacement.
export function isKemendagriPlazaFill(r, buildings) {
  return r.id==='ov_38bc5363ee' && r.cf==='low' && !r.n && !r.t &&
    r.hs===2 && r.heightSource==='missing_procedural_estimate' &&
    buildings.some(b=>b.id==='w28706103');
}

// The plaza and native wind-animated cloth load in different stages.
export const KEMENDAGRI_FLAG = [27.34,-1401.65,10.1,.94];
export const KEMENDAGRI_PAVING = [4.75,38.25,-1403.6,-1389.1];

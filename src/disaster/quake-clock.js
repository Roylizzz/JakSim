// Presentation clock. Compress propagation outside the playable city while
// preserving differences in local arrival time and the physical spectrum.
export function phaseClock(q, src) {
  const d = Math.hypot(q.target.x-src.x,q.target.z-src.z);
  const r = Math.hypot(d,src.depth);
  const p = r/q.vp, s = r/q.vs;
  const start = Math.min(.65,p);
  const shear = start + Math.min(1.65, s-p);
  return { p: p-start, s: s-shear, l: d/1100-shear-.95 };
}
export const pDelay = (src,r,vp) => Math.max(0,r/vp-src.clock.p);
export const sDelay = (src,r,vs) => Math.max(.16,r/vs-src.clock.s);
export const longDelay = (src,d,s) => Math.max(s+.36,d/1100-src.clock.l);

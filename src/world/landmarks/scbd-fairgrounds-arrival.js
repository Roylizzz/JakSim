import { PLINTH_EMBED_Y as grade, strutBetween } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';

// Fairgrounds w123422055. North faces the south side of Eastway; the west
// edge follows the east side of the one-way w497634254. See research note.
// The two approach limits are offset from the actual carriageways, not a
// constant setback. In particular the west end has no room for a lay-by.
function verge(f, u, [x,z,bx,bz,width]) {
  const [px,pz] = f.P(u,0), dx=bx-x, dz=bz-z;
  return (dx*(pz-z) - dz*(px-x) - (width*.5+2.15)*Math.hypot(dx,dz)) /
    (f.v[0]*dz - f.v[1]*dx);
}

export function buildFairgroundsArrival(ctx, H, M, fid, n, w, tenant) {
  const { box, cyl, ext, LMK, matAndesite } = ctx;
  const { matScbdDark: frame, mat3DGold, mat3DWhite, putFrame3DText } = H;
  const put = (mat,g) => LMK.put(mat,g,fid);
  const part = (mat,...args) => put(mat,box(n,...args));
  const east = [-2229,4684.5,-2156,4676,5.4]; // w28197433
  const bend = [-2248,4692,-2229,4684.5,10.1]; // w760213441
  // One continuous paved walk. Recess the middle around the garden pass's
  // existing bed at -2221.16,4691.34, not a second row of furniture over it.
  const court = [[-23,-.17],[16.75,-.17],[16.75,verge(n,16.75,bend)],
    [5.45,verge(n,5.45,bend)],[4.92,4.1],[-2.65,4.1],
    [-5.5,verge(n,-5.5,east)],[-20.5,verge(n,-20.5,east)],[-23,7.28]];
  put(M.paving, ext([court.map(([u,v]) => n.P(u,v))],grade,.252));
  registerParcelExclusion(ctx,...n.P(-13,5.18),10,5.22,n.a,'fairgrounds-court');
  registerParcelExclusion(ctx,...n.P(6.9,1.93),9.85,1.97,n.a,'fairgrounds-walk');
  registerParcelExclusion(ctx,...n.P(9,4.95),3.48,1.13,n.a,'fairgrounds-entry');

  // Head, projecting blade and deep reveal are three different surfaces
  // in Gajah Bumi's entrance photograph. The door is BETWEEN shell fins.
  const door=-14.4;
  part(M.wood,-16.5,.58,3.88,11.4,1.96,.35);
  part(frame,-16.5,.57,5.81,11.47,.10,.44);
  putFrame3DText(n,door,.765,4.31,1,tenant,.97,.16,mat3DGold,fid);
  part(frame,-16.54,1.9,3.68,11.68,.26,4.86);
  part(M.wood,-16.54,2.12,3.56,11.30,.13,4.13);
  for (const du of [-21.05,-18.8,-16.55,-14.30,-12.05]) {
    for (const dv of [1.19,3.38]) put(M.warm,cyl(...n.P(du,dv),3.532,.04,.091,.091,8));
  }
  for (const u of [-21.99,-17.28,-11.52]) {
    part(frame,u,.35,.24,.32,3.46,1.02);
    part(M.wood,u,.91,.27,.24,3.29,.14);
  }
  part(matAndesite,door,-.10,.23,5.4,.12,1.67);
  part(M.metal,door,-.36,3.16,5.48,.22,1.26);
  for (const s of [-1,1]) {
    part(frame,door+s*1.55,-.79,.34,.112,2.91,.32);
    part(M.metal,door+s*.12,-.73,1.13,.063,.97,.08);
    for (const y of [1.14,2.01]) part(M.metal,door+s*.12,-.86,y,.053,.068,.25);
  }
  // Right-hand return: solid backing behind a separate bronze blade screen.
  part(frame,-6.62,.55,.24,8.36,5.6,.21);
  part(M.wood,-6.62,.73,5.79,8.41,.13,.55);
  part(matAndesite,-6.62,.74,.24,8.4,.19,.52);
  for (let i=0;i<28;i++) part(M.wood,-10.67+i*.30,.79,.405,.103,5.40,.32);
  const plants=[];
  for (const [u,v,len,depth,num] of [[-19.63,1.47,4.03,1.28,5],[-3.35,1.69,1.36,1.22,2]]) {
    part(frame,u,v,.24,len,.39,depth);
    part(M.planting,u,v,.62,len-.15,.066,depth-.15);
    for(let i=0;i<num;i++) {
      const [x,z]=n.P(u+len*((i+.5)/num-.5),v+.09*(i%2));
      plants.push([x,.676,z,i*.97,.77,.72+i%3*.24,.72,.16,.39,.14,'shrubPucuk']);
    }
  }
  submitScbdPlanting(ctx,'scbd-fairgrounds',plants);
  // Flank the pedestrian throat with the granite apron shoulders. No painted
  // road access, invented parking stalls, or posts across the pedestrian line.
  for(const u of [-19.62,-8.92]) {
    part(matAndesite,u,5.99,.236,2.81,.058,7.56);
    part(M.metal,u,4.52,.282,2.72,.037,.28);
    for(let i=-4;i<=4;i++) part(frame,u+.28*i,4.52,.31,.12,.025,.235);
  }

  // Shared event directory, not an assertion about the Bengkel door. Pull
  // both its feet and the fascia in from the public strip at the bend.
  const gate=8.64;
  part(frame,gate,1.28,3.47,15.07,.39,3.84);
  part(frame,gate,3.12,3.73,15.12,2.34,.32);
  putFrame3DText(n,gate,3.29,4.83,1,'FAIRGROUNDS',.93,.16,mat3DWhite,fid);
  putFrame3DText(n,gate,3.29,3.97,1,'BENGKEL SPACE',.59,.12,mat3DWhite,fid);
  for (const du of [1.62,15.66]) {
    part(frame,du,2.71,grade,.28,3.68,.33);
    part(M.wood,du,2.91,.245,.25,3.27,.105);
    put(frame,strutBetween(n.P3(du,2.66,2.85),n.P3(du,1.87,3.55),.13,.13));
  }
  part(M.warm,gate,2.92,3.39,13.77,.11,.11);
  part(matAndesite,gate,-.03,.238,5.41,.105,1.6);

  if (!w) return;
  // Follow the clipped 49.8 m west wall, not its untrimmed atlas outline
  // which spans the road. The tightest section has only 2.85 m to asphalt.
  const walk=[[-22.4,-.08],[-22.4,1.17],[-20.5,2.12],[20.5,2.12],[22.4,1.17],[22.4,-.08]];
  put(matAndesite,ext([walk.map(([u,v])=>w.P(u,v))],grade,.227));
  registerParcelExclusion(ctx,...w.P(0,1.04),22.4,1.11,w.a,'fairgrounds-service');
  const side=(mat,...args)=>put(mat,box(w,...args));
  side(M.metal,0,2.015,.213,40.88,.052,.16);
  // Rain-screen above the service walk, with a continuous drip edge and
  // wall plates rather than free-standing footings in the narrow passage.
  side(M.roof,0,.73,3.29,23.08,.21,2.45);
  side(M.metal,0,1.95,3.22,23.21,.32,.12);
  for(const u of [-8.30,-2.77,2.77,8.30]) {
    side(frame,u,.49,2.43,.16,.88,.23);
    put(frame,strutBetween(w.P3(u,.52,2.46),w.P3(u,1.75,3.34),.13,.13));
  }
}

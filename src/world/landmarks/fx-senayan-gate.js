import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import { put3DText } from './text-3d.js';

// fX's private Senayan Gate, not GBK's public gateway or the mall's Sudirman
// entrance. Both photos show the black slats, pale letters, amber rules and
// planted margins. The parking-full barrier is temporary. Dimensions inferred.
// https://www.antaranews.com/berita/744320/pengunjung-penutupan-asian-games-diimbau-tak-parkir-di-fx-sudirman
// https://kumparan.com/kumparannews/pengunjung-belum-terima-booster-masih-boleh-masuk-ke-fx-sudirman-1yTq4fBmmql
export function buildFxSenayanGate(ctx, fid, m) {
  const roads = getRoadCorridorIntel(ctx);
  const drive = roads?.getRoad?.('w1040478742');
  if (!drive || drive.c !== 'service' || drive.y || drive.underpass || drive.pts.length !== 2) return;
  const [a, b] = drive.pts;
  // +v follows the private drive inward. Never put the portal on Pintu Satu
  // or across the adjacent ministry lane if the atlas changes.
  if (Math.hypot(a[0]+2605.5,a[1]-4465.5)>1 || Math.hypot(b[0]+2618,b[1]-4476.5)>1) return;
  const { frame, box } = ctx.LK;
  const f = frame(...a, Math.atan2(a[0]-b[0], b[1]-a[1]));
  const sides = [-2.91, 2.91];
  if (sides.some(u => !roads.checkSegmentSpanClear(...f.P(u,6.5), ...f.u, .60, 5, .18))) return;

  const bar = (mat,...args) => ctx.LMK.put(mat,box(f,...args),fid);
  const planting = [];
  for (const u of sides) {
    bar(m.paver,u,6.5,-.12,1.18,.43,10);
    bar(m.black,u,4.5,.31,.52,4.49,1.08);
    // The deep fins frame the opening and continue across the head.
    for (const offset of [-.39,-.19,.01,.21,.41])
      bar(m.steel,u+offset,4.5,.31,.075,5.86,1.25);
    for (const v of [2.45,6.2,7.75,9.3,10.85]) {
      const [x,z]=f.P(u,v);
      // Dark rectangular troughs, rather than terracotta urns.
      bar(m.steel,u,v,.31,.94,.64,1.19);
      bar(m.black,u,v,.95,.83,.04,1.08);
      planting.push([x,.99,z,f.a+v,.75,v===6.2 ? 1.1 : .78,.75,.17,.39,.13,
        v===6.2 ? 'shrubPalm' : 'shrubPucuk']);
    }
  }
  bar(m.black,0,4.5,4.8,5.34,1.24,1.08);
  for (let i=-13;i<=13;i++) bar(m.steel,i*.18,4.5,4.75,.074,1.42,1.25);
  const [x,z]=f.P(0,3.87);
  const span = put3DText(ctx.LMK,m.white,'SENAYAN GATE',x,5.16,z,-f.v[0],-f.v[1],.49,.08,fid,.075,.15);
  for (const s of [-1,1]) {
    const start=span/2+.14;
    bar(m.amber,s*(start+3.19)/2,3.87,5.35,3.19-start,.12,.10);
  }
  // Link the planted gate to the Pintu Satu pavement and the private
  // internal lane. The striped crossing is visible in the operator-side
  // photo above. Its exact position is fitted to clear the two real drives.
  const free=(u,v,w,d)=>roads.checkSegmentSpanClear(...f.P(u,v),...f.u,w/2,d/2,.22);
  const bed=(u,v,w)=>{
    if(!free(u,v,w,1.28)) return;
    bar(m.steel,u,v,-.09,w,.62,1.28);
    bar(m.black,u,v,.53,w-.22,.065,1.06);
    const n=Math.floor(w/1.05);
    for(let i=0;i<n;i++) {
      const [px,pz]=f.P(u+((i+.5)/n-.5)*w,v);
      const palm=i%5===2;
      planting.push([px,.595,pz,f.a+i*.73,.96,palm?1.12:.64,.96,.16,.38,.12,
        palm?'shrubPalm':'shrubPucuk']);
    }
  };
  if (free(5,7.4,3,14.5)) {
    bar(m.paver,5,7.4,-.08,3,.39,14.5);
    for(let i=0;i<14;i++) bar(m.yellow,5,1+i,.309,2.28,.024,.48);
    if (free(16.75,2.65,20.5,2.5)) {
      bar(m.paver,16.75,2.65,-.08,20.5,.39,2.5);
      bar(m.steel,16.75,1.6,.308,20.5,.026,.115);
      for (const u of [10.3,18.7,24.4]) bed(u,4.55,4.55);
    }
  }

  // The public verge along the Gedung D frontage sits BETWEEN the two
  // parallel roads, not in the ministry service lane. Planting and dark piers
  // reference the campus frontage, not the unconfirmed location of a gate.
  // https://www.kompas.com/edu/read/2025/02/05/170313671/rencana-pemotongan-anggaran-kemdiktisaintek-rp-225-triliun-disebut-terbesar
  if (roads.getRoad('w1465243234') && free(-33,-.25,30,2.9)) {
    bar(m.paver,-33,-.25,-.08,30,.37,2.9);
    bar(m.steel,-33,-1.46,.289,30,.024,.13);
    for (const u of [-43.5,-32.5,-22.7]) {
      bed(u,1.85,7.8);
      if (!free(u,2.95,8.3,.45)) continue;
      for (const off of [-4,0,4]) {
        bar(m.steel,u+off,2.95,-.08,.43,1.91,.44);
        bar(m.paver,u+off,2.95,1.83,.5,.14,.5);
      }
      for(const h of [.42,1.64]) bar(m.black,u,2.95,h,8,.092,.1);
    }
  }
  ctx.streetStreamer?.enqueueShrubs?.('fx-senayan-gate',planting);
}

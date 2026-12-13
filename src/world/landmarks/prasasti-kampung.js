import { civicKit } from './civic-kit.js';

// Kebon Jahe Kober. OSM supplies the quadrilaterals and lanes.
// https://www.google.com/maps/@-6.17266,106.81968,195m/data=!3m1!1e3
// Satellite: compact runs of muted roofs; finishes, openings and pitch are
// interpretations, not surveyed addresses. Keep party walls blind.
export const PRASASTI_KAMPUNG_CURATION = {
  w501954695: { n: '', h: 10.5, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w501954693: { n: '', h: 7, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w501954696: { n: '', h: 3.5, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w493617101: { n: '', h: 7, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w493617090: { n: '', h: 7, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w493617129: { n: '', h: 3.5, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w493617076: { n: '', h: 7, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w493617095: { n: '', h: 7, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w493617149: { n: '', h: 7, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w493617152: { n: '', h: 3.5, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w493617143: { n: '', h: 3.5, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w501954687: { n: '', h: 3.5, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w501954686: { n: '', h: 7, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w493617134: { n: '', h: 3.5, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w493617083: { n: '', h: 3.5, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w493617086: { n: '', h: 3.5, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w493617094: { n: '', h: 7, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w496828079: { n: '', h: 7, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w496828086: { n: '', h: 3.5, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w496828154: { n: '', h: 7, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w496843585: { n: '', h: 3.5, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w496843589: { n: '', h: 3.5, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w501954688: { n: '', h: 3.5, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w501954698: { n: '', h: 3.5, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w501954689: { n: '', h: 3.5, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w501954690: { n: '', h: 7, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
  w496828140: { n: '', h: 3.5, st: 6, t: 'house', own: true, note: 'Kebon Jahe Kober. Jejak OSM, fungsi hunian dan detail fasad taksiran.' },
};

const directions = { N:[0.3,-0.95], S:[-0.3,0.95], W:[-0.95,-0.3] };
const mix = (a,b,t) => [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const xyz = ([x,z],y) => [x,y,z];
const distance = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);

export function initPrasastiKampung(ctx) {
  const {addDet, LMK, tileM:tile, roofLM:seam, matCoolGrey:zinc,
    matAndesite:slate, matDarkCharc:iron, matSolar:glass, woodLM:wood} = ctx;
  const { tones, cream, brick, pave, deck, path } = civicKit(ctx);
  const pale = tones[2], stone = tones[0];
  const {edges,box,ext,tris,quad,safeInset,hollowParapet} = ctx.LK;

  function home({ring,fid}, id, face, tone, flank) {
    const put = (m,g) => LMK.put(m,g,fid);
    const h = PRASASTI_KAMPUNG_CURATION[id].h;
    const flat = h === 10.5;
    const levels = h/3.5;
    const facing = (r,dir) => {
      const [x,z] = directions[dir];
      const score = e => e.n[0]*x+e.n[1]*z;
      return edges(r).sort((a,b)=>score(b)-score(a))[0];
    };
    const base = safeInset(ring,0.18);
    const k = base.indexOf(facing(base,face).a);
    const [a,b,c,d] = [...base.slice(k),...base.slice(0,k)];
    const depth = Math.min(distance(a,d),distance(b,c));
    const porch = Math.min(depth*0.19,flat?1.55:1.07);
    const walls = [mix(a,d,porch/distance(a,d)),mix(b,c,porch/distance(b,c)),c,d];
    const wall = [stone,cream,brick,pale][tone];
    const finish = [seam,zinc,path,tile][tone];
    const eave = h-(flat?0.47:Math.min(1.03,0.12*Math.min(distance(a,b),depth),levels===1?0.63:1));
    put(slate,ext([base],-0.14,0.23));
    put(wall,ext([walls],0.23,eave-0.13));
    put(flat?slate:iron,ext([base],eave-0.13,eave));
    // Concrete tie beams follow the actual party-wall line; no false openings.
    for(let j=1;j<levels;j++) {
      put(tone===2?pave:deck,ext([ctx.LK.offR(walls,0.066)],j*3.5-0.23,j*3.5-0.045));
    }

    function bays({fr,l},entry) {
      const n = Math.max(2,Math.round(l/(flat?3.1:2.48)));
      const span = l/n;
      const door = tone%2?n-1:0;
      const bay = (m,u,v,y,w,ht,d) => put(m,box(fr,u,v,y,w,ht,d));
      for(let j=0;j<levels;j++) for(let i=0;i<n;i++) {
        const u = span*(i+0.5);
        const y = j*3.5;
        if(entry && j===0 && i===door) {
          const w = Math.min(flat?1.85:1.03,span-0.27);
          bay(iron,u,-0.025,0.23,w+0.14,2.2,0.075);
          bay(wood,u,-0.075,0.24,w,1.88,0.05);
          bay(glass,u,-0.074,2.16,w,0.2,0.045);
          bay(stone,u,-porch*0.32,0.23,w+0.08,0.09,porch*0.63);
        } else {
          const w = Math.min(span*0.66,1.86);
          bay(glass,u,-0.038,y+1.04,w,1.23,0.09);
          bay(iron,u,-0.094,y+1.03,0.065,1.26,0.058);
          bay(pale,u,-0.068,y+0.95,w+0.12,0.095,0.15);
          bay(slate,u,-0.054,y+2.28,w+0.14,0.095,0.14);
        }
      }
      if(!entry) return;
      // A dropped, pitched sheet only where the recessed frontage has depth.
      if (levels>1) {
        const P = (u,v) => fr.P3(u,v,2.94+0.23*v);
        const v = -porch*0.89;
        put(finish,tris(quad(P(0.22,0),P(l-0.22,0),P(l-0.22,v),P(0.22,v)),true));
        bay(iron,l/2,v,2.84+0.23*v,l-0.44,0.105,0.08);
        for (const u of [0.3,l-0.3]) bay(slate,u,v+0.065,0.23,0.105,2.68+0.23*v,0.105);
      }
    }
    bays(facing(walls,face),true);
    if(flank) bays(facing(walls,flank),false);
    if(flat) {
      put(deck,hollowParapet(base,eave,h-0.105,0,0.2));
      put(stone,hollowParapet(base,h-0.105,h,0.034,0.27));
      // Expansion strips on the exposed deck; no assumed roof equipment.
      for(const u of [0.25,0.5,0.75]) {
        const near=mix(a,b,u), far=mix(d,c,u);
        const fr=ctx.LK.frame(near[0],near[1],Math.atan2(far[1]-near[1],far[0]-near[0]));
        const len=distance(near,far);
        put(iron,box(fr,len/2,0,eave-0.014,len-0.54,0.045,0.075));
      }
      return;
    }
    // Low gables along the longer surveyed axis; no rectangular OBB overhang.
    const [p,q,r,s] = depth>distance(a,b)?[a,b,c,d]:[b,c,d,a];
    const mid = (p,q) => xyz(mix(p,q,0.5),h);
    const A=xyz(p,eave), B=xyz(q,eave), C=xyz(r,eave), D=xyz(s,eave);
    const F=mid(p,q), G=mid(r,s);
    put(finish,tris([...quad(A,F,G,D),...quad(F,B,C,G)]));
    put(wall,tris([A,F,B,D,C,G],true));
    const cap = (p,q,t) => xyz(mix(p,q,t),h-0.023*(h-eave)+0.034);
    const L=cap(p,q,0.4885), R=cap(p,q,0.5115), U=cap(s,r,0.5115), V=cap(s,r,0.4885);
    const lip = ([x,y,z]) => [x,y-0.05,z];
    put(tone===3?tile:iron,tris([...quad(L,R,U,V),...quad(L,V,lip(V),lip(L)),...quad(U,R,lip(R),lip(U))]));
  }

  // Gang I (w496643307)
  addDet('w501954695', b => home(b, 'w501954695', 'N', 0, 'W'));
  addDet('w501954693', b => home(b, 'w501954693', 'N', 1));
  addDet('w501954696', b => home(b, 'w501954696', 'S', 2));
  addDet('w493617101', b => home(b, 'w493617101', 'N', 0));
  addDet('w493617090', b => home(b, 'w493617090', 'S', 3));
  addDet('w493617129', b => home(b, 'w493617129', 'N', 2));
  addDet('w493617076', b => home(b, 'w493617076', 'S', 0));
  addDet('w493617095', b => home(b, 'w493617095', 'S', 1));
  addDet('w493617149', b => home(b, 'w493617149', 'S', 2));
  addDet('w493617152', b => home(b, 'w493617152', 'S', 3));
  addDet('w493617143', b => home(b, 'w493617143', 'S', 1));
  // Gang II (w496643306)
  addDet('w501954687', b => home(b, 'w501954687', 'S', 0));
  addDet('w501954686', b => home(b, 'w501954686', 'S', 3));
  addDet('w493617134', b => home(b, 'w493617134', 'S', 2));
  addDet('w493617083', b => home(b, 'w493617083', 'S', 1));
  addDet('w493617086', b => home(b, 'w493617086', 'S', 0));
  addDet('w493617094', b => home(b, 'w493617094', 'S', 2));
  addDet('w496828079', b => home(b, 'w496828079', 'N', 1));
  addDet('w496828086', b => home(b, 'w496828086', 'N', 0));
  addDet('w496828154', b => home(b, 'w496828154', 'N', 3));
  addDet('w496843585', b => home(b, 'w496843585', 'N', 0));
  addDet('w496843589', b => home(b, 'w496843589', 'S', 1));
  addDet('w501954688', b => home(b, 'w501954688', 'S', 2, 'W'));
  // Tanah Abang I (w674374086 / w674374091)
  addDet('w501954698', b => home(b, 'w501954698', 'W', 3));
  addDet('w501954689', b => home(b, 'w501954689', 'W', 1));
  addDet('w501954690', b => home(b, 'w501954690', 'W', 0));
  addDet('w496828140', b => home(b, 'w496828140', 'W', 2));
}

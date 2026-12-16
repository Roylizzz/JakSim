import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { measure3DText, put3DText } from './text-3d.js';

// Seven exterior envelopes along Gatot Subroto. See docs/research/pejompongan-bpk.md.
// The first six use the existing DPR registry; only the small garage was unowned.
export const PEJOMPONGAN_BPK_CURATION = {
  w493554979: { n: 'Gedung Parkir · Pejompongan', h: 10.5, lv: 3, rf: 0, st: 3, t: 'parking', own: true,
    note: 'Tiga tingkat dari data peta. Atap ringan tertutup; detail kisi dan tinggi merupakan estimasi.' },
};

export function pejomponganBpk(ctx, palette) {
  const { LMK } = ctx;
  const { frame, ext, box, cyl, edges, hip, safeInset, hollowParapet } = ctx.LK;
  const { white, cream, silver, stone, blue, dark, teal, iron, slate, tile, gold } = palette;
  // Baseline of w500845415: along the street to the SE, +v towards the boulevard.
  // Adjacent hosts share cadastral edges. Insets, not a scaled bounding box, keep
  // their base slabs clear of one another even at the concave return of Arsip.
  const deck = palette.deck ?? silver;
  const axis = frame(-2762, 2430.5, Math.atan2(75.5, 59.5));
  const rect = (f, a, b, c, d) => [f.P(a,c), f.P(b,c), f.P(b,d), f.P(a,d)];
  const slab = (id,m,ring,y,top) => LMK.put(m,ext([ring],y,top),id);
  const bar = (id,m,f,...args) => LMK.put(m,box(f,...args),id);
  const rim = (id,m,r,y,top,w) => LMK.put(m,hollowParapet(r,y,top,0,w),id);
  const plinth = ({fid,ring},inset=.24) => {
    const r = safeInset(ring,inset);
    slab(fid,stone,r,-.16,.56);
    return r;
  };
  const roof = (id,r,top,wall=white) => {
    slab(id,wall,r,top-1.4,top-1.04);
    slab(id,deck,safeInset(r,.22),top-1.04,top-.85);
    rim(id,wall,r,top-1.04,top,.39);
  };
  // Lower spandrels: deep glass behind a few broad concrete piers rather than
  // an illuminated skin wrapped around the roof, or one object per window.
  function bays(id,r,y,top,n,glass,wall,spacing,pier,ratio) {
    const pitch=(top-y)/n;
    slab(id,glass,safeInset(r,.62),y,top);
    for(let j=0;j<n;j++){
      const base=y+j*pitch;
      slab(id,wall,r,base,base+pitch*ratio);
    }
    for(const e of edges(r,spacing*1.35)) {
      const count=Math.max(2,Math.round(e.l/spacing));
      for(let j=0;j<=count;j++){
        const s=pier*.62+(e.l-pier*1.24)*j/count;
        bar(id,wall,e.fr,s,.37,y,pier,top-y,.84);
      }
    }
  }
  function letters(id,f,u,v,normal,y,width,size,mat){
    const [x,z]=f.P(u,v);
    const lines=['BADAN PEMERIKSA KEUANGAN','REPUBLIK INDONESIA'];
    const h=Math.min(size,width/measure3DText(lines[0],1,.09));
    for(const [i,line] of lines.entries())
      put3DText(LMK,mat,line,x,y+(1-i)*h*1.29,z,...normal,h,.095,id,.09,.055);
  }
  function tower(b) {
    const { fid }=b, r=plinth(b);
    // Low white ribbons extend to the irregular base; the upper blue volume
    // steps away from the notch. Only the SE flank carries continuous blades.
    const t=rect(axis,98.1,132.1,-32.65,-.68);
    bays(fid,r,.56,27.2,7,blue,white,7.8,.84,.52);
    slab(fid,white,r,27.2,27.68);
    slab(fid,deck,safeInset(r,.46),27.68,27.83);
    slab(fid,blue,safeInset(t,.56),27.83,74.1);
    for(let j=0;j<12;j++){
      const y=27.83+j*(74.1-27.83)/12;
      bar(fid,silver,axis,131.87,-16.68,y,.97,.29,30.74);
      bar(fid,silver,axis,98.35,-16.68,y,.84,.23,30.68);
    }
    for(let j=0;j<5;j++)
      bar(fid,white,axis,98.96+j*8.07,-1.02,27.83,(j===0 || j===4) ? .94 : 1.21,46.27,.91);
    for(let k=1;k<24;k++) if(k%6){
      const u=98.96+k*8.07/6;
      bar(fid,silver,axis,u,-1.03,27.83,.115,46.27,.55);
    }
    for(let k=1;k<8;k++)
      bar(fid,silver,axis,98.96+k*4.04,-32.41,27.83,.48,46.27,.84);
    // The opaque return of the crown supports both lines of raised type.
    slab(fid,white,t,74.1,78.6);
    roof(fid,t,80);
    letters(fid,axis,115.1,-.68,axis.v,75.32,26.8,1.29,iron);
    letters(fid,axis,132.1,-16.665,axis.u,76.42,22.9,1.05,iron);
    for(let j=0;j<5;j++)
      bar(fid,silver,axis,132.18,-16.665,74.56+j*.22,.17,.105,26.5);
    // Asymmetric pale deck, no protruding yellow ring over the parapet.
    bar(fid,silver,axis,108.6,-17.5,79.1,16.1,.42,25);
    bar(fid,silver,axis,123.16,-16.2,79.1,12.7,.52,13.45);
    for(const v of [-29.4,-4.1])
      bar(fid,stone,axis,123.16,v,79.1,10.84,.59,1.27);
  }
  function umar(b) {
    const { fid }=b,r=plinth(b);
    // Original 11-storey composition: recessed lateral shoulders around the
    // raised central front. A long lower roof remains visible on both sides.
    bays(fid,r,.56,29.8,8,dark,white,6.6,1.39,.56);
    slab(fid,deck,r,29.8,30.08);
    const centre=rect(axis,22.2,74.8,-20.1,-.72);
    bays(fid,centre,30.08,40.14,3,dark,white,7.5,1.48,.52);
    slab(fid,white,centre,40.14,42.6);
    roof(fid,centre,44);
    letters(fid,axis,48.5,-.72,axis.v,40.33,22.4,.91,gold);
    for(const u of [14.4,82.6]){
      bar(fid,white,axis,u,-19.32,30.04,11.64,1.92,18);
      bar(fid,slate,axis,u,-10.26,30.3,9.75,1.36,.22);
    }
    // Shallow overhang, short walk and bearing columns stay on the building
    // side of the mapped carriageway (old canopy projected across it).
    bar(fid,cream,axis,48.5,1.1,-.12,16.4,.31,2.91);
    bar(fid,white,axis,48.5,.94,4.02,15.2,.43,3.36);
    for(const u of [42.3,54.7])bar(fid,stone,axis,u,1.94,.18,.52,3.87,.52);
    garden(fid);
  }
  function arsip(b) {
    const { fid }=b,r=plinth(b);
    // Flat staggered white masses and shorter connecting pieces, not a
    // continuous red hipped roof across the entire stepped cadastral lot.
    bays(fid,r,.56,11.1,3,dark,cream,5.5,.88,.51);
    slab(fid,deck,r,11.1,11.46);
    const west=rect(axis,-83.6,-42.4,-36.3,-6.45);
    const east=rect(axis,-24.4,-5.1,-37,-7.62);
    bays(fid,west,11.46,29,5,dark,white,5.76,.94,.54);
    roof(fid,west,30.4);
    bays(fid,east,11.46,21.4,3,dark,white,4.89,.81,.48);
    roof(fid,east,22.8);
    bar(fid,white,axis,-66,-29,29.53,10.7,.86,9.45);
    bar(fid,silver,axis,-14.8,-22.5,21.92,15.7,.51,26.12);
    for(let i=0;i<4;i++)
      bar(fid,slate,axis,-51.4+i*1.68,-20.6,29.54,1.21,.18,21.3);
  }
  function menara(b) {
    const { fid }=b,r=plinth(b);
    bays(fid,r,.56,25.2,7,dark,silver,5.9,1.27,.23);
    for(const e of edges(r,14)) {
      const n=Math.round(e.l/6.5);
      for(let j=0;j<=n;j++)
        bar(fid,white,e.fr,.95+(e.l-1.9)*j/n,.29,.56,1.05,24.64,.91);
    }
    roof(fid,r,26.6);
    const f=frame(-2741,2347,Math.atan2(9.5,33));
    bar(fid,silver,f,13.3,10.4,25.72,16.8,.54,14.2);
    bar(fid,white,f,29.15,6.5,25.71,8.8,.82,7.3);
  }
  function garage(b) {
    const { fid }=b,r=plinth(b,.93);
    const f=frame(-2743.5,2320,Math.atan2(-2.5,27.5));
    bays(fid,r,.56,9.71,3,slate,cream,5.68,.69,.33);
    slab(fid,white,r,9.71,10.15);
    // An opaque lightweight cover over the top floor, not rooftop parking.
    for(let j=0;j<15;j++)
      bar(fid,silver,f,2.3+j*1.46,9.17,10.13,1.43,.37,14.55);
  }
  function mosque(b){
    const { fid }=b,r=plinth(b);
    const f=frame(-2674.5,2396.5,.459);
    bays(fid,r,.56,8.03,2,dark,cream,3.47,.62,.34);
    slab(fid,white,r,8.03,8.34);
    // Square, double-tier tajug only above the prayer hall; end projections
    // retain low pale roofs rather than inheriting a scaled polygonal cap.
    const lower=rect(f,-15.32,10.62,14.1,39.1);
    slab(fid,white,lower,8.34,8.71);
    LMK.put(tile,hip(f,-15.32,10.62,14.1,39.1,8.71,14.23),fid);
    bar(fid,dark,f,-2.35,26.6,11.5,11.65,2.8,11.15);
    bar(fid,cream,f,-2.35,26.6,14.3,13.12,.36,12.94);
    LMK.put(tile,hip(f,-8.91,4.21,20.13,33.07,14.66,18.52),fid);
    LMK.put(gold,cyl(...f.P(-2.35,26.6),18.36,1.04,.137,.036,8),fid);
  }
  function bank(b) {
    const {fid}=b,r=plinth(b);
    bays(fid,r,.56,12.6,4,teal,cream,4.55,.75,.42);
    roof(fid,r,14);
    // Older street-side block; physical identity ≠ current branch occupancy.
    bar(fid,slate,axis,190.3,-10.16,13.12,39.3,.48,12.46);
    bar(fid,silver,axis,195.1,-20.06,13.13,14.5,.62,5.2);
  }
  function garden(id) {
    // Curved hedges leave the central public frontage legible. Native
    // vegetation follows the setting; no blanket over the existing roads.
    const shrubs = globalThis.window && (window.__EXTRA_SHRUBS ||= []);
    const trees = (ctx.state.EXTRA_TREES ||= []), start=trees.length;
    for (const [u,v,w] of [[-60,9,28],[-51,29.8,40],[25,14,30],[76,14,32],[99,24,27]]) {
      const [x,z]=axis.P(u,v);
      if(ctx.roadIntel?.findGroundRoadAtFootprint(x,z,axis.u[0],axis.u[1],w/2,2.19,.32,true))continue;
      registerParcelExclusion(ctx,x,z,w/2,2.19,axis.a,'bpk-verge');
      const border=[], soil=[];
      for(const s of [1,-1])for(let j=0;j<=6;j++){
        const t=s*(j-3)/3;
        border.push(axis.P(u+w*.5*t,v+1.23*t*t-s*.94));
        soil.push(axis.P(u+(w*.5-.22)*t,v+1.23*t*t-s*.69));
      }
      slab(id,cream,border,-.14,.31);
      slab(id,stone,soil,.31,.37);
      const count=Math.ceil(w/.95);
      for(let j=0;j<count;j++) {
        const t=(j-(count-1)/2)*1.94/count;
        const [sx,sz]=axis.P(u+(w*.5-.2)*t,v+1.23*t*t);
        const flowering=(j%10)<3;
        shrubs?.push([sx,.37,sz,axis.a,1.06,.81,.96,flowering ? .68 : .31,flowering ? .29 : .48,
          flowering ? .26 : .15,flowering ? 'shrubBloom' : 'shrubPucuk']);
      }
      for(const du of [-.34,0,.34]){
        const [tx,tz]=axis.P(u+w*du,v<16?v+4.45:v-4.35);
        if((ctx.roadIntel?.minGroundEdgeClearance(tx,tz,{maxDist:12})??12)<4.6)continue;
        if(trees.slice(start).some(([a,b])=>Math.hypot(a-tx,b-tz)<8.5))continue;
        trees.push([tx,tz,'palem',du===0 ? .91 : .82,1.1,2]);
      }
    }
  }
  return { tower, umar, arsip, menara, garage, mosque, bank };
}

import * as THREE from 'three';
import { northLanghamFrame } from './langham-tower.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';
import { strutBetween } from '../arch/tectonic-kernel.js';

// L6: ivory-pink parasols on shallow end ledges. The long infinity edge
// faces north, across the gap between the two towers, not along the hotel.
// Operator dimensions and photographic orientation: docs/langham-section.md.
export function buildLanghamCourt(ctx, fid, d, materials) {
  const { box, frame, hip, rect, hollowParapet }=ctx.LK;
  const { stone, light, teak, glass, bronze, water, glow, pink=light, lawn=stone }=materials;
  const f=frame(d.cx,d.cz,d.ang), y=d.yBase, half=d.L/2, depth=d.W/2;
  const put=(m,g)=>ctx.LMK.put(m,g,fid);
  const b=(m,...args)=>put(m,box(f,...args));
  // Glazed function rooms, lower solid datum, deep upper fascia and
  // upright bronze ribs carry the pool right out to the north lip.
  b(stone,0,0,-.14,d.L-.47,2.33,d.W-.47);
  b(glass,0,0,2.17,d.L-.88,y-3.28,d.W-.88);
  for (const h of [8.3,13.8,y-1.17]) b(stone,0,0,h,d.L-.31,.43,d.W-.31);
  for(let i=-9;i<=9;i++) b(bronze,i*1.73,-depth+.26,2.05,.16,y-2.62,.66);
  b(stone,0,0,y-.86,d.L,.76,d.W);
  b(teak,0,0,y-.12,d.L-.06,.12,d.W-.06);
  // Walk-in from the hotel to the deck: west enclosure open to the east.
  // The glazing of the original walk-out was solid across its whole path.
  b(light,-19.08,0,y-.35,6.41,.385,6.6);
  b(bronze,-19.09,0,y+3.24,6.51,.29,6.77);
  for(const s of [-1,1]){
    b(glass,-19.05,s*3.12,y,6.31,3.28,.14);
    for(const u of [-21.88,-18.94,-16.03]) b(bronze,u,s*3.12,y,.18,3.27,.22);
  }
  for(const [u,a,z] of [[-1,-depth,-3.11],[-1,3.11,depth],[1,-depth,depth]])
    b(glass,u*(half-.13),(a+z)/2,y,.14,1.12,z-a);
  b(glass,0,depth-.12,y,d.L-.18,1.12,.16);
  b(glass,0,-depth+.14,y,d.L-.11,1.02,.14);
  // One single 20.2 m outdoor basin. Two inset stone-edge plinths
  // and the round central marker belong to the same water feature.
  const lip=rect(f,-10.41,10.41,-12.88,-5.02);
  put(stone,hollowParapet(lip,y-.08,y+.19,0,.29));
  b(water,0,-8.95,y+.015,20.2,.15,7.24);
  put(glow,new THREE.TorusGeometry(.83,.052,5,32).rotateY(f.ry).translate(...f.P3(0,-12.71,y+1.01)));
  for (const s of [-1,1]) {
    b(stone,5.15*s,-5.42,y+.06,1.99,.31,2.19);
    b(light,5.15*s,-5.42,y+.37,2.02,.055,2.23);
    for(const v of [-11.33,-9.77,-8.21,-6.65]) {
      b(teak,9.91*s,v,y+.15,2.19,.19,1.04);
      b(pink,9.69*s,v,y+.34,1.64,.14,.98);
      put(pink,strutBetween(f.P3(s*10.41,v,y+.42),f.P3(s*11.02,v,y+1.18),.15,.98));
    }
    for(const v of [-10.51,-7.42]) {
      b(bronze,10.99*s,v,y,.087,2.46,.087);
      put(light,hip(f,s*10.99-1.52,s*10.99+1.52,v-1.41,v+1.41,y+2.26,y+2.73));
    }
    // Three shaded double beds per side of the central garden axis.
    for(const u of [s*2.86,s*5.81,s*8.76]) {
      b(teak,u,-1.15,y,2.17,.40,2.65);
      b(pink,u,-1.17,y+.4,2.09,.17,2.44);
      b(light,u,-1.15,y+2.54,2.55,.12,2.84);
      for (const a of [-1,1]) for (const z of [-1,1])
        b(bronze,u+1.19*a,-1.15+1.31*z,y,.097,2.57,.097);
    }
  }
  b(lawn,0,7.63,y,17.61,.075,10.88);
  const beds=[];
  const hedge=(u,v,w,d)=>{
    b(stone,u,v,y,w,.53,d);
    const count=Math.round(Math.max(w,d));
    for(let i=0;i<count;i++) {
      const t=(i+.5)/count-.5;
      const [x,z]=f.P(u+(w>d?t*w:0),v+(d>w?t*d:0));
      beds.push([x,y+.53,z,.54*i,.96,.83,.91,.32,.47,.15,'shrubPucuk']);
    }
  };
  for(const s of [-1,1]){
    hedge(s*12.96,-9,1.42,8.94);
    hedge(s*5.88,1,8.38,1.16);
    hedge(s*10.53,8.44,1.31,9.4);
    for (const [u,v] of [[12.96,-12.49],[12.96,-5.67],[10.53,5.49],[10.53,11.59]])
      (ctx.state.EXTRA_TREES ||= []).push([...f.P(s*u,v),'palem',.47,.2,3,y+.53]);
    b(light,s*1.48,1,y,.18,2.94,.32);
  }
  b(light,0,1,y+2.94,3.16,.2,.32);
  submitScbdPlanting(ctx,'langham-l6',beds);
}

// Looking south from the service lane: bronze letters over a dark
// skylit canopy, central black fountain, two doors to either side.
// https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.226984,106.806544&heading=185
export function buildLanghamArrival(ctx, fid, ring, mats, label) {
  const {box, cyl, tris, quad}=ctx.LK;
  const {edge, bronze, glass, gold, water, warm}=mats;
  // The northern wall of w513330871 is the oblique *short* wall.
  const f=northLanghamFrame(ctx,ring);
  const block=(m,...args)=>ctx.LMK.put(m,box(f,...args),fid);
  // Drop-off faces w1034685719. The apron tapers in plan with its kerb.
  const p=(u,v,y)=>f.P3(u,v,y);
  const a=p(-13.9,-.05,.53),b=p(12.9,-.05,.53),c=p(12.9,-7.32,.306),
    d=p(-9.7,-13.5,.306),e=p(-13.9,-12.88,.306);
  ctx.LMK.put(edge,tris([...quad(a,b,c,d),a,d,e]),fid);
  block(edge,-.65,-.88,.29,24.5,.25,1.88);
  block(glass,-.65,-3.38,6.65,24.2,.24,7.35);
  for(const v of [-.1,-2.40,-4.68,-7.04]) block(bronze,-.65,v,6.49,24.35,.56,.28);
  for(let i=-4;i<=4;i++) block(bronze,i*3-.65,-3.55,6.42,.21,.61,7.20);
  block(bronze,-.65,-7.13,6.58,24.55,.90,.42);
  block(warm,-.65,-7.27,6.49,23.9,.11,.10);
  label(f,-.65,-7.12,7.47,-1,'THE LANGHAM',1.58,.23,gold,fid,{track:.15,embed:.08});
  for(const u of [-8.1,5.65]) {
    block(bronze,u,.42,.51,5.64,4.99,2.09);
    block(glass,u,-.709,.54,5.14,4.57,.11);
    for(const du of [-2.46,-1.23,0,1.23,2.46]) block(bronze,u+du,-.8,.54,.105,4.61,.21);
    block(bronze,u,-.82,3.91,5.04,.13,.22);
    block(warm,u,-.82,4.87,4.90,.11,.15);
  }
  // The openwork canopy has triangular tiebacks and a deeper opaque border.
  for (const u of [-11.84,10.54]) {
    ctx.LMK.put(bronze,strutBetween(f.P3(u,.94,10.72),f.P3(u,-6.8,7.24),.20,.19),fid);
    block(bronze,u,-3.31,6.31,2.03,.85,7.65);
  }
  block(bronze,-.65,-6.04,6.31,23.19,.84,1.84);
  // Foundation fits on the building side of the kerb, not on the drive.
  const [x,z]=f.P(-3.68,-8.43);
  const stone=(h,t,r,m=bronze)=>ctx.LMK.put(m,cyl(x,z,h,t,r,r,24),fid);
  stone(.265,.57,1.97); stone(.83,.06,1.87,water);
  stone(.88,.46,1.41); stone(1.34,.08,1.52,edge);
  stone(1.42,.07,1.41,water); stone(1.49,.43,.88); stone(1.92,.075,.99,edge);
}

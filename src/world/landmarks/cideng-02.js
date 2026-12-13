import { put3DText } from './text-3d.js';
import { petojoPlanting } from './petojo-planting.js';
import { pointInRing } from '../arch/tectonic-kernel.js';

// NPSN 20104498: south side faces the official address Jl Lematang 2,
// not the nearer Siantar service wall. See docs/research/cideng-02.md.
export function lematangFace(LK,ring) {
  const edge=LK.edges(ring,32).sort((a,b)=>b.a[1]+b.b[1]-a.a[1]-a.b[1])[0];
  if(!edge)return null;
  const [a,b]=edge.a[0]<edge.b[0]?[edge.a,edge.b]:[edge.b,edge.a];
  return LK.frame((a[0]+b[0])*.5,(a[1]+b[1])*.5,Math.atan2(b[1]-a[1],b[0]-a[0]));
}

export function buildCideng02(ctx,{fid,ring},mint) {
  const { LK,LMK,matTerra:clay,matWhiteClean:white,matAndesite:stone,
    matCourtGreen:leaf,matDarkCharc:ink,matCoolGrey:steel,matCourtBlue:blue,
    matSolar:glass,woodLM:wood }=ctx;
  const { box,ext,hip,edges,offR }=LK;
  const f=lematangFace(LK,ring);
  if(!f)return;
  const put=(mat,g)=>LMK.put(mat,g,fid);
  const b=(mat,...args)=>put(mat,box(f,...args));
  const plants=petojoPlanting(ctx,'cideng-02-lematang',(x,z)=>pointInRing(x,z,ring));
  // Retain the mapped classroom envelope. Its outer line carries an
  // open, two-storey gallery with slab returns and doors behind it.
  const back=ring.map(([x,z])=> {
    const v=(x-f.cx)*f.v[0]+(z-f.cz)*f.v[1];
    return v>-2?[x-f.v[0]*2.12,z-f.v[1]*2.12]:[x,z];
  });
  put(stone,ext([ring],-.1,.36));
  put(mint,ext([back],.31,7.24));
  put(leaf,ext([offR(ring,.07)],3.54,3.82));
  put(leaf,ext([offR(ring,.24)],7.14,7.43));
  put(clay,hip(f,-26.4,26.4,-17.57,.72,7.42,10.52));
  b(clay,0,-8.425,10.43,34.85,.22,.31);
  // No unprotected upper doorway: guard spans the full edge, including
  // both end returns. The porch holds open, usable depth.
  b(leaf,0,-.14,3.8,51.93,.99,.21);
  b(white,0,-.13,4.765,52,.12,.29);
  for(const s of [-1,1])b(leaf,25.77*s,-1.11,3.8,.27,1.04,2.14);
  for(let j=0;j<=12;j++){
    const u=(j-6)*4.28;
    b(leaf,u,-.29,.3,.33,6.98,.41);
    b(white,u,-.29,.35,.47,.51,.51);
    if(j===12)continue;
    for(const y of [.35,3.78]){
      const x=u+2.14,door=j%2===1;
      b(leaf,x,-2.041,y+1,3.81,1.71,.22);
      b(glass,x,-1.935,y+1.09,3.62,1.48,.11);
      b(white,x,-1.83,y+.942,3.92,.12,.5);
      b(mint,x,-1.849,y+1.06,.105,1.53,.14);
      if(door) {
        b(leaf,x+1.3,-1.83,y,1.33,2.72,.55);
        b(wood,x+1.3,-1.535,y,.99,2.48,.096);
      }
    }
  }
  for(const e of edges(back,30)) if(e.a[1]<f.cz-4){
    const count=12;
    for(let i=0;i<count;i++)for(const y of [1.45,4.96]){
      const u=(i+.5)*e.l/count;
      put(glass,box(e.fr,u,-.041,y,2.84,1.49,.145));
      put(leaf,box(e.fr,u,-.21,y+1.43,3.24,.14,.52));
    }
  }
  // Paved assembly yard and border, not another occupied building.
  b(clay,0,9.1,.01,50.96,.219,18.52);
  b(blue,-3.8,8.59,.173,30.1,.09,10.68);
  for(const s of [-1,1]){
    b(white,-3.8,8.59+s*5.04,.257,29.56,.025,.104);
    b(white,-3.8+s*14.73,8.59,.257,.104,.025,10.1);
    b(stone,25.31*s,9.06,.205,.33,1.16,18.33);
  }
  b(white,-3.8,8.59,.257,.104,.025,10.12);
  for(const u of [-17,-9.1,-1.8,6.45,21.5]){
    b(white,u,17.09,.185,2.37,.42,1.61);
    b(wood,u,17.09,.525,2.13,.124,1.39);
    plants.tree(f.P(u,17.09),.635,'ketapang_tier',.61);
    for(const s of [-1,1])plants.shrub(f.P(u+s*.78,17.09),.615,.51,.51,'shrubPucuk');
  }
  // Hydroponic pipe rack photographed beside the courtyard. Planting
  // uses shared leafy clusters, never colored spheres or box hedges.
  for(const u of [-24.6,-20.48])b(steel,u,1.04,.22,.12,2.12,.14);
  for(let j=0;j<3;j++) {
    const y=.72+j*.57;
    b(white,-22.54,1.04,y,4.31,.18,.22);
    for(let k=0;k<6;k++)plants.shrub(f.P(-24.2+k*.66,1.04),y+.15,.33,.25,'shrubPucuk');
  }
  // Leave a clear 4 m crossing from the gate to the covered gallery.
  for(const [lo,hi] of [[-25.5,11.55],[16.1,25.5]]){
    const n=Math.ceil((hi-lo)/3.8);
    b(leaf,(lo+hi)/2,18.2,.12,hi-lo,.61,.37);
    b(leaf,(lo+hi)/2,18.2,1.87,hi-lo,.105,.13);
    for(let i=0;i<=n;i++)b(mint,lo+(hi-lo)*i/n,18.2,.2,.31,1.94,.33);
    for(let i=0;i<n*7;i++)b(steel,lo+(hi-lo)*(i+.5)/(n*7),18.2,.68,.054,1.22,.081);
  }
  b(stone,13.82,19.3,.01,4.61,.247,3.32);
  // A shallow graded crossing ends before the asphalt of w758987629.
  const ramp=box(f,13.82,22.6,.012,4.55,.245,3.4);
  const pos=ramp.getAttribute('position');
  for(let i=0;i<pos.count;i++){
    const v=(pos.getX(i)-f.cx)*f.v[0]+(pos.getZ(i)-f.cz)*f.v[1];
    if(pos.getY(i)>.1)pos.setY(i,v>22.6?.135:.254);
  }
  ramp.computeVertexNormals();
  put(stone,ramp);
  for(const u of [11.54,16.1])b(leaf,u,18.22,.12,.51,3.68,.67);
  b(white,13.82,18.23,3.13,5.43,.69,.84);
  b(leaf,13.82,18.22,3.79,6.28,.26,2.54);
  put(clay,hip(f,10.56,17.08,16.86,19.58,4.04,4.98));
  const [x,z]=f.P(13.82,18.681);
  put3DText(LMK,ink,'SDN CIDENG 02 PAGI',x,3.305,z,...f.v,.30,.094,fid,.085,.064);
  plants.flush();
}


import { PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { put3DText } from './text-3d.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';

// Tulodong Bawah X and the cul-de-sac w913431964. Whole-metre dimensions
// model the photographed sections; origins use each half-metre atlas ring.
// See docs/research/scbd-tulodong-x.md for sources and limits.
export function tulodongX(ctx,id,{fid,ring},m) {
  const {frame,box,hip,tris,quad}=ctx.LK;
  const x=Math.min(...ring.map(p=>p[0])),z=Math.min(...ring.map(p=>p[1]));
  const f=frame(x,z,0), put=(mat,g)=>ctx.LMK.put(mat,g,fid);
  const B=(mat,...a)=>put(mat,box(f,...a));
  const bottom=PLINTH_EMBED_Y, rows=[];
  const {stone,white,metal,timber,tile,glass,gray}=m;
  const base=(mat,u,v,w,d,top)=>B(mat,u,v,bottom,w,top-bottom,d);
  function apron(u,v,w,d,top) {
    base(gray,u,v,w,d,top);
    registerParcelExclusion(ctx,...f.P(u,v),w/2,d/2,0,'tulodong-'+id);
  }
  function bed(u,v,w,y,h=.42) {
    B(stone,u,v,y-.02,w,h,.54);
    const n=Math.ceil(w/.75);
    for (let i=0;i<n;i++) {
      const [px,pz]=f.P(u-w*.5+w*(i+.5)/n,v), s=.51+.085*(i%3);
      rows.push([px,y+h-.02,pz,px+pz,s,s*.91,s,.34,.49,.10,'shrubPucuk']);
    }
  }
  function panel(u,v,w,y,h,n,trim=metal) {
    B(glass,u,v,y,w,h,.14);
    for (let i=0;i<=n;i++) B(trim,u+(i/n-.5)*w,v+.09,y,.09,h,.12);
    for (const yy of [y,y+h*.66,y+h-.08]) B(trim,u,v+.095,yy,w,.08,.13);
  }
  function slats(u,v,w,y,h) {
    const n=Math.ceil(w/.23);
    for(let i=0;i<n;i++) B(metal,u+(i+.5)*w/n-w*.5,v,y,.135,h,.115);
    for(const yy of [y+.08,y+h-.18]) B(metal,u,v-.07,yy,w,.11,.09);
  }
  function hood(u,v,w,d,y,top) {
    B(white,u,v,y-.17,w,.2,d);
    put(tile,hip(f,u-w/2,u+w/2,v-d/2,v+d/2,y,top));
  }
  if(id==='w498717432') {
    // The named host is behind the street house. Its yard is reached from
    // the east at the lane head, not across the unrelated southern parcel.
    base(stone,4.75,3.75,9.5,7.5,.22);
    apron(5.72,8.93,7.62,2.86,.20);
    B(white,4.74,2.6,.21,9.44,3.1,5.18);
    for(const u of [1.15,8.34]) B(white,u,6.07,.21,2.29,2.94,1.89);
    for(const side of [-1,1]) {
      panel(4.75+side*1.68,6.39,1.68,.215,2.55,2,timber);
      bed(4.75+side*1.96,7.83,1.72,.2);
    }
    // Concrete return with a planted terrace and a single address fascia.
    B(white,4.75,5.06,2.81,9.62,.51,4.96);
    B(timber,4.75,7.54,2.76,4.85,.59,.13);
    const [sx,sz]=f.P(4.75,7.61);
    put3DText(ctx.LMK,metal,'TULODONG 18',sx,2.90,sz,0,1,.32,.075,fid,.10,.035);
    bed(5.25,7.08,6.68,3.32,.29);
    B(white,2.73,2.09,3.27,5.13,2.37,4);
    panel(2.7,4.13,4.22,3.34,2,4,timber);
    for(const u of [.51,4.9])B(white,u,5.12,3.3,.26,2.46,.26);
    hood(2.75,2.67,5.7,5.79,5.74,6.8);
  } else if(id==='w498717437') {
    // The original east edge crosses the cul-de-sac. Keep the annex to
    // the west of the lane's 4.5 m carriageway and its turning end.
    base(stone,2.38,3.42,4.62,6.7,.23);
    B(white,2.38,3.03,.22,4.58,3.26,5.92);
    B(gray,2.37,3.3,3.45,4.74,.22,6.74);
    for(const u of [.16,4.54]) B(white,u,6.36,.21,.2,3.3,.83);
    slats(2.36,6.38,4.16,.25,3.2);
    // Westward turn into the planted entry, independent of the road mesh.
    apron(.91,7.76,7.86,2.05,.185);
    apron(-1.47,5.34,2.96,2.80,.19);
  } else if(id==='w498717439') {
    // Street corner, observed white cornices and tall black gridded bays.
    // No joglo, no rear-facing commercial identity. Keep the alley side
    // deliberately solid, with recessed dark slats above the privacy wall.
    const u=9.45;
    base(stone,u,11.82,16.97,22.83,.30);
    apron(u,28.53,18.16,10.62,.16);
    B(white,u,10.89,.29,16.88,7.21,20.95);
    for (const y of [.30,3.86,7.24]) {
      B(white,u,21.97,y,17.41,.28,2.45);
      B(gray,u,23.17,y+.17,17.50,.075,.14);
    }
    for(const y of [.58,4.14]) {
      for(const x of [1.48,6.58,12.25,17.36]) B(white,x,22.37,y,.83,3.32,1.55);
      for(const x of [4.05,14.8]) panel(x,22.1,4.39,y,3.19,4);
      if(y>1) panel(u,22.1,4.97,y,3.12,4);
      else {
        B(timber,u,21.46,.56,2.95,2.96,.24);
        B(stone,u,23.53,.25,4.08,.19,1.24);
        B(stone,u,24.42,.15,4.42,.14,.73);
      }
    }
    hood(u,11.74,17.62,23.26,7.55,8.5);
    base(gray,18.46,17.04,.23,31.36,2.25);
    B(white,18.46,17.04,2.23,.30,.14,31.4);
    for(let i=0;i<18;i++) B(metal,17.99,7+i*.32,4.1,.19,2.85,.16);
    // Narrow segmented drainage cover inside the plot, not in the lane.
    for(let i=0;i<19;i++) base(stone,18.81,2.21+i*1.62,.40,1.57,.16);
    for(const x of [.64,7.42,18.44])base(white,x,32.83,.47,.49,2.51);
    base(gray,4,32.79,6.4,.27,1.96);
    slats(15.42,32.85,5.64,.15,2.13);
    bed(4.01,33.32,6.06,.16,.56);
    bed(2.23,25.42,3.39,.16,.45);
    // The cobble entrance rises gently through the open gate.
    const A=(x,v,h)=>f.P3(x,v,h);
    put(gray,tris(quad(A(7.71,33.84,.16),A(12.4,33.84,.16),
      A(12.4,24.75,.273),A(7.71,24.75,.273))));
  } else if(id==='w498717438'||id==='w498717440') {
    // Two unbranded low parcels. Keep the open court between the east
    // house's unequal back wings; a single rectangular roof would fill it.
    const east=id==='w498717440', w=east?14:9, u=w/2;
    const back=east?16.5:.2;
    base(stone,u,(back+23.3)/2,w-.18,23.3-back,.26);
    B(white,u,(back+21.6)/2,.24,w-.2,3.98,21.6-back);
    for(const x of [.33,u-.95,u+.95,w-.33]) B(timber,x,22.54,.24,.21,4.07,.24);
    panel(u*.49,21.82,u-1.44,.49,2.93,3,timber);
    panel(u*1.51,21.82,u-1.44,.49,2.93,3,timber);
    B(timber,u,21.66,.25,1.58,2.96,.22);
    hood(u,(back+23.5)/2,w+.3,23.89-back,4.26,east?6.4:5.5);
    if(east) for(const [a,b] of [[0,4.5],[9,12.5]]) {
      base(white,(a+b)/2,8.47,b-a-.10,16.3,4.12);
      hood((a+b)/2,8.28,b-a+.1,16.71,4.18,5.39);
    }
    const end=4888.9-z;
    apron(u,(23.3+end)/2,w,end-23.3,.18);
    const fence=end-1.27;
    base(white,.24,fence,.32,.40,1.93);
    base(white,w-.24,fence,.32,.40,1.93);
    slats(u*.51,fence,u-.44,.17,1.52);
    bed(u*.53,fence+.58,u-.84,.18);
    bed(w-1.2,24.64,1.92,.18);
  }
  if(rows.length) submitScbdPlanting(ctx,'tulodong-x-'+id,rows);
}

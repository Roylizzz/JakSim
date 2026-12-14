import { measure3DText } from './text-3d.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';

// One coarse OSM roof, two independent front doors. Aerial + location photos:
// docs/research/scbd-beer-garden.md. Do not stamp this kit onto a remapped site.
export function lot6NorthBays(ring) {
  if (ring?.length !== 4) return null;
  const xs=ring.map(p=>p[0]), zs=ring.map(p=>p[1]);
  const x=Math.min(...xs), z=Math.min(...zs);
  if (x!==-2024 || z!==4685 || Math.max(...xs)!==-1993.5 || Math.max(...zs)!==4700) return null;
  const split=x+11.8;
  const east=ring.map(([u,v])=>[Math.max(u,split),v]);
  if (!east.every(([u,v])=> (u===split || u===-1993.5) && (v===z || v>=4699.5))) return null;
  return {x,z,split,east};
}

export function buildBeerGarden(ctx,{fid,ring},m,label) {
  const site=lot6NorthBays(ring);
  if (!site) return false;
  const {frame,box,quad,tris,ext}=ctx.LK, f=frame(site.x,site.z,0);
  const put=(mat,geo,role)=>ctx.LMK.put(mat,geo,fid,{owner:'w1244186471.beer-garden',role});
  const b=(mat,x,z,y,w,h,d,role='structure')=>put(mat,box(f,x,z,y,w,h,d),role);
  const slab=(mat,points,y0,y1,role)=>put(mat,ext([points.map(([x,z])=>f.P(x,z))],y0,y1),role);
  const rows=[];
  // North and west drives curve around this corner. Ease back the stone
  // apron, then draw a continuous narrow path from the lane into the recess.
  slab(m.paving,[[0,.88],[1,0],[11.72,0],[11.72,14.46],[0,14.46]],.04,.34,'ground');
  slab(m.paving,[[5.9,0],[5.52,-1.92],[8.92,-1.82],[8.56,0]],.11,.338,'threshold');
  b(m.timber,7.18,2.05,.34,2.42,.035,4.10,'threshold');
  b(m.glass,7.18,4.08,.375,2.42,2.68,.12,'door');
  for (const x of [5.96,7.18,8.4]) b(m.iron,x,3.98,.375,.074,2.68,.10);
  for (const x of [7.03,7.33]) b(m.brass,x,3.97,1.1,.045,.54,.13);
  b(m.timber,8.43,2.22,.34,.16,2.88,3.78);
  b(m.timber,10.12,.51,.34,3.04,2.76,.18);
  for(const x of [8.48,10.08,11.59]) b(m.iron,x,.39,.34,.13,2.84,.18);
  b(m.glass,3.94,2.74,.34,3.9,3.24,.14);
  b(m.glass,2.03,7.97,.34,.14,3.30,10.31);
  for(const z of [2.74,6.04,9.34,12.64]) b(m.iron,1.92,z,.34,.13,3.42,.14);
  b(m.cream,6.45,13.55,.34,10.44,3.57,1.55);
  b(m.stone,11.52,7.33,.34,.32,3.65,13.64);

  // Raised timber box with recessed plinth and a narrow lit reveal, not a
  // solid brown wall. All planting uses the district's native shrub intake.
  function planter(x,z,y,w,d,n) {
    b(m.iron,x,z,y,w-.3,.25,d-.3,'planter');
    b(m.timber,x,z,y+.25,w,.80,d,'planter');
    b(m.soil,x,z,y+1.05,w-.16,.046,d-.16,'planter');
    for (let i=0;i<n;i++) {
      const t=(i+.5)/n-.5;
      const [u,v]=f.P(x+(w>d?w*t:0),z+(w>d?0:d*t));
      rows.push([u,y+1.096,v,.74*i,.69,.61+(i%3)*.11,.65,.14,.34,.13,i%3?'shrubPucuk':'shrubPalm']);
    }
  }
  planter(3.21,1.55,.34,5.11,1.10,8);
  planter(1.23,6.11,.34,1.10,7.94,12);
  b(m.light,3.21,1.1,.54,4.98,.056,.09,'reveal');
  b(m.light,.78,6.11,.54,.09,.056,7.66,'reveal');

  // Folded concrete balcony: a sloped lower lip, horizontal parapet and
  // cantilevered return. Vertices (not a tilted entire upper storey).
  const fascia=box(f,5.96,.19,3,11.44,2.32,.28);
  const pos=fascia.attributes.position;
  for(let i=0;i<pos.count;i++) if(pos.getY(i)<4) pos.setY(i,3.02+.80*(1-(pos.getX(i)-site.x)/11.68));
  fascia.computeVertexNormals();
  put(m.cream,fascia,'fascia');
  b(m.cream,.38,7.27,3.81,.28,1.51,13.88,'fascia');
  b(m.cream,6.10,7.26,3.83,11.16,.28,13.82,'deck');
  b(m.cream,6.10,14.25,3.81,11.16,1.48,.22,'fascia');
  b(m.cream,11.52,7.3,4.11,.32,1.2,13.90,'fascia');
  // Dark raised lettering with the distinct thin superscript plus. Label
  // right is local -X on a north-facing sign. No emulated sign texture.
  const text='BEER GARDEN', h=.56, track=.17;
  const plus=6.42-measure3DText(text,h,track)/2-.27;
  label(f,6.42,.045,4.30,-1,text,h,.091,m.iron,fid,{track,embed:.04});
  b(m.iron,plus,.011,4.59,.076,.57,.106,'superscript');
  for(const sign of [-1,1]) b(m.iron,plus+.166*sign,.011,4.838,.256,.076,.106,'superscript');
  // The high solid eastern return steps down to a steel lattice over a
  // shaded open terrace. Separate translucent roof and structure.
  b(m.cream,9.99,7.43,4.11,3.34,3.34,13.18,'return');
  b(m.glass,8.28,7.43,4.11,.14,2.75,11.98,'return');
  b(m.cream,9.74,7.32,7.45,3.86,.31,13.74,'return');
  b(m.roof,9.74,7.32,7.76,3.48,.08,13.39,'return');
  const roofY=x=>6.82+(x-.71)*.070;
  for(const x of [.71,4.26,7.81]) {
    const y=roofY(x);
    b(m.cream,x,7.20,y-.16,.098,.16,13.28,'trellis');
    for(const z of [.63,7.20,13.77]) b(m.cream,x,z,4.11,.109,y-4.26,.10,'trellis');
  }
  for(let i=0;i<=12;i++) {
    const beam=box(f,4.26,.63+i*1.095,roofY(4.26)-.025,7.46,.085,.086);
    const p=beam.attributes.position;
    for(let j=0;j<p.count;j++)p.setY(j,p.getY(j)+.07*(p.getX(j)-site.x-4.26));
    beam.computeVertexNormals();
    put(m.cream,beam,'trellis');
  }
  const pt=(x,z)=>f.P3(x,z,roofY(x)+.009);
  put(m.canopyGlass,tris(quad(pt(.58,.65),pt(7.97,.65),pt(7.97,13.75),pt(.58,13.75))),'skylight');
  planter(2.41,1.42,4.11,2.98,1.06,5);
  planter(1.35,10.93,4.11,1.01,4.31,7);
  for(const z of [4.1,7.38,10.67]){
    b(m.iron,5.60,z,4.11,.16,.77,.16,'seating');
    b(m.timber,5.60,z,4.88,1.08,.084,1.63,'seating');
    for(const x of [4.69,6.51]) b(m.timber,x,z,4.11,.47,.47,1.65,'seating');
  }
  submitScbdPlanting(ctx,'scbd-beer-garden',rows);
  return true;
}

import * as THREE from 'three';
import { PLINTH_EMBED_Y, pointInRing } from '../arch/tectonic-kernel.js';

// Lot 25: April 2025 west approach shows a black portico, burgundy spandrel,
// round grille and low planting + basin outside the covered threshold.
export function buildArthaArrival(ctx,{fid,ring},m,label) {
  const {frame,edges,box,ext,safeInset,cyl}=ctx.LK;
  const faces=edges(ring,15).map(e=>{
    const [x,z]=e.fr.P(e.l/2,0);
    return {...frame(x,z,e.fr.a+(pointInRing(...e.fr.P(e.l/2,.16),ring)?Math.PI:0)),w:e.l};
  });
  const west=faces.find(f=>f.v[0]<-.7);
  if(!west)return;
  const put=(mat,g)=>ctx.LMK.put(mat,g,fid);
  const B=(mat,...args)=>put(mat,box(west,...args));
  put(m.stone,ext([ring],PLINTH_EMBED_Y,.31));
  put(m.dark,ext([safeInset(ring,2.55)],.31,6.95));
  put(m.glass,ext([safeInset(ring,2.25)],6.95,15.98));
  for(const f of faces) {
    if(f===west)continue;
    for(const y of [6.18,13.92])put(m.stone,box(f,0,-.42,y,f.w-.24,.83,1.21));
    for(let i=-3;i<=3;i++)put(m.dark,box(f,i*f.w/8,-.61,.32,.64,15.6,1.32));
  }
  for(const u of [-17.2,-11.4,-5.7,5.7,11.4,17.2]) {
    B(m.dark,u,-.06,.31,.79,7.11,1.63);
    B(m.dark,u,-.41,8.87,.62,6.73,.81);
  }
  B(m.roof,0,-.58,6.95,west.w-.34,.40,3.98);
  B(m.red,0,1.25,7.30,west.w-.70,1.57,.38);
  B(m.dark,0,1.36,8.22,5.34,4.76,.24);
  B(m.stone,0,-.26,14.72,west.w-.31,1.26,2.65);
  const [cx,cz]=west.P(0,1.55);
  put(m.metal,new THREE.TorusGeometry(1.67,.11,5,28).rotateY(-west.a).translate(cx,10.57,cz));
  for(let i=-6;i<=6;i++){
    const dy=i*.244,w=Math.sqrt(Math.max(0,1.77**2-dy**2));
    for(const s of [-1,1]) B(m.metal,s*(2.55+w)*.5,1.54,10.57+dy,2.55-w,.041,.075);
  }
  label(west,0,1.10,14.97,1,'GEDUNG ARTHA GRAHA',.72,.11,m.metal,fid,{track:.09,embed:.035});
  const shrubs=[];
  for(const [u,w] of [[-14.5,9.5],[12.6,8.4]]){
    B(m.stone,u,.75,.29,w,.43,1.93);
    B(m.soil,u,.75,.69,w-.18,.08,1.72);
    for(let i=0;i<5;i++){
      const [x,z]=west.P(u+(i-2)*(w-.8)/5,.85);
      shrubs.push([x,.76,z,i,.72,.73,.66,.26,.42,.13,'shrubPucuk']);
    }
  }
  const [x,z]=west.P(8.9,1.40);
  put(m.dark,cyl(x,z,.32,.27,.84,.96,16));
  put(m.water,cyl(x,z,.537,.022,.70,.70,16));
  if(ctx.streetStreamer?.enqueueShrubs)ctx.streetStreamer.enqueueShrubs('scbd-artha-arrival',shrubs);
  else(globalThis.__EXTRA_SHRUBS ||= []).push(...shrubs);
}

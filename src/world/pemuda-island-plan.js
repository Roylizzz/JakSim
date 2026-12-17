// Bundaran Senayan. Esri World Imagery z19/271233/417682 and neighbouring
// tiles (WV02, acquired 2024-11-23, 0.5 m imagery): open asphalt mixing area,
// not a fenced two-lane BRT loop. Image-derived widths are approximate.
// Statue geometry: Galeri Nasional Indonesia, POROS, Patung Pemuda Membangun.
// OSM 453631210/453631214 are independent one-way ways; centre lines and node
// order remain authoritative. Width is an image estimate, not an engineering plan.
export const PEMUDA_POOL='w119773144', PEMUDA_PARK='w367667398', PEMUDA_WATER_Y=.91;
export const PEMUDA = { pool: [-3103.5,5046], statue:[-3110.6,5055], poolR:16.85, baseR:4.95, heading:25, plinthTop:6.6, top:24.9 };
const bus=new Set(['w453631210','w453631214']);
export function fitPemudaBusway(r) {
  if (!bus.has(r.id) || r.c!=='busway' || r.o!==1) return false;
  r.w=3.6; r.ln=1; return true;
}
export const openPemudaBusway=(id,x,z)=>bus.has(id) &&
  ((x+3103.5)*.59-(z-5046)*.81 < 51) && ((x+3103.5)*.59-(z-5046)*.81 > -46);
// A split of the OSM road is not a pedestrian crossing onto a fountain.
// Mapped crossings including the NW approach are still rendered independently.
export const islandEnd=(p)=>Math.hypot(p[0]+3103.5,p[1]-5046)<39;
// Aerial planting silhouette: clipped nested spear at the pointed NE end.
// Registered to pond/island geometry. No evidence for the old rows of flowers.
export const PARTERRE=[[-3090.4,5016.2],[-3086.7,5013.9],[-3087,5024.4],[-3088.8,5030],[-3091.2,5029],[-3090.2,5019.3],[-3097.9,5027.3],[-3100.2,5026.5],[-3103.2,5022.5],[-3101.1,5021.3],[-3099,5024.3]];
export function ownsPemudaArt(name,x,z) {
  return /pemuda membangun/i.test(name || '') && Math.hypot(x-PEMUDA.statue[0],z-PEMUDA.statue[1])<9;
}
export function pemudaJets() {
  const jets=[], [cx,cz]=PEMUDA.pool,[sx,sz]=PEMUDA.statue;
  for (let k=0;k<36;k++) {
    const t=(k+.35)*Math.PI/18, c=Math.cos(t), s=Math.sin(t);
    // Publication images establish the jets; count, lift and phasing approximated.
    const a=[cx+15.35*c,cz+15.35*s], b=[cx+11.25*c,cz+11.25*s];
    const u=Math.max(0,Math.min(1,((sx-a[0])*(b[0]-a[0])+(sz-a[1])*(b[1]-a[1]))/4.1**2));
    if(Math.hypot(a[0]+u*(b[0]-a[0])-sx,a[1]+u*(b[1]-a[1])-sz)<PEMUDA.baseR+1.15) continue;
    jets.push({a,b,height:3.4+.18*Math.cos(2*t),phase:k*2.39996});
  }
  return jets;
}

// The park and carriageways are separate survey features, rounded differently
// in the legacy and canonical atlases. Fit the raised toe to the travelled
// envelope, retaining the original shape wherever the two already agree.
const boundaryWays=new Set([...bus,'w449551296','w449551321','w449551322','w449627540','w652039570']);
export function fitPemudaVerge(ring,roads,pts2) {
  const sides=[];
  for(const rd of roads) {
    const r=rd.r||rd;if(!boundaryWays.has(r.id)||r.y||r.tn)continue;
    const p=rd.pl?.p||pts2(r.p),hw=bus.has(r.id)?1.8:r.w/2;
    for(let i=1;i<p.length;i++){
      const [x,z]=p[i-1],dx=p[i][0]-x,dz=p[i][1]-z,l2=dx*dx+dz*dz;
      if(l2>0)sides.push([x,z,dx,dz,1/l2,hw]);
    }
  }
  const inside=(x,z)=>sides.some(([a,b,dx,dz,inv,hw])=>{
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)*inv));
    return (x-a-t*dx)**2+(z-b-t*dz)**2<(hw+.84)**2;});
  const out=[];
  for(let j=0;j<ring.length;j++) {
    const a=ring[j],b=ring[(j+1)%ring.length],steps=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/1.25));
    for(let i=0;i<steps;i++) {
      const x=a[0]+i/steps*(b[0]-a[0]),z=a[1]+i/steps*(b[1]-a[1]);
      const dx=PEMUDA.pool[0]-x,dz=PEMUDA.pool[1]-z;
      if(!inside(x,z))out.push([x,z]);
      else { let lo=0,hi=1; for(let n=0;n<15;n++){const t=(lo+hi)/2; if(inside(x+t*dx,z+t*dz))lo=t;else hi=t;}
        out.push([x+hi*dx,z+hi*dz]); }
    }
  }
  return out;
}

export function blocksPemudaTree(ring,x,z,radius=0) {
  if(!ring || x < -3126-radius || x > -3079+radius || z < 5009-radius || z > 5069+radius)return false;
  let inside=false;
  for(let j=0,i=ring.length-1;j<ring.length;i=j++){
    const [a,b]=ring[i],[c,d]=ring[j],dx=c-a,dz=d-b;
    if(((b>z)!==(d>z))&&(x<a+(z-b)*dx/dz))inside=!inside;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
    if((x-a-dx*t)**2+(z-b-dz*t)**2<=radius*radius)return true;
  }
  return inside;
}

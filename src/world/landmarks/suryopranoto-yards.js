import { civicKit } from './civic-kit.js';
import { put3DText } from './text-3d.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { parkVehicle } from '../../sim/parked-cars.js';
import { computeTreeInstanceScale } from '../vegetation/tree-clearance.js';

// Parcel coordinates follow the OSM edge, u along it, d OUT toward the road.
// Fit to both OSM exports, not a screen-space offset. The two tasks share
// helpers, not mutable queues: Central can finish long before West streams.
function site(ctx, key) {
  const { frame, box, ext, tris, quad } = ctx.LK;
  const k = civicKit(ctx), shrubs = [];
  const put = (mat, geo) => ctx.LMK.put(mat, geo, -1);
  const edge = (x,z,dx,dz) => frame(x,z,Math.atan2(dz,dx));
  const bar = (f,m,u,d,y,w,h,l) => put(m,box(f,u,-d,y,w,h,l));
  const slab = (f,m,ring,top,base=-0.15) =>
    put(m,ext([ring.map(([u,d])=>f.P(u,-d))],base,top));
  function apron(f,m,ring,h) {
    slab(f,m,ring,h);
    const u=ring.map(p=>p[0]), d=ring.map(p=>p[1]);
    const a=Math.min(...u), b=Math.max(...u), c=Math.min(...d), e=Math.max(...d);
    registerParcelExclusion(ctx,...f.P((a+b)/2,-(c+e)/2),(b-a)/2,(e-c)/2,f.a,key);
  }
  // Actual sloping toe with side returns, not a stack of floating stripes.
  function ramp(f,m,u0,u1,d0,left,right,y0,y1) {
    const a=f.P3(u0,-d0,y0), b=f.P3(u1,-d0,y0);
    const c=f.P3(u1,-right,y1), d=f.P3(u0,-left,y1);
    const foot=([x,,z])=>[x,0.07,z];
    put(m,tris([...quad(a,b,c,d),...quad(a,d,foot(d),foot(a)),
      ...quad(d,c,foot(c),foot(d)),...quad(c,b,foot(b),foot(c))]));
  }
  // Flat inlays share one two-triangle top per marking. Don't render six
  // sides of every stripe / drain slot or leave coplanar painted overlays.
  const inlays=new Map();
  function inlay(f,m,u,d,y,w,l) {
    if(!inlays.has(m)) inlays.set(m,[]);
    inlays.get(m).push(...quad(f.P3(u-w/2,-d-l/2,y),f.P3(u-w/2,-d+l/2,y),
      f.P3(u+w/2,-d+l/2,y),f.P3(u+w/2,-d-l/2,y)));
  }
  function grate(f,u,d,y) {
    inlay(f,k.iron,u,d,y+0.016,1.14,0.37);
    for(let j=-3;j<=3;j++) inlay(f,k.deck,u+0.146*j,d,y+0.033,0.057,0.36);
  }
  function planting(f,u,d,w,h,sp=null,scale=0.74) {
    const l=sp?1.56:0.86;
    const corners=(a,b)=>[[u-a,d-b+0.24],[u-a+0.24,d-b],[u+a-0.24,d-b],
      [u+a,d-b+0.24],[u+a,d+b-0.24],[u+a-0.24,d+b],[u-a+0.24,d+b],[u-a,d+b-0.24]];
    slab(f,k.tones[2],corners(w/2,l/2),h+0.16,h);
    slab(f,k.soil,corners(w/2-0.11,l/2-0.11),h+0.19,h+0.16);
    if(sp) {
      const [x,z]=f.P(u,-d), trees=ctx.state.EXTRA_TREES ||= [];
      const unit=computeTreeInstanceScale(0,ctx.hj?.(x,z),1,false);
      if(!trees.some(([a,b])=>Math.hypot(a-x,b-z)<3))
        trees.push([x,z,sp,Math.min(1,scale/unit),0.85,2,h+0.19]);
    }
    const n=Math.floor((w-0.24)/0.69);
    for(let i=0;i<n;i++) {
      const du=(i-(n-1)/2)*0.69;
      if(sp && Math.abs(du)<0.52) continue;
      const [x,z]=f.P(u+du,-d), bloom=sp && i%3===1;
      shrubs.push([x,h+0.19,z,f.a,0.79,bloom?0.51:0.69+i%3*0.065,0.64,
        ...(bloom?[0.87,0.34,0.37,'shrubBloom']:[0.17,0.45,0.135,'shrubPucuk'])]);
    }
  }
  function cars(f,start,count,filled,d,y) {
    const pitch=2.82;
    for(let i=0;i<=count;i++) {
      const u=start+i*pitch;
      inlay(f,k.white,u,d,y+0.021,0.08,5.28);
      if(i===count) break;
      bar(f,k.deck,u+pitch/2,d-2.58,y,1.66,0.13,0.16);
      if(filled.includes(i)) parkVehicle(ctx,...f.P(u+pitch/2,-d),f.ry-Math.PI/2,y);
    }
  }
  function motos(f,start,n,d,y) {
    for(let i=0;i<n;i++) {
      if(i%5===3) continue;
      parkVehicle(ctx,...f.P(start+i*1.15,-d),f.ry-Math.PI/2+0.05,y,
        'moto',[[0.18,0.21,0.24],[0.33,0.12,0.11],[0.15,0.17,0.23]][i%3]);
    }
  }
  function flush() {
    for (const [mat,verts] of inlays) put(mat,tris(verts));
    if(ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs(key,shrubs);
    else (globalThis.__EXTRA_SHRUBS ||= []).push(...shrubs);
  }
  return {k,edge,bar,inlay,apron,ramp,grate,planting,cars,motos,flush};
}

// OSM w496643323, front of Puskesmas Kecamatan Gambir on w1109106083.
// https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.17050,106.81925&heading=120
// Apr 2025 Street View: open metal gates, low raised silver name, hedge and
// yellow/black PRIVATE kerb. Exact piers, planting positions, stalls inferred.
export function initGambirClinicCourt(ctx) {
  if(!ctx.BID?.has('w496643323')) return;
  const {k,edge,bar,apron,ramp,grate,planting,cars,motos,flush}=site(ctx,'gambir-clinic-yard');
  const f=edge(-910.5,-1429,15,5), h=0.317;
  // Thread the canopy supports at ±4.92, d=2.55. No vehicle, shrub, sign or
  // gate leaf across the 5.6 m kerb cut. The two long edges have different bearings.
  apron(f,k.pave,[[-7.58,0.04],[7.58,0.04],[7.58,11.68],[2.8,11.68],
    [2.8,10.55],[-2.8,10.55],[-2.8,11.68],[-7.58,11.68]],h);
  ramp(f,k.deck,-2.8,2.8,10.55,12.55,12.23,h,0.265);
  bar(f,k.tones[2],0,1.48,h,8.86,0.047,2.8);
  grate(f,-1.9,3.26,h);
  grate(f,1.9,3.26,h);
  cars(f,-6.36,1,[0],6.38,h);
  motos(f,3.85,3,5.14,h);
  planting(f,5.15,8.65,4.27,h,'glodokan',0.79);
  for(const s of [-1,1]) {
    const mid=5.21*s;
    // Pickets within the folded-back gate spans. Open road-facing throat.
    for(const u of [3.06*s,7.34*s]) {
      bar(f,k.deck,u,10.38,h,0.27,1.44,0.29);
      bar(f,k.tones[2],u,10.38,h+1.44,0.34,0.08,0.35);
    }
    for(const y of [0.53,1.58]) bar(f,k.iron,mid,10.38,y,4.28,0.06,0.09);
    for(let j=-9;j<=9;j++) bar(f,k.iron,mid+0.207*j,10.38,0.48,0.05,1.22,0.05);
    planting(f,mid,11.11,4.23,h);
    for(let j=0;j<8;j++) bar(f,j%2?k.iron:ctx.spbuYel,(3.19+j*0.58)*s,11.57,h,0.573,0.16,0.19);
  }
  // Low letters in three dimensions carried by rails in front of the gate.
  const [x,z]=f.P(-5.21,-10.51);
  put3DText(ctx.LMK,ctx.matCoolGrey,'PUSKESMAS GAMBIR',x,1.18,z,-f.v[0],-f.v[1],
    0.278,0.09,-1,0.065,0.095,{carrierMat:k.iron});
  flush();
}

// The shops form a quadrangle, not a second park. OSM w594008613 /
// w1486158675 are its through aisle; w1050941603 and w1050938267 cross it.
// https://www.google.com/maps/@-6.17007,106.8189,205m/data=!3m1!1e3
// Satellite: hard courts, single parked row. Use and orientation corroborated
// by https://nawilis.com/lokasi-kontak (both Tanah Abang I branches) and
// https://jurnal.stiejayakusuma.ac.id/login/jurnal_pdf/41-57_Akuntansi_Christianto.pdf#page=8
// Bay counts, ramp slopes, surface finishes and species are inferences.
export function initSuryopranotoYards(ctx) {
  if(!['w493644141','w493644145','w493644186','w493644187'].every(id=>ctx.BID?.has(id))) return;
  const {k,edge,bar,inlay,apron,ramp,grate,planting,cars,motos,flush}=site(ctx,'suryopranoto-yards');
  const h=0.324;
  // Block A, west arcade. Keep its pedestrian margin continuous. The parking
  // row breaks at the cross lane; as the lane narrows it becomes motorcycle bays.
  const a=edge(-877,-1446,-34,-111.5);
  apron(a,k.asph,[[2,0.04],[115.8,0.04],[115.8,5.22],[91,6.05],[65,6.73],
    [8.4,6.92],[6.25,6.47],[2,1.67]],h);
  for(const [lo,hi] of [[3,16],[20,49],[54,81],[86,114]]) {
    bar(a,k.pave,(lo+hi)/2,0.62,h,hi-lo,0.054,1.13);
    bar(a,k.tones[2],(lo+hi)/2,1.24,h,hi-lo,0.066,0.11);
  }
  cars(a,8.45,3,[0,1],4.04,h);
  cars(a,21.6,8,[0,1,3,5,6,7],4.04,h);
  cars(a,49.2,1,[0],4.04,h); // Keep the STIE portal opening clear.
  motos(a,74,8,3.78,h);
  motos(a,93.4,10,3.64,h);
  for(const [u,d,sp] of [[19.03,4.31,'ketapang_tier'],[46.66,4.35,'glodokan'],
    [87.7,4.28,'tabebuya'],[109,3.78,'glodokan']]) planting(a,u,d,3.22,h,sp);
  for(const u of [13,28,56,77,99]) grate(a,u,1.64,h);

  // Curve return on the Krukut loop. Protect the east service corridor;
  // it narrows almost to the wall. No second car row in the river setback.
  const ret=edge(-848.5,-1454.5,-28.5,8.5);
  apron(ret,k.deck,[[0.6,0.05],[27.6,0.05],[26.8,0.87],[21.5,4.24],
    [13.2,5.85],[7.12,5.61],[3.58,3.8],[0.6,1.67]],h);
  planting(ret,8.82,3.69,4.1,h,'tabebuya_yel',0.68);
  planting(ret,19.66,3.19,3.36,h,'glodokan');
  const lane=edge(-882,-1566,33.5,111.5);
  apron(lane,k.path,[[24,0.06],[113,0.06],[113,1.96],[104,2.39],[65,1.53],[24,0.54]],h);
  for(const u of [68,81,97,106]) grate(lane,u,1.13,h);
  // Front entrance on the diagonal from Suryopranoto.
  const head=edge(-911,-1557.5,29,-8.5);
  apron(head,k.pave,[[1,0.04],[29,0.04],[29,2.95],[15.62,1.88],[14.05,1.99],[12.2,3.82],[9,4.91],[1,1.79]],h);
  planting(head,8.86,3.24,3.17,h,'glodokan');

  // Outlet frontage. The arcade at 24m, its lead-in and both service
  // mouths remain open. No invented vehicular crossing of the busway.
  const b=edge(-965,-1528,46.5,-13.5);
  apron(b,k.pave,[[0.9,0.05],[47.95,0.05],[47.95,7.93],[45.75,9.12],[28,7.37],
    [26.2,7.37],[26.2,5.76],[22.2,5.76],[22.2,7.37],[1.4,7.37]],h);
  ramp(b,k.tones[2],22.2,26.2,5.76,7.37,7.37,h,0.358);
  planting(b,5.4,5.81,4.8,h,'ketapang_tier',0.84);
  planting(b,18.62,5.81,4.31,h,'tabebuya',0.83);
  planting(b,31.7,5.9,5.72,h,'glodokan');
  planting(b,42.4,6.39,4.42,h,'ketapang_tier',0.86);
  for(let i=1;i<9;i++) inlay(b,k.path,5.19*i,1.95,h+0.019,0.065,3.76);
  for(const u of [9.4,39.4]) grate(b,u,6.88,h);

  // Workshop court on Tanah Abang I. The southern bays sit almost on the
  // public sidewalk; keep them clear. Waiting spaces go in the deeper wedge.
  const c=edge(-962,-1489.5,-35.5,6.5);
  apron(c,k.deck,[[0.6,0.05],[35,0.05],[34.1,0.54],[9.2,14.88],[2.64,17.96],[0.6,16.27]],h);
  cars(c,3.02,5,[0,2,3],4.56,h);
  planting(c,6.6,13.38,4.86,h,'ketapang_tier',0.78);
  grate(c,14.88,8.64,h);
  // Side lane into the inner forecourt: no occupied bays across the turning path.
  const cNorth=edge(-1044,-1514.5,77.5,-10.5);
  apron(cNorth,k.pave,[[0.8,0.05],[71.8,0.05],[72,8.64],[48,6.62],[17,3.29],[0.8,1.98]],h);
  for(const u of [18,36,51,64]) planting(cNorth,u,1.02+0.071*u,3.68,h,
    u<42?'glodokan':'tabebuya_yel',0.67);
  for(const u of [7.7,30,46,58]) grate(cNorth,u,1.22,h);

  // The interior shop island, held clear of the existing OSM service-road
  // overlap at its south wall. Open pedestrian route to the mid-bay portals.
  const west=edge(-932.5,-1463.5,-9.5,-31.5);
  apron(west,k.asph,[[2.3,0.04],[32.34,0.04],[32.34,10.18],[16,10.16],[8.9,8.07],[4.3,4.15],[2.3,1.62]],h);
  cars(west,10.85,6,[0,1,3,4],4.94,h);
  planting(west,29.92,5.16,3.02,h,'palem');
  const east=edge(-910.5,-1504,14,44.5);
  apron(east,k.pave,[[0.85,0.04],[46,0.04],[46,3.17],[0.85,3.66]],h);
  for(const u of [5.3,14.9,30.98,41.75]) planting(east,u,2.54,3.19,h);
  for(const u of [11,25,36]) grate(east,u,2.97,h);
  flush();
}

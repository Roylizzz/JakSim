import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { parkVehicle } from '../../sim/parked-cars.js';
import { placeGunawarmanContext } from './gunawarman-context-detail.js';

// [pedestrian chainage, vehicle chainage] on +left. The No. 15 corner
// sits on the west stub. Keep the TPB frontage (41..53) car-free.
const gates = new Map([
  ['jiwa',[3.20]], ['anomali',[20.4,23.13]], ['studio',[34.8]],
  ['rr',[46.7]], ['giora',[59.7,62.47]], ['f45',[73.2,76.35]], ['flip',[87.1,84.26]],
]);

// Resolve only the two carriers used by the shop row, once per district.
export function northShopCarriers(roads=[]) {
  const found=new Map();
  for(const {r,pl} of roads) {
    if (!r || r.y || r.w!==8 || !pl) continue;
    if (r.id==='w650428282' || r.id==='w650564071') found.set(r.id,pl);
    if (found.size===2) break;
  }
  return found;
}

export function buildNorthYard(ctx,m,carriers,{shop,f,w,reach,id,fid,slab,bench,tray,plants}) {
  if (!gates.has(shop)) return false;
  const [station,driveStation]=gates.get(shop);
  const corner=shop==='jiwa';
  const pl=carriers.get(corner?'w650564071':'w650428282');
  // Project the inside lip onto the facade frame. Reject changed/reversed
  // maps rather than stretching a shop path across a street or neighbour.
  function landing(s) {
    if (!pl || s>pl.L) return;
    const [x,z,tx,tz]=pl.at(s);
    const dot=([a,b])=>tx*a+tz*b;
    const local=([a,b])=>(x+tz*6.1-f.cx)*a+(z-tx*6.1-f.cz)*b;
    if (dot(f.u)<.95 || Math.abs(local(f.v)-reach)>.8) return;
    return {u:local(f.u),v:local(f.v),slope:dot(f.v)/dot(f.u)};
  }
  const walk=landing(station);
  if (!walk || Math.abs(walk.u)>.6) return false;
  const end=u=>walk.v+(u-walk.u)*walk.slope;
  const e=w/2-.08;
  const apron=[[-e,0],[e,0],[e,end(e)+.07]];
  if (corner) apron.push([-1.22,end(-1.22)+.07],[-2.93,6.27],[-e,2.86]);
  else apron.push([-e,end(-e)+.07]);
  slab(m.concrete,apron.map(p=>f.P(...p)),PLINTH_EMBED_Y,.53);
  // The corner tapers away to clear the lane, so reserve two inscribed
  // rectangles, never the whole bounding box across the junction.
  const claim=(u0,u1,depth)=>registerParcelExclusion(ctx,...f.P((u0+u1)/2,depth/2),
    (u1-u0)/2,depth/2,f.a,'senopati-yard-'+id);
  if (corner) claim(-e,-1.2,2.8);
  claim(corner?-1.2:-e,e,Math.min(end(e),end(-e)));

  const {quad,tris}=ctx.LK;
  const stripe=(mat,u,v,width,depth)=>{
    const tips=[[u-width/2,v],[u+width/2,v],[u+width/2,v+depth],[u-width/2,v+depth]];
    ctx.LMK.put(mat,tris(quad(...tips.map(([x,z])=>f.P3(x,z,.551)))),fid);
  };
  function path(door,target,half) {
    const a=target-half,b=target+half;
    slab(m.trim,[[door-half,0],[door+half,0],[b,end(b)+.03],[a,end(a)+.03]]
      .map(p=>f.P(...p)),.515,.573);
  }
  path(0,walk.u,shop==='studio'?.76:.9);
  // Free zones are measured inside this apron, excluding seats, bays and
  // shop furniture. The planner also reserves the path and checks roads.
  const zones=[];
  const zone=(kind,...bounds)=>zones.push({kinds:[kind],bounds,y:.53});
  const drive=driveStation && landing(driveStation);
  if (corner) {
    const wing=w*.315;
    path(wing,landing(7.73)?.u??wing,.84);
    // Pharmacy branch joins the shared walk behind the planting trough.
    slab(m.trim,[[-wing-.82,0],[-wing+.82,0],[-wing+.82,2.53],
      [-.8,2.53],[-.8,4.10],[-wing-.82,4.10]].map(p=>f.P(...p)),.512,.567);
    bench(2.29,2.96,2.13);
    tray(5.99,3.72,1.25);
    zone('menu',1.52,3.32,3.64,4.69);
  } else if (shop==='rr') {
    // Waiting garden rather than a driveway into the TransJakarta stop.
    bench(2.73,4.35,2.26);
    tray(2.69,5.14,2.59);
    zone('host',-2.52,-1.28,1.08,2.11);
    zone('garden',-3.84,-1.52,4.66,6.15);
  } else if (shop==='studio') {
    bench(-2.87,3.09,2.45);
    zone('garden',-4.10,-1.49,3.52,4.72);
    zone('garden',1.46,4.04,2.08,3.24);
  } else if (shop==='giora') {
    zone('menu',-3.86,-1.68,3.56,4.74);
    zone('garden',-4.26,-2.09,5.59,6.97);
  } else if (shop==='anomali') {
    zone('menu',-2.37,-1.38,2.07,3.19);
  } else if (shop==='f45') {
    bench(-3.16,4.31,2.59);
    tray(-3.16,5.08,2.79);
    zone('garden',-4.45,-2.12,6.66,7.98);
  } else if (shop==='flip') {
    zone('menu',1.45,2.18,1.15,2.27);
    zone('garden',1.88,4.25,4.72,6.28);
  }
  placeGunawarmanContext(ctx,m,{id,fid,frame:f,door:[0,0],walk:[walk.u,walk.v],zones,plants});
  if (drive && Math.abs(drive.u)>2.3 && Math.abs(drive.u)<e-1.26) {
    const {u,v}=drive;
    const anchor=(offset,depth,kind,rgb)=>parkVehicle(ctx,...f.P(u+offset,v-depth),
      f.ry+Math.PI/2,.53,kind,rgb);
    if (shop==='anomali' || shop==='giora') {
      for (const du of [-1.07,0,1.07]) stripe(m.gold,u+du,v-2.52,.075,2.34);
      stripe(m.gold,u,v-2.54,2.21,.073);
      anchor(-.53,1.36,'moto',[.20,.21,.22]);
      if(shop==='anomali') anchor(.53,1.36,'moto',[.37,.044,.037]);
    } else {
      for(const du of [-1.22,1.22]) stripe(m.cream,u+du,v-4.93,.071,4.73);
      for(const du of [-.67,.67]) {
        const stop=(mat,y,width,h,d)=>ctx.LMK.put(mat,ctx.LK.box(f,u+du,v-4.27,y,width,h,d),fid);
        stop(m.stone,.53,.68,.128,.187);
        stop(m.gold,.652,.27,.022,.162);
      }
      anchor(0,2.52,'hatch',shop==='f45'?[.12,.16,.18]:[.72,.72,.68]);
    }
  }
  return true;
}


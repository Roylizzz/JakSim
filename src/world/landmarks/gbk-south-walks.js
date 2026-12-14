import { gbkSouthBays } from '../streetscape/gbk-south-access.js';
import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import { GBK_SOUTH_PLAZA as plaza } from './gbk-south-plaza-plan.js';

// Local XZ in metres; survey anchors from both JakSim atlases and the GBK
// satellite views at -6.22382,106.80532 and -6.2220,106.8051. Walk widths,
// furniture positions and planted edges are design inferences. Preserve the
// mapped roads and the actual footway junctions, not a second street network.
export function softballWalkPlan(frame) {
  // Entrance w652353940 -> w1109613969. The usable verge is on the field
  // side (+v), NOT in the opposite w403720887 tree belt or on the asphalt.
  const road = frame(-2621,4401.5,Math.atan2(-81,104));
  const start = frame(-2632,4408.5,Math.atan2(-7,11));
  const roadEnd = Math.hypot(104,81)-.4;
  const deck = [start.P(3.5,2.12),road.P(0,2.12),road.P(roadEnd,2.12),
    road.P(roadEnd,4.75),road.P(0,4.75),start.P(3.5,4.75)];
  // Match the center of the 5 m north concourse opening on w403720960.
  // Intersect its two jamb normals with the walk edge for a flush splayed
  // junction, not a rectangular slab protruding into the carriageway.
  const door = frame(-2522.68,4362.93,Math.atan2(6,40));
  const seam = u => {
    const [x,z]=door.P(u,0);
    const h=((x-road.cx)*road.v[0]+(z-road.cz)*road.v[1]-4.75)/
      (door.v[0]*road.v[0]+door.v[1]*road.v[1]);
    return door.P(u,-h);
  };
  const spur = [door.P(-2.1,0),door.P(2.1,0),seam(2.1),seam(-2.1)];
  const apron=[deck[5],deck[4],start.P(13.4,7.8),start.P(10.5,11.5),start.P(4.35,11.5)];
  return {start,road,deck,spur,apron};
}

// The two islands are shared by narrow drive loops. Keep their native atlas
// ground, both vehicle aisles and the two turning heads. Mark the safe runs
// only, not a second car park over the whole parcel. No new vehicle geometry.
function addSouthParking({ctx,findArea,pointInPoly,frame,emit,box,edge,paint,hitsPublicRoad}) {
  if (!ctx?.pts2 || !findArea) return;
  const roads=getRoadCorridorIntel(ctx);
  const palette=[[.92,.92,.9],[.12,.13,.14],[.62,.64,.66],[.3,.32,.34],[.15,.25,.45],[.55,.08,.08]];
  const cars=ctx.WORLD_ANCHORS && (ctx.WORLD_ANCHORS.parkedVehicles ||= []);
  for (const id of ['w403720884','w403720885']) {
    const lot=findArea(id);
    if (lot?.t!=='pa' || !lot.r?.[0]) continue;
    const ring=ctx.pts2(lot.r[0]);
    const bays=gbkSouthBays(id,(x,z)=>pointInPoly(x,z,ring) && !hitsPublicRoad(x,z,.2) &&
      !roads?.isOnGroundCarriageway(x,z,.2) && !ctx.inBld?.(x,z,.25) && !ctx.onWater?.(x,z));
    for (let i=0;i<bays.length;) {
      const start=i, {x,z,tx,tz}=bays[i++];
      while (i<bays.length && Math.hypot(bays[i].x-bays[i-1].x,bays[i].z-bays[i-1].z)<2.9) i++;
      const f=frame(x,z,Math.atan2(tz,tx)), n=i-start;
      emit(edge,box(f,(n-1)*1.4,0,.03,n*2.8,.22,5));
      for (let j=0;j<=n;j++) {
        const u=j*2.8-1.4+(j===0 ? .06 : j===n ? -.06 : 0);
        emit(paint,box(f,u,0,.249,.105,.022,4.77));
      }
    }
    if (!cars) continue;
    // Occupancy is illustrative, repeatable at the same physical bay.
    for (const {x,z,yaw} of bays) {
      const seed=(Math.imul(Math.round(x*10),73856093)^Math.imul(Math.round(z*10),19349663))>>>0;
      if (seed%100 >= (ctx.CFG?.mobileLite ? 22 : 44)) continue;
      const [r,g,b]=palette[(seed>>>8)%palette.length];
      cars.push({x,z,y:.25,yaw:yaw+(seed&1?Math.PI:0),kind:'car',r,g,b});
    }
  }
}

export function addGbkSouthWalks({ctx,findArea,pointInPoly,frame,emit,box,cyl,ext,orient,walk,edge,steel,paint,trim,
  putBench,putParkLamp,putSafeTree,putShrub,putGbkBladePylon,hitsPublicRoad,fid}) {
  addSouthParking({ctx,findArea,pointInPoly,frame,emit,box,edge,paint,hitsPublicRoad});
  const {start,road,deck,spur,apron}=softballWalkPlan(frame);
  const slab=(r,y=.20)=>emit(walk,ext(orient([r]),.035,y));
  slab(deck); slab(spur); slab(apron);
  // A splayed landing accommodates a turn between the street and the
  // 2.63 m through walk. Keep the open picnic lawn clear of new structures.
  // https://news.detik.com/x/detail/intermeso/20260626/Menepi-Sejenak-di-Lapangan-Softball-GBK/
  for (const s of [5.3,8.1,10.9]) emit(trim,box(start,s,7.12,.198,.22,.019,4.7));
  for (const s of [5.3,7.4,9.5]) {
    const [px,pz]=start.P(s,12.1);
    putShrub(px,pz,.8,.09);
  }
  // Flush inset drain on the road edge and warm modular paving joints;
  // leave the entire span, entrance and stand spur free of raised curbs.
  const span=Math.hypot(104,81)-.4;
  emit(edge,box(road,span/2,2.28,.198,span,.017,.20));
  for(let s=2;s<span;s+=4.5) emit(trim,box(road,s,3.56,.198,.12,.019,2.27));
  // A single Pintu 5 blade in the verge facing Pintu Satu. Do not run wing
  // walls or a randomly placed booth across either entry.
  const [x,z]=road.P(-2,-6.3);
  if (!hitsPublicRoad(x,z,1.65)) putGbkBladePylon(x,z,road.a+Math.PI,'PINTU 5',fid);
  for (const s of [8,32,57,83,108]) {
    const [lx,lz]=road.P(s,5.36);
    putParkLamp(lx,lz,4.6,fid);
  }
  // Set the rest bays back from the through route. Native species only.
  for (const s of [19,74,99]) {
    emit(edge,box(road,s,5.56,.03,4.8,.16,1.62));
    putBench(road,s,5.76,.19,2.4,false,fid);
  }
  for (const s of [11,24,36,48,64,80,94,106]) {
    const [tx,tz]=road.P(s,7.6);
    putSafeTree(tx,tz,s===36||s===94?13:11,.76);
    for (const offset of [-1.6,1.6]) {
      const [sx,sz]=road.P(s+offset,7.25);
      putShrub(sx,sz,.67,.09);
    }
  }

  // The two short parking-to-plaza connectors w1480852673/4 terminate on
  // the respective loop centerlines. Leave turning heads clear; widen only
  // the pedestrian side, with paired edge posts and a 2.9 m clear throat.
  for (const [ax,az,bx,bz] of [[-2498.5,4269.5,-2491,4262],[-2442,4227,-2451,4231.5]]) {
    const fr=frame(ax,az,Math.atan2(bz-az,bx-ax));
    // Stop inside the radial paving, not at the old atlas fountain edge.
    const dx=ax-plaza.x,dz=az-plaza.z;
    const along=-(dx*fr.u[0]+dz*fr.u[1]), offset=dx*fr.v[0]+dz*fr.v[1];
    const len=along-Math.sqrt((plaza.radius-.35)**2-offset**2);
    slab([fr.P(2.4,-1.8),fr.P(2.4,1.8),fr.P(len,2.15),fr.P(len,-2.15)],.283);
    for (const s of [-1,1]) emit(trim,box(fr,(len+1.7)*.5,s*1.72,.282,len-3.1,.015,.13));
    for(const sign of [-1,1]) {
      const [px,pz]=fr.P(3.2,sign*1.54);
      if(hitsPublicRoad(px,pz,.4)) continue;
      emit(steel,cyl(px,pz,.15,.74,.09,.074,8));
      emit(walk,cyl(px,pz,.89,.075,.075,.075,8));
    }
  }
  // JPO landing and mapped fan of walks to the Sudirman side of Plaza
  // Selatan: w504950087 + w1263553285. Keep stairs, cycleway and lane open.
  slab([[-2408,4451],[-2392,4440],[-2382.5,4437],[-2376,4427.5],
    [-2372,4416.5],[-2371,4411],[-2368,4411],[-2369,4417.5],
    [-2373,4429.5],[-2380,4440],[-2391,4443],[-2406,4453]],.185);
  for(const [px,pz] of [[-2400,4440],[-2384,4433],[-2379,4424],[-2375,4414]]) {
    putSafeTree(px,pz,11,.8);
  }
}

import { computeTreeInstanceScale, effectiveCrownRadius, resolveTreeSpeciesIndex, signedDistToPolygonWithHoles } from '../src/world/vegetation/tree-clearance.js';
import { petojoPlanting } from '../src/world/landmarks/petojo-planting.js';
import test from 'node:test';
import { Ray, Vector3 } from 'three';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { initSharedLandmarkPalette } from '../src/world/landmarks/shared-palette.js';
import { ParcelStore } from '../src/world/buildings/parcel-loader.js';
import { initMelintangBlock, melintangFront } from '../src/world/landmarks/petojo-melintang-block.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { repairPetojoRoadSeams, filletGroundRoad } from '../src/world/roads.js';

const file = name => readFileSync(new URL('../public/compiled/'+name,import.meta.url));
const data = JSON.parse(gunzipSync(file('world.json.gz')));
const q = data[0].q;
const decode = flat => Array.from({length:flat.length/2}, (_,i) => [flat[2*i]*q,flat[2*i+1]*q]);
const heights = new Map([['w501940769',10.6], ['w501940768',3.48], ['w501940771',10.1], ['ov_404d2dfc55',3.22], ['w484269173',15], ['w501940795',3.5], ['w501940791',9.8], ['w501940796',3.6], ['w501940793',10.1], ['w501940773',7], ['w501940802',7], ['w501940766',3.55]]);
const byId = new Map(data.filter(r => heights.has(r.id)).map(r=>[r.id,r]));
// Include the two context lookups in getB; 773 keeps its shell, 802 is untouched.
const ctx = { patch:m=>m, archSolidPBR:(m,k)=>k, archGlassPBR:(m,k)=>k, REC:{b:[]}, WORLD_ANCHORS:{} };
initMath(ctx);
await initLandmarkToolkit(ctx);
const {box,edges,ext} = ctx.LK;
const roads = data.filter(r=>r.k==='r' && !r.y && r.p && decode(r.p).some(([x,z])=>x>-1400 && x<-980 && z>-1540 && z<-1000));
repairPetojoRoadSeams(roads,q);
const ROADS = roads.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
const intel = createRoadCorridorIndex(ROADS);
const ringFor = id => ctx.orient(byId.get(id).r.map(decode))[0];
const fetched=new Set();
const getB = id => {
  assert.ok(byId.has(id) && !fetched.has(id),'one owner for '+id);
  fetched.add(id);
  return {fid:id,ring:ringFor(id),r:{...byId.get(id),h:heights.get(id)}};
};
Object.assign(ctx,{ROADS,getB,box,edges,ext});
initSharedLandmarkPalette(ctx);
const captures = new Map();
const LMK = { put(mat,g,fid) {
  assert.ok(mat && g && (byId.has(fid)||fid===-1));
  const pos=g.getAttribute('position');
  assert.ok(pos.count && pos.array.every(Number.isFinite));
  g.computeBoundingBox();
  if(!captures.has(fid)) captures.set(fid,[]);
  captures.get(fid).push({mat,box:g.boundingBox,pts:pos,idx:g.index?.array});
  g.dispose();
} };
const shrubs=[],state={};
Object.assign(ctx,{Qd:q,pts2:decode,state,streetStreamer:{enqueueShrubs(key,rows) {
  assert.equal(key,'petojo-melintang-block');
  shrubs.push(...rows);
  return rows.length;
}}});
ctx.REC.b=data.filter(r=>r.k==='b');
initMelintangBlock({...ctx,LMK});

test('No.25A faces Melintang even though its rear is nearer Enclek IX, cursor is the other roof',()=>{
  const ring=ringFor('w501940769'), south=ringFor('w501940768');
  assert.ok(ctx.inRing(-1182.9,-1244.6,ring));
  assert.ok(!ctx.inRing(-1183.225,-1224,ring) && ctx.inRing(-1183.225,-1224,south));
  const front=melintangFront(edges,ring,ROADS.find(o=>o.r.id==='w749501463'));
  assert.ok(front.n[0] < -0.99 && front.clear>4 && front.clear<5 && front.l===14);
  assert.equal(melintangFront(edges,ring,null),null);
  const meta=JSON.parse(file('parcels-meta.json')).parcels, raw=gunzipSync(file('parcels.bin.gz'));
  const store=new ParcelStore(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),meta.count,meta.stride);
  const parcel=store.readInto('w501940769',{});
  assert.equal(parcel.roadName,'Jalan Petojo Melintang');
  assert.equal(parcel.frontEdge,ring.findIndex(([x,z])=>x===front.a[0] && z===front.a[1]));
});

test('grounded building and site assemblies in the real landmark toolkit, no asphalt intrusion below 4m',()=>{
  assert.deepEqual(fetched,new Set(heights.keys()));
  assert.equal(captures.size,12);
  let count=0;
  for(const [id,parts] of captures) {
    assert.ok(parts.some(p=>p.box.min.y<=0),id+' ungrounded');
    for (const {pts} of parts) {
      count++;
      for(let i=0;i<pts.count;i++) {
        if(pts.getY(i)>4) continue;
        const x=pts.getX(i), z=pts.getZ(i);
        assert.ok(intel.minGroundEdgeClearance(x,z,{maxDist:2})>=0,id+' road intrusion at '+x+','+z);
      }
    }
  }
  assert.ok(count<2250,'keep local detail bounded before batching: '+count);
});

test('silver and patterned screen face west, canopy is open, southern hip and Kelurahan porch have independent silhouettes',()=>{
  const parts=captures.get('w501940769');
  const blades=parts.filter(p=>p.mat==='melAluminium' && p.box.max.x < -1194 && p.box.min.y>3.4 && p.box.max.z-p.box.min.z>5 && p.box.min.z < -1246);
  assert.ok(blades.length>=20);
  assert.ok(parts.some(p=>p.mat==='matWhiteClean' && p.box.max.x < -1194.4 && p.box.min.z > -1240 && p.box.max.y>10));
  assert.ok(parts.every(p=>p.box.max.y<12 && p.box.max.z<-1232.45));
  const southern=captures.get('w501940768');
  assert.ok(southern.some(p=>p.mat==='matTerra' && p.box.max.y>5.6 && p.box.max.y<6.3 && p.box.min.z>-1232));
  const cover=captures.get('ov_404d2dfc55');
  assert.ok(cover.every(({box:b})=>b.max.y < 0.4 || b.min.y>2.8 || b.max.x-b.min.x<0.3));
  assert.equal(ctx.WORLD_ANCHORS.parkedVehicles.filter(v=>v.kind==='moto' && v.x<-1194.5 && v.x>-1197.4 && v.z>-1243 && v.z<-1239).length,3);
  const office=captures.get('w484269173');
  assert.equal(office.filter(p=>p.mat==='melUmber' && p.box.min.x > -1165.5 && p.box.max.y-p.box.min.y>3).length,2);
  assert.ok(office.some(p=>p.mat==='melGlass' && p.box.min.y>12));
});

test('24/24A inferred front stays in the mapped gap and outside the public drain; no new selectable identity',()=>{
  const fronts=captures.get(-1);
  assert.ok(fronts && !captures.has('w501940802'));
  assert.equal(fronts.filter(({mat,box:b})=>mat==='melSteel' && b.max.y>2 && b.min.y<0.4 && b.max.z-b.min.z>3).length,2,'distinct gate leaves');
  const nearby=data.filter(r=>r.k==='b' && r.r[0].some((x,i,a)=>i%2===0 && x*q>-1237 && x*q<-1186 && a[i+1]*q>-1274 && a[i+1]*q<-1225))
    .map(r=>[r.id,decode(r.r[0])]);
  assert.ok(nearby.length>=7);
  for(const {pts} of fronts) for(let i=0;i<pts.count;i++) {
    const x=pts.getX(i),z=pts.getZ(i);
    for(const [id,ring] of nearby) assert.ok(!ctx.inRing(x,z,ring),'inferred porch overlaps '+id);
    assert.ok(intel.minGroundEdgeClearance(x,z,{maxDist:4})>1.48,'keep drain covers clear');
  }
});

test('parked motorcycles fit on private surfaces with clear envelopes, not the street or adjacent buildings',()=>{
  const bikes=ctx.WORLD_ANCHORS.parkedVehicles;
  assert.ok(bikes.length>=12 && bikes.every(p=>p.kind==='moto'));
  const solid=[...heights.keys()].filter(id=>!['ov_404d2dfc55','w501940795'].includes(id)).map(ringFor);
  for(const [i,p] of bikes.entries()) {
    assert.ok([...captures.values()].some(parts=>parts.some(({box:b})=>
      b.min.x<p.x && b.max.x>p.x && b.min.z<p.z && b.max.z>p.z && Math.abs(b.max.y-p.y)<0.02)),'wheel support');
    assert.ok(bikes.slice(i+1).every(o=>Math.hypot(o.x-p.x,o.z-p.z)>0.88));
    for(const u of [-1.02,1.02]) for(const v of [-0.325,0.325]) {
      const x=p.x+Math.cos(p.yaw)*u+Math.sin(p.yaw)*v, z=p.z-Math.sin(p.yaw)*u+Math.cos(p.yaw)*v;
      assert.ok(!solid.some(r=>ctx.inRing(x,z,r)));
      assert.ok(intel.minGroundEdgeClearance(x,z,{maxDist:4})>1.48);
    }
  }
});

test('Melintang planting uses native rows after West, not any leaf material in the landmark kit',()=>{
  for (const parts of captures.values()) {
    assert.ok(!parts.some(p=>p.mat===ctx.matLeafD || p.mat===ctx.matLeafL));
  }
  assert.ok(captures.get('w501940771').some(p=>p.mat==='melRust' && p.box.min.z<-1265 && p.box.max.y<1.5));
  assert.equal(shrubs.length,64);
  assert.equal(new Set(shrubs.map(row=>row.slice(0,3).join(','))).size,shrubs.length);
  assert.deepEqual(new Set(shrubs.map(row=>row[10])),new Set(['shrub','shrubPalm','shrubGrass','shrubPucuk','shrubBloom']));
  const solids=ctx.REC.b.filter(r=>r.r && Math.abs(r.r[0][0]*q+1200)<120 && Math.abs(r.r[0][1]*q+1250)<120)
    .map(r=>[r.id,decode(r.r[0])]);
  function check(x,z,reach,tree=false) {
    assert.ok(intel.minGroundEdgeClearance(x,z,{maxDist:9})>=reach,'asphalt '+[x,z]);
    for(const [id,rg] of solids) {
      if (!tree && id==='w501940795' && z<-1237.5 && z>-1244 && ctx.inRing(x,z,rg)) continue;
      assert.ok(signedDistToPolygonWithHoles(x,z,rg).sd>=reach,id+' at '+[x,z]);
    }
    for(const p of ctx.WORLD_ANCHORS.parkedVehicles) {
      const dx=x-p.x, dz=z-p.z, c=Math.cos(p.yaw), s=Math.sin(p.yaw);
      const du=Math.max(0, Math.abs(dx*c-dz*s)-1.02), dv=Math.max(0,Math.abs(dx*s+dz*c)-0.325);
      assert.ok(Math.hypot(du,dv)>=(tree?0.3:reach),'bike path '+[x,z]);
    }
  }
  for(const row of shrubs) {
    assert.equal(row.length,11);
    assert.ok(row.slice(0,10).every(Number.isFinite));
    assert.ok(row.slice(4,7).every(n=>n>=0.05 && n<=6));
    check(row[0],row[2],Math.max(row[4],row[6]));
  }
  assert.equal(state.EXTRA_TREES.length,6);
  assert.equal(state.EXTRA_TREES.filter(row=>row[2]==='palem').length,2);
  for (const [x,z,sp,scale,pad,mode,y] of state.EXTRA_TREES) {
    assert.ok(y>=0.08 && y<=1 && mode===2 && pad===0);
    const reach=effectiveCrownRadius(resolveTreeSpeciesIndex(sp),computeTreeInstanceScale(0,ctx.hj(x,z),scale));
    check(x,z,Math.max(1.3,reach+0.42),true);
  }
});

test('replaying a trunk and a shrub landing in a retained mass cannot enqueue a duplicate or bypass occupancy',()=>{
  const [x,z,sp]=state.EXTRA_TREES[0];
  const planting=petojoPlanting(ctx,'petojo-melintang-block');
  planting.tree([x,z],0.1,sp,0.5);
  planting.shrub([-1183,-1224],0.3,0.45,0.7,'shrub');
  planting.shrub([-1194.85,-1240],0.3,0.55,0.7,'shrub');
  assert.equal(planting.flush(),0);
  assert.equal(state.EXTRA_TREES.length,6);
});


test('the school wing has a low continuous tiled gable and the windows face Enclek IV', () => {
  const parts=captures.get('w501940766');
  assert.equal(parts.filter(p=>p.mat==='melGlass').length,10);
  assert.ok(parts.some(p=>p.mat===ctx.tileM && p.box.max.y>4.8 && p.box.max.y<5.1));
  assert.ok(parts.every(p=>p.box.max.y<5.1), 'no procedural extra floor or rooftop terrace');
});

// Intersect the emitted kit triangles, not façade metadata. Casting only
// against bounding boxes would fail a truly recessed or cut-out opening.
function firstHit(id,origin,direction) {
  const ray=new Ray(new Vector3(...origin),new Vector3(...direction));
  const a=new Vector3(), b=new Vector3(), c=new Vector3(), hit=new Vector3();
  let best=Infinity;
  for(const {box,pts,idx} of captures.get(id)) {
    if(!ray.intersectsBox(box)) continue;
    for(let j=0; j<(idx?.length??pts.count); j+=3) {
      a.fromBufferAttribute(pts,idx?idx[j]:j);
      b.fromBufferAttribute(pts,idx?idx[j+1]:j+1);
      c.fromBufferAttribute(pts,idx?idx[j+2]:j+2);
      if(ray.intersectTriangle(a,b,c,false,hit)) best=Math.min(best,ray.origin.distanceTo(hit));
    }
  }
  return best;
}

test('both balcony doors have a clear opening, full landing, adjoining glazed leaf and continuous rail',()=>{
  for(const sign of [-1,1]) {
    const z=-1244-6.45-sign*3.12, door=z+sign*0.63;
    for(const h of [3.82,4.6,5.75]) for(const dz of [-0.49,0,0.49]) {
      const depth=firstHit(-1,[-1209.55,h,door+dz],[-1,0,0]);
      assert.ok(depth>2.74 && depth<3.1,'solid panel across open slider or missing interior reveal: '+depth);
    }
    const pane=firstHit(-1,[-1209.55,4.37,z-sign*0.63],[-1,0,0]);
    assert.ok(pane>1.12 && pane<1.4,'no adjacent sliding pane');
    for(const x of [-1209.38,-1209.8,-1210.42,-1210.91,-1211.39,-1212.14]) {
      const floor=4.48-firstHit(-1,[x,4.48,door],[0,-1,0]);
      assert.ok(floor>3.67 && floor<3.74,'missing or raised landing at '+x);
    }
    for(const dz of [-2.46,-1.33,0,1.33,2.46]) {
      const rail=firstHit(-1,[-1209.74,4.781,z+dz],[1,0,0]);
      assert.ok(rail>0.46 && rail<0.65,'missing top rail at '+dz);
    }
  }
});

test('Kelurahan east portico has a walk-in reveal, three risers and a weathering roof, not a blank wall',()=>{
  const z=-1299.75;
  for(const dz of [-1,-0.47,0.47,1]) {
    const reveal=firstHit('w484269173',[-1166.2,1.88,z+dz],[-1,0,0]);
    assert.ok(reveal>1.47 && reveal<1.72,'ground wall seals the portico: '+reveal);
  }
  const floors=[2.8,2.48,2.16,1.64,0.55,-0.74].map(u=>1.1-firstHit('w484269173',[-1166.5+u,1.1,z],[0,-1,0]));
  assert.ok(floors.every((y,i)=>Math.abs(y-[0.37,0.48,0.59,0.72,0.72,0.725][i])<0.02),'unconnected door landing: '+floors);
  const top=pos=>17-firstHit('w484269173',[-1176,17,pos],[0,-1,0]);
  assert.ok(top(z)>top(z+5.54)+0.13 && top(z)>top(z-5.54)+0.13);
});

test('Realta service heads rest on two continuous runners off the metal slope, clear of the south gutter',()=>{
  const id='w501940769', parts=captures.get(id);
  const rails=parts.filter(p=>p.mat==='melSteel' && p.box.min.y>10.65 && p.box.max.x-p.box.min.x>5 && p.box.min.x>-1172);
  assert.equal(rails.length,2);
  const heads=parts.filter(p=>p.mat==='matAndesite' && p.box.min.y>10.86 && p.box.max.y>11.3 && p.box.min.x>-1172);
  assert.equal(heads.length,3);
  for(const head of heads) for(const rail of rails) {
    assert.ok(Math.abs(rail.box.max.y-head.box.min.y)<0.001);
    assert.ok(head.box.min.x>=rail.box.min.x && head.box.max.x<=rail.box.max.x);
    assert.ok(head.box.min.z<=rail.box.min.z && head.box.max.z>=rail.box.max.z);
  }
  const height=z=>13-firstHit(id,[-1178,13,z],[0,-1,0]);
  assert.ok(height(-1240.9)-height(-1235.15)>0.7,'missing fall');
  assert.ok(height(-1233.22)<11,'channel should not be filled with equipment');
});

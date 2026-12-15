import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import test from 'node:test';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {filletGroundRoad} from '../src/world/roads.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {normalizeSarinahBusway} from '../src/world/streetscape/sarinah-jpo.js';
import {buildSariGround,buildSariCanopy,buildSariPodium,buildSariTower,
  EXTERIOR_WORKS,HOTEL_LOBBY_WALK,HOTEL_TOP,PODIUM_TOP,PARK_WAY,sariPacificStaleFootprint} from '../src/world/landmarks/sari-pacific-26.js';

for (const atlas of ['world','world-canonical']) {
  const raw=JSON.parse(gunzipSync(readFileSync('public/compiled/'+atlas+'.json.gz'))),q=raw[0].q;
  const pts2=p=>Array.from({length:p.length/2},(_,i)=>[p[i*2]*q,p[i*2+1]*q]);
  const ring=id=>pts2(raw.find(r=>r.id===id).r[0]);
  const ctx={state:{EXTRA_TREES:[]},WORLD_ANCHORS:{},REC:{b:[]},patch:m=>m,pts2};
  initMath(ctx);await initLandmarkToolkit(ctx);
  for(const r of raw)normalizeSarinahBusway(r);
  const roads=createRoadCorridorIndex(raw.filter(r=>r.k==='r'&&!r.y&&r.p&&pts2(r.p).some(([x,z])=>
    x>-525&&x<-290&&z>0&&z<300)).map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),false))})));
  const clearance=(x,z)=>roads.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:40});
  const nativeCars=[],shrubs=[],f={fid:0};
  const mats=Object.fromEntries('cream roof bronze light gold stone dark leaf paver granite fill metal blue brick tactile wood cover red glass'.split(' ').map(k=>[k,k]));
  mats.park=(x,z,yaw,y)=>nativeCars.push({x,z,yaw,y});
  const parts=[];
  ctx.REC={b:raw.filter(r=>r.k==='b'),a:raw.filter(r=>r.k==='a')};
  ctx.FT=[{}];
  ctx.streetStreamer={enqueueShrubs:(_,v)=>shrubs.push(...v)};
  ctx.LMK={put(mat,g,fid,meta={}){
    assert.ok(mat);
    const bb=g.boundingBox|| (g.computeBoundingBox(),g.boundingBox);
    assert.ok([...bb.min,...bb.max].every(Number.isFinite));
    parts.push({mat,...meta,lo:bb.min,hi:bb.max,n:(g.index?.count||g.attributes.position.count)/3});
    g.dispose();
  }};
  test(atlas+': hotel balcony and roof sit over podium, grounds not floated',t=>{
    buildSariPodium(ctx,{...f,ring:ring('w483591630')},mats);
    assert.equal(ctx.FT[0].top,PODIUM_TOP);
    const pool=parts.find(p=>p.mat==='cover');
    assert.ok(pool&&pool.hi.y<7&&pool.lo.x>-400);
    for(const p of parts)assert.ok(p.hi.y<=PODIUM_TOP+.002);
    const at=parts.length;
    buildSariTower(ctx,{...f,ring:ring('w483591629')},mats);
    const tower=parts.slice(at);
    assert.equal(ctx.FT[0].top,HOTEL_TOP);
    assert.ok(tower.some(p=>p.mat==='red'&&(p.hi.y-p.lo.y)>2.3));
    assert.equal(tower.filter(p=>p.role==='rail').length,520);
    assert.ok(tower.every(p=>p.lo.y>=14.6&&p.hi.y<=72.002));
    const west=tower.filter(p=>p.role==='rail'&&p.lo.x<-417);
    assert.ok(west.some(p=>p.lo.x<-423.4),'rounded bays project outwards on street');
    t.diagnostic('tower triangle count '+tower.reduce((n,p)=>n+p.n,0));
  });
  test(atlas+': arrival and retained park vegetation supported; no street overlap',t=>{
    const at=parts.length;
    buildSariCanopy(ctx,{...f,ring:ring('w657131798')},mats);
    assert.equal(ctx.FT[0].top,6.82);
    buildSariGround(ctx,mats);
    const geom=parts.slice(at);
    const on=(x,z,lo,hi)=>x>=lo.x&&x<=hi.x&&z>=lo.z&&z<=hi.z;
    for(const [x,z,,,,,y] of ctx.state.EXTRA_TREES) {
      assert.ok(parts.some(p=>on(x,z,p.lo,p.hi)&&Math.abs(p.hi.y-y)<.002),'tree support '+[x,z,y]);
      assert.ok(clearance(x,z)>.5, 'tree clearing '+[x,z]);
    }
    assert.ok(shrubs.length>100);
    assert.equal(nativeCars.length,5);
    for(const {x,z} of nativeCars)assert.ok(clearance(x,z)>2.01,'car '+[x,z,clearance(x,z)]);
    for(const geom1 of geom.filter(p=>p.role==='hoarding')){
      const x=(geom1.lo.x+geom1.hi.x)*.5,z=(geom1.lo.z+geom1.hi.z)*.5;
      assert.ok(clearance(x,z)>.15,'hoarding '+[x,z,clearance(x,z)]);
    }
    assert.equal(raw.filter(r=>sariPacificStaleFootprint(r)).length,4);
    const parcel=ring(PARK_WAY);
    for(const [x,z] of EXTERIOR_WORKS)assert.ok(ctx.inRing(x,z,parcel),'worksite stays on its parcel');
    const roadWidth={};
    for(const r of raw)if(['w453631212','w721777987','w1252899186'].includes(r.id))roadWidth[r.id]=r.w;
    assert.equal(Object.keys(roadWidth).length,3);
    assert.ok(Object.values(roadWidth).every(w=>w===3.6));
    const sample=(a,b)=>Array.from({length:21},(_,i)=>[a[0]+i*(b[0]-a[0])/20,a[1]+i*(b[1]-a[1])/20]);
    const work=EXTERIOR_WORKS.flatMap((a,i)=>sample(a,EXTERIOR_WORKS[(i+1)%EXTERIOR_WORKS.length]));
    t.diagnostic('worksite boundary clearance '+Math.min(...work.map(([x,z])=>clearance(x,z))).toFixed(3)+' m');
    for(const [x,z] of work)assert.ok(clearance(x,z)>.15,'worksite closure '+[x,z,clearance(x,z)]);
    for(const [x,z] of HOTEL_LOBBY_WALK)assert.ok(clearance(x,z)>.15,'lobby walk clears driveway '+[x,z]);
    for(const p of geom.filter(p=>p.role==='walk')){
      assert.ok(p.hi.y<.35);
      const gap=clearance((p.lo.x+p.hi.x)/2,(p.lo.z+p.hi.z)/2);
      assert.ok(gap>.4,'walkway clearance '+gap);
    }
  });
}

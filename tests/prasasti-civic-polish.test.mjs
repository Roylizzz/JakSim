import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createPrasastiCivic } from '../src/world/landmarks/prasasti-civic-polish.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import * as P from '../src/world/landmarks/prasasti-plan.js';

for(const name of ['world','world-canonical']) test(name+' civic approaches, west hall vault and unobstructed aisles',async()=>{
  const raw=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+name+'.json.gz',import.meta.url))));
  const q=raw[0].q, decode=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{},patch:m=>m,archSolidPBR:(m,k)=>k,archGlassPBR:(m,k)=>k};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const roads=raw.filter(r=>r.k==='r'&&!r.y&&decode(r.p).some(([x,z])=>x>-1100&&x<-750&&z<-1100&&z>-1400))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  const intel=createRoadCorridorIndex(roads);
  let westRoof=0;
  const put=(m,g,fid)=>{
    const p=g.attributes.position;
    assert.ok(m && p.count && p.array.every(Number.isFinite));
    assert.notEqual(m,'prHedge');
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),z=p.getZ(i);
      if(fid==='w493649864'&&p.getY(i)>10) {
        assert.ok(x < -977,'vault must stay west of the office');
        westRoof++;
      }
      if(p.getY(i)<3) assert.ok(intel.minGroundEdgeClearance(x,z,{maxDist:12})>.12,'road intrusion '+[fid,x,z]);
    }
    g.dispose();
  };
  Object.assign(ctx,ctx.LK,{LMK:{put},stoneLM:'stone',goldM:'gold',matAndesite:'stone'});
  const c=createPrasastiCivic(ctx);
  for(const [fid,role,H] of [['w28934614','mayor',28],['w28934615','ptsp',9],['w493649864','koni',9],['w493649865','hall',9.5],['w496643318','library',20]]){
    const ring=ctx.orient(raw.find(r=>r.id===fid).r.map(decode))[0];
    if(role==='library') assert.ok(c.library(put,ring).v[0]>.9);
    else c.block({fid,ring,o:ctx.obbOf(ring)},{role,H,floors:role==='mayor'?8:2,roof:role==='koni'?'flat':'hip',rise:4});
  }
  assert.ok(westRoof>32);
  for(const [i,l] of [...P.LOTS,P.NORTH_STRIP].entries()){
    const g=ctx.frame(...l.o,P.A),start=ctx.WORLD_ANCHORS.parkedVehicles?.length??0;
    c.lot(g,l,i,put);
    const cars=ctx.WORLD_ANCHORS.parkedVehicles.slice(start);
    assert.ok(cars.length>1);
    for(const a of cars){
      const u=(a.x-g.cx)*g.u[0]+(a.z-g.cz)*g.u[1],v=(a.x-g.cx)*g.v[0]+(a.z-g.cz)*g.v[1];
      assert.ok(Math.abs(u)+(i===2?1:2.35)<l.hu && Math.abs(v)+(i===2?2.35:1)<l.hv);
      if(i===0) assert.ok(Math.abs(u)-2.35>4);
      if(i===1) assert.ok(u-2.35+l.hu>5.4);
    }
  }
  assert.equal(ctx.state.EXTRA_TREES.length,4);
});

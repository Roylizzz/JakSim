import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { getRoadCorridorIntel } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { buildGrhaNiagaFrontage, GRHA_NIAGA_ID, GRHA_NIAGA_TOP } from '../src/world/landmarks/grha-niaga-frontage.js';

for(const atlas of ['world','world-canonical']) test('Grha Niaga: building, JCH directory and private frontage / '+atlas,async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const xy=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*data[0].q,a[2*i+1]*data[0].q]);
  const near=pts=>pts.some(([x,z])=>x>-1420&&x<-1150&&z>1380&&z<1630);
  const record=data.find(r=>r.id===GRHA_NIAGA_ID);
  assert.ok(record?.r?.length);
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{},patch:m=>m};
  initMath(ctx); await initLandmarkToolkit(ctx);
  const ring=ctx.orient(record.r.map(xy))[0];
  ctx.OCC=data.filter(r=>r.k==='b'&&r.id!==GRHA_NIAGA_ID&&near(xy(r.r[0]))).map(r=>ctx.orient(r.r.map(xy))[0]);
  ctx.ROADS=data.filter(r=>r.k==='r'&&!r.y&&near(xy(r.p))).map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,xy(r.p),false))}));
  const road=getRoadCorridorIntel(ctx);
  const mats=Object.fromEntries('stone cream dark glass metal roof paving soil asphalt'.split(' ').map(k=>[k,k]));
  const roles=new Map(); let max=0, min=Infinity;
  ctx.streetStreamer={enqueueShrubs(key,rows){assert.match(key,/grha-niaga/);assert.ok(rows.every(([x,,z])=>!pointInRing(x,z,ring)));}};
  ctx.LMK={put(mat,g,fid,{role,owner}){
    assert.equal(owner,GRHA_NIAGA_ID); assert.equal(fid,19); assert.ok(mat);
    const p=g.attributes.position;
    assert.ok(p.count>=3&&p.array.every(Number.isFinite));
    if(role==='lobby-walk')assert.ok(g.attributes.normal.getY(0)>.85);
    if(role==='lobby-glass')assert.ok(g.attributes.normal.getX(0)>.93);
    roles.set(role,(roles.get(role)||0)+1);
    for(let i=0;i<p.count;i++){
      max=Math.max(max,p.getY(i));
      if(['arrival','lobby-walk','parking-ground','bay-mark','wheel-stop','plant-edge','plant-soil'].includes(role)){
        const x=p.getX(i),z=p.getZ(i);
        min=Math.min(min,road.minGroundEdgeClearance(x,z,{maxDist:20}));
        assert.ok(!ctx.OCC.some(r=>pointInRing(x,z,r)),[role,x,z]);
      }
    }
    g.dispose();
  }};
  const bays=buildGrhaNiagaFrontage(ctx,19,ring,mats);
  t.diagnostic(JSON.stringify({bays,max,min,roles:[...roles],parked:ctx.WORLD_ANCHORS.parkedVehicles?.length}));
  assert.ok(roles.has('lobby-sign')&&roles.has('directory')&&roles.has('lobby-walk')&&roles.has('lobby-glass'));
  assert.ok(bays>=2 && (ctx.WORLD_ANCHORS.parkedVehicles?.length??0)<=bays);
  assert.ok(min>0 && Math.abs(max-GRHA_NIAGA_TOP)<.001);
});

test('The documented green block is not the legacy Thamrin parking/shuttle plaza',()=>{
  const showcase=readFileSync(new URL('../src/world/landmarks/thamrin-cfd-showcase.js',import.meta.url),'utf8');
  assert.doesNotMatch(showcase,/fillParkingLot\(-1194, -1086, 1344, 1430/);
  assert.doesNotMatch(showcase,/addShuttleBus\(-1100.0, 13/);
  assert.doesNotMatch(showcase,/fillParkingLot\(-1368, -1254, 1432, 1492/);
});

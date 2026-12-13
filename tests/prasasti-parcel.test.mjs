import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Ray, Vector3 } from 'three';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { initSharedLandmarkPalette } from '../src/world/landmarks/shared-palette.js';
import { initPrasastiDistrict, PRASASTI_CURATION as own } from '../src/world/landmarks/prasasti-district.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import * as P from '../src/world/landmarks/prasasti-plan.js';

const museum='w199031142', north='ov_b5ede580c3', south='ov_f83d6d7efe';
const ids=[museum,north,south];
const load=name=>JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+name,import.meta.url))));
const data=load('world.json.gz'), q=data[0].q;
const decode=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
const ctx={REC:{b:[]}, WORLD_ANCHORS:{},state:{},patch:m=>m,archSolidPBR:(m,k)=>k,archGlassPBR:(m,k)=>k};
initMath(ctx);
await initLandmarkToolkit(ctx);
const roads=data.filter(r=>r.k==='r'&&!r.y&&decode(r.p).some(([x,z])=>x>-1100&&x<-750&&z<-1100&&z>-1400))
  .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
const intel=createRoadCorridorIndex(roads);
const records = new Map(data.filter(r=>ids.includes(r.id)).map(r=>[r.id,r]));
const calls=new Set(), parts=[];
Object.assign(ctx,{
  ...Object.fromEntries(['ext','frame','box','cyl','edges'].map(k=>[k,ctx.LK[k]])),
  spireM:'spire', lampLM:'lamp', stoneLM:'stone', goldM:'gold', w1Pool:'pool',
  getB(id) {
    if(!records.has(id)) return;
    assert.ok(!calls.has(id),'double registration '+id);
    calls.add(id);
    return {fid:id,ring:ctx.orient(records.get(id).r.map(decode))[0]};
  },
  LMK:{put(m,g,fid) {
    if(!ids.includes(fid)) { g.dispose(); return; }
    const pts=g.getAttribute('position');
    assert.ok(m && pts && pts.count && pts.array.every(Number.isFinite),fid+' invalid geometry: '+m);
    g.computeBoundingBox();
    parts.push({m,pts,fid,idx:g.index?.array,b:g.boundingBox});
    g.dispose();
  }},
});
initSharedLandmarkPalette(ctx);
const previous=globalThis.__EXTRA_SHRUBS;
let rows;
try {
  globalThis.__EXTRA_SHRUBS=[];
  initPrasastiDistrict(ctx);
  rows=globalThis.__EXTRA_SHRUBS;
} finally {
  if(previous) globalThis.__EXTRA_SHRUBS=previous;
  else delete globalThis.__EXTRA_SHRUBS;
}

test('both packed atlases retain the lobby + two interior records; only their own builders take over',()=>{
  assert.deepEqual(calls,new Set(ids));
  for(const atlas of [data,load('world-canonical.json.gz')]) {
    assert.equal(atlas[0].q,q);
    const interior=atlas.filter(r=>r.k==='b' && r.r?.length && r.r[0].length>=6 &&
      P.insideBy(P.POLY,r.r[0][0]*q,r.r[0][1]*q,0) && decode(r.r[0]).every(p=>P.insideBy(P.POLY,...p,0)));
    assert.deepEqual(new Set(interior.map(r=>r.id)),new Set(ids));
    for(const r of interior) {
      assert.ok(own[r.id]?.own);
      assert.deepEqual(decode(r.r[0]).sort(),decode(records.get(r.id).r[0]).sort());
      const geo=parts.filter(p=>p.fid===r.id);
      assert.ok(geo.length>5 && geo.some(p=>p.b.min.y<0));
      if(r.id!==museum) {
        assert.ok(Math.max(...geo.map(p=>p.b.max.y))<6.5);
        const ring=decode(r.r[0]);
        for(const [x,z] of [...P.GRAVES,...P.TREES])
          assert.ok(!P.insideBy(ring,x,z,0) && P.edgeDist(ring,x,z)>1.6);
      }
    }
    for(const id of ['w501954698','w501954699','ov_9693987424']) assert.ok(!own[id]);
  }
});

function firstHit(origin,direction) {
  const ray=new Ray(new Vector3(...origin),new Vector3(...direction).normalize());
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),hit=new Vector3();
  let best=Infinity;
  for(const p of parts) {
    if(!ray.intersectsBox(p.b)) continue;
    const n=p.idx?.length??p.pts.count, at=i=>p.idx?.[i]??i;
    for(let i=0;i<n;i+=3) {
      a.fromBufferAttribute(p.pts,at(i)); b.fromBufferAttribute(p.pts,at(i+1)); c.fromBufferAttribute(p.pts,at(i+2));
      if(ray.intersectTriangle(a,b,c,false,hit)) best=Math.min(best,ray.origin.distanceTo(hit));
    }
  }
  return best;
}
test('actual entrance is open from portico through rear wall onto a continuous garden path',()=>{
  const f=ctx.LK.frame(...P.ORIGIN,P.A);
  for(const v of [-1,0,1]) {
    for(const y of [0.82,2.1]) assert.ok(firstHit(f.P3(18.6,v,y),[-f.u[0],0,-f.u[1]])>34);
    for(let u=-16;u<19;u+=0.34) {
      const y=1-firstHit(f.P3(u,v,1),[0,-1,0]);
      assert.ok(y>=0.23 && y<0.52,'floor gap '+[u,v,y]);
    }
  }
  assert.ok(firstHit(f.P3(-12,3,2),[f.u[0],0,f.u[1]])<1.3,'retain wall returns');
});
test('actual frontage slabs clear asphalt, gate remains open, all motorcycle wheels rest on plaza',()=>{
  for (let i=0;i<P.KERBSIDE.length;i++) {
    const a=P.KERBSIDE[i],b=P.KERBSIDE[(i+1)%P.KERBSIDE.length];
    for(let j=0;j<=60;j++) {
      const x=a[0]+(b[0]-a[0])*j/60,z=a[1]+(b[1]-a[1])*j/60;
      assert.ok(intel.minGroundEdgeClearance(x,z,{maxDist:12})>0.3,'paving intrusion '+[x,z]);
    }
  }
  const bikes=ctx.WORLD_ANCHORS.parkedVehicles;
  assert.equal(bikes.length,4);
  for(const p of bikes) {
    for(const a of [-1,1]) for(const b of [-0.32,0.32]) {
      const x=p.x+Math.cos(p.yaw)*a+Math.sin(p.yaw)*b, z=p.z-Math.sin(p.yaw)*a+Math.cos(p.yaw)*b;
      assert.ok(P.insideBy(P.POLY,x,z,0.45) && P.insideBy(P.PLAZA,x,z,0));
      assert.ok(Math.abs(1-firstHit([x,1,z],[0,-1,0])-p.y)<0.01);
    }
  }
  const [a,b]=P.POLY.slice(P.GATE_EDGE,P.GATE_EDGE+2);
  const g=ctx.LK.frame((a[0]+b[0])/2,(a[1]+b[1])/2,Math.atan2(b[1]-a[1],b[0]-a[0]));
  for(const u of [-1.5,0,1.5]) assert.ok(firstHit(g.P3(u,-1,1),[g.v[0],0,g.v[1]])>3);
  assert.ok(rows.length>=14 && rows.every(row=>row.length===11 && row[10].startsWith('shrub')));
  assert.ok(parts.every(p=>p.m!=='prHedge'));
});

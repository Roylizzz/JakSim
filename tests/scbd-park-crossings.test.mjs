import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { registerParkCrossing, EQUITY_WAY, crossingPlates } from '../src/world/streetscape/scbd-park-crossings.js';
import { putParkStreetEdges } from '../src/world/landmarks/scbd-park-streets.js';

for (const suffix of ['', '-canonical']) test('Equity crossing, Southway gate: '+(suffix||'legacy'), async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q, pts2=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const DX=Object.fromEntries(data.filter(r=>['sigMeta','xw','xwMeta'].includes(r.k)).map(r=>[r.k,r]));
  const ctx={REC:{b:data.filter(r=>r.k==='b')},Qd:q,pts2,patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const roads=ctx.ROADS=data.filter(r=>r.k==='r' && !r.y &&
    pts2(r.p).some(([x,z])=>x>-2120 && x<-1800 && z>4650 && z<5080)).map(r=>({
      r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),false)), y0:0.444+(Number(r.id.slice(1))%17)/17*0.014
    }));
  const rd=roads.find(a=>a.r.id===EQUITY_WAY);
  const index=ctx.roadIntel=createRoadCorridorIndex(roads);
  const atlas=DX.xw, n=atlas.d.length;
  assert.equal(registerParkCrossing(DX,q,{...rd,r:{...rd.r,y:6}}),undefined);
  assert.equal(registerParkCrossing(DX,q,{...rd,r:{...rd.r,o:0}}),undefined);
  assert.equal(registerParkCrossing(DX,q,{...rd,pl:new ctx.PL([[-2051,4798],[-2051,4742]])}),undefined);
  assert.equal(registerParkCrossing({...DX,sigMeta:{d:[{id:'other'}]}},q,rd),undefined);
  const xw=ctx.scbdParkCrossing=registerParkCrossing(DX,q,rd);
  assert.ok(xw);
  assert.equal(DX.xw.d.length,n+1);
  assert.equal(atlas.d.length,n,'leave source records intact');
  if (DX.xwMeta) assert.equal(DX.xwMeta.d.at(-1).i,n);
  assert.equal(registerParkCrossing(DX,q,rd),undefined);
  assert.equal(DX.xw.d.length,n+1);
  const path=new ctx.PL(pts2(xw.line));
  const hit=DX.xw.d.filter(a=>{const p=new ctx.PL(pts2(a));const [x,z]=p.at(p.L/2);return Math.hypot(x-xw.x,z-xw.z)<8});
  assert.deepEqual(hit,[xw.line]);
  assert.ok(path.L>10 && path.L<11);
  for (const [x,z] of path.p) assert.ok(index.minGroundEdgeClearance(x,z,{maxDist:5})>0.9);
  const signs=crossingPlates(xw);
  assert.equal(signs.length,2);
  for(const {x,z,ang} of signs) {
    assert.ok(Math.cos(ang)>0.99 && z>xw.z+2);
    assert.ok(index.minGroundEdgeClearance(x,z,{maxDist:5})>0.5);
  }
  const mats=Object.fromEntries(['silver','dark','white','granite','yellow','teal','blue'].map(k=>[k,k]));
  const blue=[], ends=new Set(), faces=[];
  ctx.mkArchSign=(w,h,key)=>key;
  ctx.putArchSign=(key,w,h,f)=>{if(key==='parkEastSplit')faces.push(f.v)};
  ctx.WORLD_ANCHORS={crosswalks:[{kind:'osm',mid:path.at(path.L/2)}]};
  ctx.LMK={put(mat,g){
    const p=g.attributes.position;
    if (mat==='blue') blue.push(p.count);
    if (mat==='granite') for(let i=0;i<p.count;i++) {
      const x=p.getX(i), z=p.getZ(i);
      if(Math.abs(z-xw.z)<2 && Math.abs(p.getY(i)-xw.y0-0.006)<0.001) {
        assert.ok(index.minGroundEdgeClearance(x,z,{maxDist:5})>0.10);
        ends.add(Math.sign(x-xw.x));
      }
    }
    g.dispose();
  }};
  putParkStreetEdges(ctx,1,()=>false,mats);
  assert.deepEqual(ends,new Set([-1,1]));
  assert.equal(blue.length,2);
  assert.equal(faces.length,1);
  assert.ok(faces[0][0]>0.65 && faces[0][1]<-0.5);
  t.diagnostic(JSON.stringify({line:pts2(xw.line),signs,aprons:ends.size,parkMachines:blue.length}));
});
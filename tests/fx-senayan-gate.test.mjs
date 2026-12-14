import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { buildFxSenayanGate } from '../src/world/landmarks/fx-senayan-gate.js';

test('fX: never substitute an unrelated or displaced driveway', () => {
  buildFxSenayanGate({ROADS:[]});
  const lane={id:'w1040478742',c:'service',w:3.5,pts:[[0,0],[0,16]]};
  buildFxSenayanGate({ROADS:[lane]});
  buildFxSenayanGate({ROADS:[{...lane,y:1,pts:[[-2605.5,4465.5],[-2618,4476.5]]}]});
});

for (const atlas of ['world','world-canonical']) test(atlas+': Senayan Gate stays off both drives; sign faces Pintu Satu',async t=>{
  const data=JSON.parse(gunzipSync(readFileSync('public/compiled/'+atlas+'.json.gz')));
  const Qd=data[0].q;
  const pts2=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*Qd,p[2*i+1]*Qd]);
  const zone=r=>r.k==='r' && pts2(r.p).some(([x,z])=>Math.hypot(x+2610,z-4470)<75);
  const ctx={patch:m=>m, Qd, pts2, state:{}, REC:{b:[]}, CFG:{}};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const roads=data.filter(zone).map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),false))}));
  const index=ctx.roadIntel=createRoadCorridorIndex(roads);
  const self='w1040478742', others={excludeIds:new Set([self])};
  for(const id of [self,'w496025719','w453690486','w453690489','w652390445']) assert.ok(index.getRoad(id));
  const [a,b]=index.getRoad(self).pts;
  const signDistance=(x,z)=>((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/index.getRoad(self).totalLen;
  const plants=[], m={white:1,amber:2,yellow:3,paver:4,black:5,steel:6};
  ctx.streetStreamer={enqueueShrubs(key,rows){assert.equal(key,'fx-senayan-gate');plants.push(...rows);}};
  let min=Infinity,head=Infinity,letters=0,triangles=0,stripes=0;
  ctx.LMK={put(mat,g,fid){
    assert.equal(fid,18);
    if (mat===m.yellow) stripes++;
    const p=g.attributes.position;
    assert.ok(p.array.every(Number.isFinite));
    triangles+=(g.index?.count??p.count)/3;
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
      assert.ok(index.minGroundEdgeClearance(x,z,others)>.18);
      const d=index.minGroundEdgeClearance(x,z);
      if(y<4.7) min=Math.min(min,d);
      if(d<=0) head=Math.min(head,y);
      if(mat===m.white){assert.ok(signDistance(x,z)<4.1);letters++;}
    }
    g.dispose();
  }};
  buildFxSenayanGate(ctx,18,m);
  assert.ok(letters>0 && triangles<3000);
  assert.ok(min>.18 && head>=4.74 && Number.isFinite(head));
  assert.equal(plants.filter(([,y])=>y===.99).length,10);
  assert.equal(stripes,14);
  assert.equal(plants.filter(([,y])=>y===.595).length,33);
  const axis=ctx.LK.frame(...a,Math.atan2(a[0]-b[0],b[1]-a[1]));
  const along=([x,,z])=>(x-a[0])*axis.u[0]+(z-a[1])*axis.u[1];
  assert.equal(plants.filter(p=>along(p)<-18).length,21);
  assert.equal(plants.filter(p=>along(p)>6.5).length,12);
  for(const [x,,z] of plants) assert.ok(index.minGroundEdgeClearance(x,z)>.7);
  t.diagnostic(JSON.stringify({minMargin:min,head,triangles,plants:plants.length}));
  const blocked=createRoadCorridorIndex([...roads,{c:'service',w:8,id:'new',pts:[a,b]}]);
  buildFxSenayanGate({...ctx,roadIntel:blocked,LMK:{put(){assert.fail('gate across a widened road');}}},18,m);
});

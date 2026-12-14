import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { buildFxSenayanGate, getFxSenayanGatePlan } from '../src/world/landmarks/fx-senayan-gate.js';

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
  const ids=['w496025719','w1040478742'], others={excludeIds:new Set(ids)};
  const plan=getFxSenayanGatePlan(index,ctx.LK.frame);
  assert.ok(plan,atlas);
  assert.deepEqual(plan.lanes,ids);
  assert.equal(plan.supports.length,3);
  const {f,station,span,left}=plan;
  const along=(x,z)=>(x-f.cx)*f.u[0]+(z-f.cz)*f.u[1];
  const signDistance=(x,z)=>(x-f.cx)*f.v[0]+(z-f.cz)*f.v[1];
  const plants=[], m={white:1,yellow:3,paver:4,black:5,steel:6};
  ctx.streetStreamer={enqueueShrubs(key,rows){assert.equal(key,'fx-senayan-gate');plants.push(...rows);}};
  let min=Infinity,head=Infinity,letters=0,triangles=0,stripes=0;
  let paversEast=0,paversWest=0,headHit=new Set(),continuousTruss=false,rearAprons=0;
  ctx.LMK={put(mat,g,fid){
    assert.equal(fid,18);
    if (mat===m.yellow) stripes++;
    const p=g.attributes.position;
    assert.ok(p.array.every(Number.isFinite));
    triangles+=(g.index?.count??p.count)/3;
    let leftmost=Infinity,rightmost=-Infinity,lowest=Infinity,maxV=-Infinity;
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),z=p.getZ(i),y=p.getY(i),u=along(x,z);
      leftmost=Math.min(leftmost,u);rightmost=Math.max(rightmost,u);lowest=Math.min(lowest,y);maxV=Math.max(maxV,signDistance(x,z));
      assert.ok(index.minGroundEdgeClearance(x,z,others)>.17,JSON.stringify({x,z,y,u,type:mat}));
      const d=index.minGroundEdgeClearance(x,z);
      if(y<4.7) min=Math.min(min,d);
      if(d<=0) {
        head=Math.min(head,y);
        for(const id of ids)if(index.minGroundEdgeClearance(x,z,{includeIds:new Set([id])})<=0)headHit.add(id);
      }
      if(mat===m.white){assert.ok(signDistance(x,z)<station-.47);letters++;}
    }
    if(lowest>=4.75 && leftmost<span[0]+.05 && rightmost>span[1]-.05)continuousTruss=true;
    if(mat===m.paver && rightmost>38 && leftmost>26.8)paversEast++;
    if(mat===m.paver && leftmost<-15 && rightmost>-12.4 && rightmost<-9.3)paversWest++;
    if(mat===m.paver && leftmost<-16 && leftmost>-18 && maxV>19)rearAprons++;
    g.dispose();
  }};
  buildFxSenayanGate(ctx,18,m);
  assert.ok(letters>0 && triangles<3500);
  assert.ok(continuousTruss,'one continuous top beam spans both openings');
  assert.ok(min>.17 && head>=4.74 && Number.isFinite(head));
  const clearanceUnderTruss = [left,0].map(u=>index.minGroundEdgeClearance(...f.P(u,station)));
  assert.ok(clearanceUnderTruss.every(d=>d<-1.45));
  assert.deepEqual([...headHit].sort(),ids.slice().sort());
  assert.ok(paversEast>=2 && paversWest>=1 && rearAprons===2,JSON.stringify({paversEast,paversWest,rearAprons}));
  assert.equal(stripes,14);
  assert.ok(plants.length>=45);
  assert.ok(plants.some(([x,,z])=>along(x,z)<-12 && along(x,z)>-16));
  assert.ok(plants.some(([x,,z])=>along(x,z)>31));
  for(const [x,,z] of plants) assert.ok(index.minGroundEdgeClearance(x,z)>.65);
  const [a,b]=index.getRoad(ids[1]).pts;
  const blocked=createRoadCorridorIndex([...roads,{c:'service',w:8,id:'new',pts:[a,b]}]);
  buildFxSenayanGate({...ctx,roadIntel:blocked,LMK:{put(){assert.fail('gate across a third or widened road');}}},18,m);
  const withoutSide=createRoadCorridorIndex(roads.filter(({r})=>r.id!==ids[0]));
  assert.equal(getFxSenayanGatePlan(withoutSide,ctx.LK.frame),undefined);
  t.diagnostic(JSON.stringify({minMargin:min,head,triangles,plants:plants.length,openings:[plan.supports[1]-plan.supports[0]-1.08,plan.supports[2]-plan.supports[1]-1.08],truss:span[1]-span[0],laneCentres:[left,0]}));
});

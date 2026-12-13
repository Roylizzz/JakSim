import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { GATOT_REFUGE, gatotRefugePlan, buildGatotRefuge } from '../src/world/landmarks/scbd-gatot-refuge.js';
for(const atlas of ['', '-canonical']) test('paired Gatot refuge '+(atlas||'legacy'),async t=>{
  const all=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+atlas+'.json.gz',import.meta.url))));
  const q=all[0].q, decode=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const ctx={state:{},patch:m=>m,REC:{b:[],p:[]},BID:new Map()};
  initMath(ctx); await initLandmarkToolkit(ctx);
  ctx.ROADS=all.filter(r=>r.k==='r'&&!r.y&&decode(r.p).some(([x,z])=>x>-1500&&x<-1340&&z>4320&&z<4510))
    .map(r=>({r,y0:.445,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  ctx.roadIntel=createRoadCorridorIndex(ctx.ROADS);
  const anchors=GATOT_REFUGE.cross.map(mid=>({kind:'osm',mid}));
  ctx.WORLD_ANCHORS={crosswalks:anchors.slice(0,1)};
  assert.equal(gatotRefugePlan(ctx),null);
  ctx.WORLD_ANCHORS.crosswalks=anchors;
  const plan=gatotRefugePlan(ctx);
  assert.ok(plan && plan.lo>=3.8 && plan.hi<=14.42 && plan.hi-plan.lo>6.5);
  const H=Object.fromEntries(['matScbdCream','matScbdSilver','matScbdDark','mat3DGold','matScbdWhite'].map(k=>[k,k]));
  let triangles=0,clearance=Infinity;
  ctx.addFeat=(type,row)=>{assert.equal(type,'m');return row.id;};
  ctx.LMK={put(mat,geom,id){
    assert.equal(id,'scbd-gatot-pedestrian-refuge');
    const p=geom.attributes.position;triangles+=(geom.index?.count??p.count)/3;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);assert.ok(Number.isFinite(x+y+z));
      clearance=Math.min(clearance,ctx.roadIntel.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:10}));
      if (y>.67) {
        const [a,b]=GATOT_REFUGE.cross,ux=b[0]-a[0],uz=b[1]-a[1];
        assert.ok(Math.abs(((z-a[1])*ux-(x-a[0])*uz)/Math.hypot(ux,uz))>1.5);
      }
    }
    geom.dispose();
  }};
  assert.equal(buildGatotRefuge(ctx,H).bollards.length,2);
  assert.ok(clearance>.103,clearance);
  assert.ok(triangles>120 && triangles<900,triangles);
  t.diagnostic(JSON.stringify({lo:plan.lo,hi:plan.hi,triangles,clearance}));
});

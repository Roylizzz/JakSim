import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pointInRing, distToRingBoundary } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { discoveryPlan, buildDiscoveryTower, buildDiscoveryPodium } from '../src/world/landmarks/scbd-discovery.js';

for(const name of ['world','world-canonical'])test(name+' Discovery: service clearance, separate street fronts, fifth-level deck, shaft',async()=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+name+'.json.gz',import.meta.url))));
  const q=data[0].q, decode=a=>Array.from({length:a.length/2},(_,i)=>[a[i*2]*q,a[i*2+1]*q]);
  const ctx={REC:{b:[]},patch:m=>m};
  initMath(ctx); await initLandmarkToolkit(ctx);
  const read=id=>ctx.orient(data.find(r=>r.id===id).r.map(decode))[0];
  const ring=read('w513514528'),tower=read('w1244589744');
  const roads=data.filter(r=>r.k==='r'&&!r.y&&decode(r.p).some(([x,z])=>x>-2250&&x<-2010&&z>4500&&z<4720))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  const intel=createRoadCorridorIndex(roads);
  const clear=(x,z)=>intel.minGroundEdgeClearance(x,z,{maxDist:20});
  const plan=discoveryPlan(ctx.LK,ring);
  const pathClear=outline=>{
    let min=Infinity;
    for(const {a,b} of ctx.LK.edges(outline,.1)){
      for(let j=0;j<=80;j++)min=Math.min(min,clear(...a.map((x,i)=>x+(b[i]-x)*j/80)));
    }
    return min;
  };
  assert.ok(pathClear(ring)<0,'this control must catch the north service conflict');
  assert.ok(pathClear(plan.ground)>.32,'ground clearance '+pathClear(plan.ground));
  assert.ok(pathClear(discoveryPlan(ctx.LK,ring.toReversed()).ground)>.32);
  const safeDeck=(x,z)=>{
    assert.ok(pointInRing(x,z,ring)&&distToRingBoundary(x,z,ring)>.68,'off podium '+[x,z]);
    assert.ok(!pointInRing(x,z,tower),'in tower '+[x,z]);
  };
  const m={glass:1,dark:2,shade:3,silver:4,water:5,stone:6,linen:7,wood:8,warm:9,roof:10,name:11};
  const lanes=[],signs=[],plants=[];
  let triangles=0,max=0,art=0;
  ctx.streetStreamer={enqueueShrubs(k,items){plants.push(...items);}};
  ctx.LMK={put(mat,g,id){
    assert.ok(mat && (id===1||id===2));
    const p=g.attributes.position;
    triangles+=(g.index?.count??p.count)/3;
    const offsets=[];
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
      assert.ok(Number.isFinite(x+y+z));
      if(y<4.8)assert.ok(clear(x,z)>.25,'road conflict '+[x,z,y]);
      if(id===1&&x<-2123&&y>=15) {
        if (mat===m.wood||mat===m.water||mat===m.linen||mat===m.stone) safeDeck(x,z);
        if(mat===m.water) offsets.push((x-plan.deck.cx)*plan.deck.v[0]+(z-plan.deck.cz)*plan.deck.v[1]);
      }
      if(id===2) {
        assert.ok(y>14.68 && x>-2121);
        max=Math.max(max,y);
      }
    }
    if(mat===m.water)lanes.push([Math.min(...offsets),Math.max(...offsets)]);
    g.dispose();
  }};
  buildDiscoveryPodium(ctx,{ring,fid:1},m,(f,u,v,y,s,title)=>{
    signs.push(title);
    if(title==='LE BURGER')assert.ok(f.v[1]>.92 && f.cx<-2161);
    if(title==='DISCOVERY SCBD')assert.ok(f.v[0]>.98 && f.cz<4630);
  },(f,u,v,y,w)=>{assert.ok(f.v[0]>.98 && y-w/2>.30 && y+w/2<4.12); art++;});
  assert.deepEqual(signs,['DISCOVERY SCBD','LE BURGER']);
  assert.equal(art,1);
  assert.ok(lanes.length===2&&lanes[0][1]<-1&&lanes[1][0]>1,'keep a dry walk between the pools');
  assert.equal(plants.length,52);
  for(const [x,y,z] of plants) if(y>9) safeDeck(x,z); else assert.ok(clear(x,z)>1.20);
  console.log({name,podium:triangles,clear:pathClear(plan.ground),prior:pathClear(ring)});
  assert.ok(triangles<3500);
  triangles=0;
  buildDiscoveryTower(ctx,{ring:tower,fid:2},m);
  console.log({name,shaft:triangles});
  assert.equal(max,120);
  assert.ok(triangles>2000&&triangles<6400);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing, distToRingBoundary } from '../src/world/arch/tectonic-kernel.js';
import { placeCidengSiantar } from '../src/world/landmarks/cideng-siantar.js';
import { siantarShade } from '../src/world/vegetation/cideng-siantar-plan.js';
import { computeTreeInstanceScale, effectiveCrownRadius, WALL_CLEARANCE_M } from '../src/world/vegetation/tree-clearance.js';
import { createLateShrubIntake } from '../src/world/vegetation/late-shrub-intake.js';
import { TERRAIN_CONSTANTS } from '../src/world/terrain-engine.js';

function distance(line,x,z) {
  let best=Infinity;
  for (let i=1;i<line.length;i++) {
    const [a,b]=line[i-1], dx=line[i][0]-a, dz=line[i][1]-b;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
    best=Math.min(best,Math.hypot(x-a-t*dx,z-b-t*dz));
  }
  return best;
}

for (const variant of ['world','world-canonical']) test('Cideng Siantar: walkable rims and planted dry bank, '+variant,t=>{
  const raw=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+variant+'.json.gz',import.meta.url))));
  const q=raw[0].q;
  const pts2=a=>Array.from({length:a.length/2},(_,i)=>[q*a[2*i],q*a[2*i+1]]);
  const near=a=>pts2(a).some(([x,z])=>x>-2480&&x<-1610&&z>-1540&&z<-950);
  const ctx={REC:{},Qd:q,pts2,state:{}};
  initMath(ctx);
  for(const k of ['r','w','l','b','a']) ctx.REC[k]=raw.filter(b=>b.k===k);
  const {REC}=ctx;
  const local=REC.r.filter(r=>near(r.p));
  ctx.roadIntel=createRoadCorridorIndex(local.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),false))})));
  const walls=REC.b.concat(REC.a.filter(a=>['pa','pi','pv','wa'].includes(a.t)))
    .filter(b=>near(b.r[0])).map(b=>pts2(b.r[0]));
  const drives=local.map(r=>[pts2(r.p),(r.w||4)/2]);
  const rails=REC.l.filter(r=>near(r.p)).map(r=>pts2(r.p));
  const waters=REC.w.filter(r=>near(r.p)).map(r=>[pts2(r.p),r.w/2]);
  const channel=REC.w.find(r=>r.id==='w497608690');
  if (!channel) {
    assert.equal(variant,"world-canonical","missing core waterway");
    const atlas=JSON.parse(gunzipSync(readFileSync(new URL('../public/data/jakpus-canonical.json.gz',import.meta.url))));
    for(const id of ['w497608690','w28706831','w497608689']){
      const reach=atlas.find(b=>b.k==='w' && b.id===id);
      assert.ok(reach?.tn && reach.ly===-1,'only omit confirmed buried reaches: '+id);
      assert.ok(!REC.w.some(b=>b.id===id),'no duplicated surface water: '+id);
    }
    assert.equal(placeCidengSiantar(ctx,channel),undefined,"never invent a green strip without the waterway");
    return;
  }
  const cw={...channel,p:pts2(channel.p)};
  assert.equal(cw.w,7.5);
  const pl=new ctx.PL(cw.p);
  const shade=siantarShade(pl,cw.w,ctx.hj);
  assert.equal(shade.length,23);
  let bankMin=Infinity, pathMin=Infinity;
  function check(x,z,pad,wall) {
    const curb=Math.min(ctx.roadIntel.minGroundEdgeClearance(x,z,{driveOnly:false}),
      ...drives.map(([l,hw])=>distance(l,x,z)-hw))-pad;
    const dry=Math.min(...waters.map(([l,hw])=>distance(l,x,z)-hw))-pad;
    assert.ok(curb>=2.1,'walkway or bridge at '+[x,z,curb]);
    assert.ok(dry>=3.6,'hydro carve at '+[x,z,dry]);
    assert.ok(rails.every(l=>distance(l,x,z)>5+pad));
    assert.ok(walls.every(r=>!pointInRing(x,z,r)&&distToRingBoundary(x,z,r)>wall),'private edge '+[x,z,wall]);
    pathMin=Math.min(pathMin,curb);
    bankMin=Math.min(bankMin,dry);
  }
  for(const [i,[x,z,sp,src,s]] of shade.entries()){
    const cr=effectiveCrownRadius(sp,computeTreeInstanceScale(src,ctx.hj(x,z),s));
    check(x,z,1,cr+WALL_CLEARANCE_M);
    assert.ok(!shade.slice(0,i).some(([u,v])=>Math.hypot(u-x,v-z)<7.2));
  }
  const cells=[],cfgs=['shrub','shrubPalm','shrubGrass'].map(key=>({key}));
  const intake=createLateShrubIntake({cells,cfgs,cellSize:280});
  const terrainH=(x,z)=>.04+.03*ctx.hj(x,z);
  ctx.terrainH=terrainH;
  let rows;
  ctx.streetStreamer={enqueueShrubs(key,batch){
    assert.equal(key,'cideng-siantar-banks');
    rows=batch;
    return intake.enqueue(key,batch);
  }};
  const accepted=placeCidengSiantar(ctx,cw);
  assert.ok(accepted>=165 && accepted<=210);
  assert.equal(rows.length,accepted);
  assert.equal(new Set(rows.map(row=>row[10])).size,3);
  for(const [x,y,z,,w] of rows) {
    check(x,z,w,1.2+w);
    assert.equal(y,terrainH(x,z)+.04);
  }
  assert.equal(placeCidengSiantar(ctx,cw),0,'repeat mount');
  assert.equal(intake.stats().curatedShrubs,accepted);
  assert.equal(placeCidengSiantar(ctx,{...cw,id:'w493599490'}),undefined,'do not take over Duri');
  assert.equal(placeCidengSiantar({},cw),undefined,'no index, no blind planting');
  t.diagnostic(JSON.stringify({shade:shade.length,shrubs:accepted,walkAfterPad:pathMin,dryAfterPad:bankMin}));
});

test('the narrow canal has a single rail on the actual clipped coping, not hovering duplicate posts',()=>{
  const source=p=>readFileSync(new URL('../src/world/'+p,import.meta.url),'utf8');
  assert.ok(.55>TERRAIN_CONSTANTS.TURAP_TOP_Y);
  assert.match(source('roads.js'),/r\.w >= 8\.0 \|\| r\.id === 'w497608690'[\s\S]{1,580}addRailBox\(aM, postEnd, _turapTopY,/);
  assert.match(source('landmarks/tomang-cideng.js'),/placeCidengSiantar\(ctx,cw\);\s*continue;/);
  assert.match(source('vegetation/trees-wind-bakes.js'),/siantarShade\(pl,wr\.w,hj\)[\s\S]{1,430}TREES\.push\(tree\);\s*\}\s*continue;/);
});

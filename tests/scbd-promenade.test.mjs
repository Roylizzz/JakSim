import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { pointInRing, distToRingBoundary } from '../src/world/arch/tectonic-kernel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { buildScbdPromenade } from '../src/world/landmarks/scbd-promenade.js';
import { PARK_APPROACHES, blocksParkApproach } from '../src/world/landmarks/scbd-promenade-plan.js';

const source = name => readFileSync(new URL('../src/world/'+name,import.meta.url),'utf8');
test('one owner: no redundant palms, parasols or fake stalls on the park approaches', () => {
  const furniture = source('streetscape/street-furniture.js'), env = source('landmarks/scbd-district-env.js');
  assert.match(furniture,/if \(blocksParkApproach\(r.id, px, pz, tx, tz\)\) continue;/);
  assert.doesNotMatch(source('landmarks/scbd-site-kit.js'),/pushRoyal\(-1962.5|\[-1973, 4764/);
  assert.match(env,/buildScbdPromenade\(ctx, fidEnv/);
  assert.doesNotMatch(env,/buildScbdLeafCanopy/);
  assert.ok(blocksParkApproach('w1244186474',-2024.3,4779.5,0,-1));
  assert.ok(blocksParkApproach('w1244186474',-2024.1,4794.5,0,-1));
  assert.ok(!blocksParkApproach('w1244186474',-2032.6,4779.5,0,-1));
  assert.ok(!blocksParkApproach('w1244186474',-2024.3,4786,0,-1));
  assert.ok(!blocksParkApproach('w1244186475',-2024.3,4779.5,0,-1));
  assert.ok(blocksParkApproach('w453680652',-2015,4985.5,-1,0));
  assert.ok(!blocksParkApproach('w453680652',-2015,4993.5,-1,0));
});

for (const suffix of ['', '-canonical']) test('SCBD pedestrian spine : clear doors and walks '+(suffix||'default'),async t=>{
  const ctx={REC:{b:[]},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m,state:{},WORLD_ANCHORS:{seats:[]},BID:new Map()};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const raw=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=raw[0].q;
  const decode=flat=>Array.from({length:flat.length/2},(_,i)=>[flat[2*i]*q,flat[2*i+1]*q]);
  const near=pts=>pts.some(([x,z])=>x>-2070&&x<-1880&&z>4660&&z<5055);
  const roads=raw.filter(r=>r.k==='r'&&!r.y&&near(decode(r.p)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  const spur=roads.find(rd=>rd.r.id==='w1244186485');
  assert.ok(spur && spur.r.c==='service' && spur.r.w===3.5);
  // Project both rows with the production stall spacing and lateral offset.
  for(let s=3.2;s<spur.pl.L-3;s+=3)for(const sd of [-1,1]){
    const [x,z,tx,tz]=spur.pl.at(s), offset=sd*(spur.r.w/2+2.35);
    assert.ok(blocksParkApproach(spur.r.id,x+tz*offset,z-tx*offset,tx,tz));
  }
  assert.ok(!blocksParkApproach(spur.r.id,-1910,4690,1,0));
  const walls=raw.filter(r=>r.k==='b'&&near(decode(r.r[0]))).map(r=>[r.id,decode(r.r[0])]);
  const intel=createRoadCorridorIndex(roads);
  assert.equal(PARK_APPROACHES.length,21);
  const bakery=PARK_APPROACHES.filter(a=>a.way==='w1244186473');
  assert.equal(bakery.length,1);
  assert.equal(bakery[0].host,'w228375704');
  assert.ok(blocksParkApproach('w1244186473',-1899.2,4796.75,0,1));
  assert.ok(!blocksParkApproach('w1244186473',-1891.1,4796.75,0,1),'opposite curb untouched');
  assert.ok(!blocksParkApproach('w1244186473',-1899.2,4786,0,1),'adjacent bays untouched');
  assert.equal(new Set(PARK_APPROACHES.map(l=>l.host)).size,14);
  for(const {host,way,corners:[a,b,c,d]} of PARK_APPROACHES){
    const wall=walls.find(([id])=>id===host)?.[1];
    assert.ok(wall,host);
    if (host==='w498977779' || host==='w528667325') {
      // Match the shell's signed local U. A mirrored door still lands on
      // the right wall but faces the wrong end of the building.
      const north=host==='w498977779';
      const face=ctx.LK.edges(wall).map(e=>({
        fr:ctx.LK.frame(...e.fr.P(e.l/2,0),e.fr.a+Math.PI), length:e.l,
      })).filter(e=>e.fr.v[1]*(north?-1:1)>.92).sort((a,b)=>b.length-a.length)[0];
      const [x,z]=north?face.fr.P(6.61,.76):face.fr.P(-3.05,2);
      assert.ok(Math.hypot(x-(a[0]+d[0])/2,z-(a[2]+d[2])/2)<.05,host+' door');
    }
    const road=roads.find(({r})=>r.id===way);
    assert.ok(road,way);
    for(const [toe,edge] of [[a,b],[d,c]]) {
      const v=distToRingBoundary(toe[0],toe[2],wall);
      assert.ok(v>.25 && v<2.51,host+' tread '+v);
      const gap=Math.min(...road.pl.p.slice(1).map((p,i)=>distToRingBoundary(edge[0],edge[2],[road.pl.p[i],p])))-road.r.w/2;
      assert.ok(gap>=-.11 && gap<.11,host+' '+way+' gap '+gap);
      assert.ok(Math.abs(toe[1]-edge[1]) < .16*Math.hypot(toe[0]-edge[0],toe[2]-edge[2]),host+' grade');
    }
  }
  let triangles=0, mats=new Set(), shrubs=[], drive=Infinity, foot=Infinity;
  const check=(x,y,z)=>{
    const d = intel.minGroundEdgeClearance(x,z);
    drive=Math.min(drive,d);
    assert.ok(d>=-.01,'carriageway '+[x,y,z,d]);
    const wall = walls.find(([,p])=>pointInRing(x,z,p));
    assert.ok(!wall, 'building '+[wall?.[0],x,y,z]);
    if (y>.30 && y<2.6) {
      const a=intel.minGroundEdgeClearance(x,z,{driveOnly:false});
      foot=Math.min(foot,a);
      assert.ok(a>.30,'walking clearance '+[x,y,z,a]);
      assert.ok(!PARK_APPROACHES.some(({bounds:[x0,x1,z0,z1]})=>x>x0&&x<x1&&z>z0&&z<z1),'door blocked');
    }
  };
  ctx.streetStreamer={enqueueShrubs(tag,rows){assert.equal(tag,'scbd-promenade');shrubs.push(...rows);}};
  ctx.LMK={put(mat,g,fid){
    assert.ok(mat && fid===123);
    mats.add(mat);
    const pos=g.attributes.position;
    assert.ok(pos.count && pos.array.every(Number.isFinite));
    triangles+=(g.index?.count??pos.count)/3;
    for(let i=0;i<pos.count;i++) check(pos.getX(i),pos.getY(i),pos.getZ(i));
    g.dispose();
  }};
  const matsByName = Object.fromEntries(['stone','paving','timber','green','iron','steel','light','cream'].map(k=>[k,k]));
  buildScbdPromenade(ctx,123,matsByName);
  assert.equal(mats.size,8);
  assert.equal(ctx.WORLD_ANCHORS.seats.length,20);
  assert.equal(ctx.state.EXTRA_TREES.length,3);
  assert.equal(shrubs.length,94);
  for(const [x,z] of ctx.state.EXTRA_TREES) check(x,.84,z);
  for(const [x,y,z] of shrubs) check(x,y,z);
  t.diagnostic(JSON.stringify({triangles,drive,foot}));
  assert.ok(triangles<12000);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { buildCidengFrontage, buildLippoThamrin } from '../src/world/landmarks/cideng-thamrin.js';
import { isCidengWorksiteFill } from '../src/world/landmarks/cideng-thamrin-plan.js';
import { createGeoAuditSession, runGeoAudit } from '../src/world/arch/geo-audit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing,distToRingBoundary } from '../src/world/arch/tectonic-kernel.js';
import { mrtBuildingBlocker, mrtPortalPlan } from '../src/world/streetscape/mrt-portals-plan.js';
import { thamrinVerge } from '../src/world/streetscape/thamrin-verge.js';

for(const name of ['world','world-canonical']) test(name+' · Cideng, Lippo and the east works',async t=>{
  const raw=JSON.parse(gunzipSync(readFileSync('public/compiled/'+name+'.json.gz')));
  const q=raw[0].q,pts2=a=>Array.from({length:a.length/2},(_,i)=>[a[i*2]*q,a[i*2+1]*q]);
  const near=([x,z])=> x>-780&&x< -430&&z>470&&z<990;
  const buildings=raw.filter(b=>b.k==='b'&&pts2(b.r[0]).some(near));
  const stale=buildings.filter(isCidengWorksiteFill);
  assert.equal(stale.length,8);
  for(const b of stale) for(const patch of [{lv:2},{t:'retail'},{n:'office'},{heightSource:'osm_real'}])
    assert.equal(isCidengWorksiteFill({...b,...patch}),false,b.id+': new evidence must win');
  const hosts=buildings.filter(b=>!isCidengWorksiteFill(b)).map(b=>[b.id,pts2(b.r[0])]);
  const lippo='w851599142';
  const ring=hosts.find(([id])=>id===lippo)[1];
  const bank=raw.find(r=>r.id==='w28908008');
  const rows=[], audit=createGeoAuditSession(),pushed=[];
  const ctx={state:{},FT:{1:{}},Qd:q,pts2,patch:m=>m,WORLD_ANCHORS:{},REC:{b:buildings,w:[bank]},
    streetStreamer:{enqueueShrubs:(_,data)=>rows.push(...data)}};
  initMath(ctx);await initLandmarkToolkit(ctx);ctx.FT[1]={};
  ctx.addFeat=(kind,r)=>{assert.equal(r.t,'construction');return 2;};
  ctx.ROADS=raw.filter(r=>r.k==='r'&&!r.y&&pts2(r.p).some(near)).map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),false))}));
  const drive=createRoadCorridorIndex(ctx.ROADS);
  const plan=thamrinVerge(ctx);
  // Pintu B occupies an actual stair head, not the entire 2017 estimate.
  const portal=mrtPortalPlan(drive,{blocked:mrtBuildingBlocker(buildings,pts2),stations:['bundaranHI']})
    .active.find(p=>p.node==='n11871166079');
  assert.ok(portal && portal.tx<-.999);
  hosts.find(([id])=>id==='w492893119')[1]=[[0,-1],[1,-1],[1,1],[0,1]].map(([u,v])=>portal.at(u*portal.depth,v*portal.hw));
  const gap=(x,z)=>drive.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:80});
  const keepOpen=(x,z)=> (x>=-593&&x<=-516&&z>=823&&z<=833);
  let min=Infinity,bad='',tris=0,roof=0;
  ctx.LMK={put(mat,geo,fid){
    assert.ok(mat);assert.ok(fid===1||fid===2);
    audit.record(geo,{fid,matKey:mat});
    const p=geo.attributes.position;
    tris+=(geo.index?.count??p.count)/3;
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      assert.ok(Number.isFinite(x+y+z));
      if (fid===1) roof=Math.max(roof,y);
      const d=gap(x,z);
      if(d<min) {min=d;bad=[mat,x,z,y].join(',');}
      assert.ok(!keepOpen(x,z),'gate crossed by '+[x,y,z]);
      for(const [id,r] of hosts) if(!(id===lippo && fid===1) && pointInRing(x,z,r) && distToRingBoundary(x,z,r)>.03)
        assert.fail('in '+id+': '+[x,y,z,mat]);
    }
    pushed.push(mat);geo.dispose();
  }};
  const palette=Object.fromEntries('grass trim dark shadow white glass paver soil stone red tactile'.split(' ').map(k=>[k,k]));
  buildLippoThamrin(ctx,{fid:1,ring},palette);
  buildCidengFrontage(ctx,palette);
  assert.ok(min>.2,'road clearance '+min+' at '+bad);
  assert.ok(pushed.filter(m=>m==='red').length===3 && pushed.includes('white'));
  assert.ok(Math.abs(ctx.FT[1].top-roof)<.03);
  const trees=ctx.state.EXTRA_TREES;
  assert.ok(trees.length>43 && rows.length>=300);
  for(const [x,z] of trees.concat(rows.map(([x,y,z])=>[x,z]))) {
    assert.ok(gap(x,z)>.6,'plant on road '+[x,z]);
    assert.ok(!keepOpen(x,z),'plant in driveway '+[x,z]);
    for(const [id,r] of hosts)assert.ok(!pointInRing(x,z,r),'plant in '+id+': '+[x,z]);
    assert.ok(!ctx.CUSTOM_NO_TREE_RECTS.some(([xmin,xmax,zmin,zmax])=>x>=xmin&&x<=xmax&&z>=zmin&&z<=zmax),'plant in keepout '+[x,z]);
    const poly=pts2(bank.p);
    const d=Math.min(...poly.slice(1).map(([x1,z1],i)=>{
      const [x0,z0]=poly[i],dx=x1-x0,dz=z1-z0;
      const t=Math.min(1,Math.max(0,((x-x0)*dx+(z-z0)*dz)/(dx*dx+dz*dz)));
      return Math.hypot(x-x0-t*dx,z-z0-t*dz);
    }));
    assert.ok(d>bank.w/2+1.2,'plant in canal '+[x,z,d]);
  }
  assert.ok(!plan.plan().some(b=>b.sign<0&&b.z-b.halfZ<833&&b.z+b.halfZ>823));
  const issues=runGeoAudit(audit);
  t.diagnostic(JSON.stringify({tris,min,trees:trees.length,shrubs:rows.length,issues:issues.byCode}));
  assert.deepEqual(issues.byCode,{},issues.defects[0]?.message);
  assert.ok(tris<14500);
});

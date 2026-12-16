import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {filletGroundRoad} from '../src/world/roads.js';
import {pointInRing,distToRingBoundary} from '../src/world/arch/tectonic-kernel.js';
import {createGeoAuditSession, runGeoAudit} from '../src/world/arch/geo-audit.js';
import {computeTreeInstanceScale, effectiveCrownRadius, WALL_CLEARANCE_M} from '../src/world/vegetation/tree-clearance.js';
import {sideParcelPlan, THERESIA_SIDEPARCELS_CURATION} from '../src/world/landmarks/theresia-sideparcels.js';
import {theresiaEdge,theresiaBendWalk} from '../src/world/streetscape/theresia-edge.js';
import {addTheresiaStreets} from '../src/world/landmarks/theresia-streets.js';

test('Gondangdia: restrict the special furniture offset to this block',()=>{
  assert.equal(theresiaEdge('w18070225',-260,777),'salim');
  assert.equal(theresiaEdge('w18070225',-263,850),null);
  assert.equal(theresiaEdge('w745178523',44,805),null);
  assert.equal(theresiaEdge('w540373989',-146,767),'lombok');
  assert.equal(theresiaEdge('w31602554',-347,753),null);
  assert.equal(theresiaEdge('wNOT_HERE',-250,533),null);
  const corner={id:'w18563769',c:'tertiary_link'};
  assert.equal(theresiaBendWalk(corner),true);
  for(const change of [{y:1},{underpass:true},{id:'wOTHER'},{c:'service'}]) {
    assert.equal(theresiaBendWalk({...corner,...change}),false);
  }
  assert.doesNotThrow(()=>addTheresiaStreets({}));
});

for (const atlas of ['world','world-canonical']) test(atlas+': Theresia streets both sides, no asphalt or walkway obstruction',async t=>{
  const raw=JSON.parse(gunzipSync(readFileSync('public/compiled/'+atlas+'.json.gz')));
  const q=raw[0].q;
  const pts2=p=>Array.from({length:p.length/2},(_,i)=>[p[i*2]*q,p[i*2+1]*q]);
  const near=p=>p.some(([x,z])=>x>=-420 && x<=160 && z>=430 && z<=940);
  const REC={b:raw.filter(b=>b.k==='b'&&near(pts2(b.r[0])))};
  const walls=REC.b.map(b=>pts2(b.r[0]));
  const roads=raw.filter(r=>r.k==='r'&&near(pts2(r.p)));
  for (const mobileLite of [false,true]) {
    const ctx={Qd:q,pts2,REC,state:{},CFG:{mobileLite},archSolidPBR:m=>m,archGlassPBR:m=>m,patch:m=>m,spbuYel:'guide'};
    initMath(ctx);
    await initLandmarkToolkit(ctx);
    ctx.ROADS=roads.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),mobileLite))}));
    const before=JSON.stringify(ctx.ROADS);
    const intel=ctx.roadIntel=createRoadCorridorIndex(ctx.ROADS);
    ctx.theresiaSideEntrances=Object.keys(THERESIA_SIDEPARCELS_CURATION).map(id=>{
      const b=ctx.REC.b.find(b=>b.id===id);
      const {entry:[x,z],clear:radius}=sideParcelPlan(ctx,id,ctx.orient(b.r.map(pts2))[0]);
      return {id,x,z,radius};
    });
    const opts={driveOnly:false};
    const audit=createGeoAuditSession({enabled:true}), seen=new Set();
    let n=0, minClear=100, yellow=0;
    ctx.LMK={put(mat,g,id) {
      assert.ok(mat);
      assert.equal(id,-1);
      audit.record(g,{id:mat.uuid||'guide',role:'street'});
      const p=g.attributes.position;
      assert.ok(p.count && p.array.every(Number.isFinite));
      n+=p.count;
      if(mat==='guide') yellow+=p.count;
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        const hit=intel.queryGroundRoad(x,z,opts);
        assert.ok(y>=-.151 && y<.285);
        minClear=Math.min(minClear,hit.edgeClearance);
        if (mat==='guide') assert.ok(!['w540373989','w31602554'].includes(hit.roadId));
        seen.add(hit.roadId+':'+Math.sign(hit.nz*hit.tx-hit.nx*hit.tz));
        if(i%3===0) {
          const u=(x+p.getX(i+1)+p.getX(i+2))/3,v=(z+p.getZ(i+1)+p.getZ(i+2))/3;
          assert.ok(intel.minGroundEdgeClearance(u,v,opts)>.09);
          assert.ok(!walls.some(r=>pointInRing(u,v,r)));
        }
      }
      g.dispose();
    }};
    addTheresiaStreets(ctx);
    const trees=ctx.state.EXTRA_TREES;
    t.diagnostic(JSON.stringify({mobileLite,n,yellow,minClear,trees:trees.length}));
    assert.deepEqual(runGeoAudit(audit).defects,[]);
    for (const id of ['w18070225','w745178523','w18563769','w540373989','w31602554']) {
      for(const side of [-1,1]) assert.ok(seen.has(id+':'+side),id+' side '+side);
    }
    assert.ok(n>9000 && n<42000 && yellow>500 && minClear>.09);
    assert.ok(trees.length>=20 && trees.length<160);
    for (const [i,[x,z,sp,shr]] of trees.entries()) {
      assert.ok(intel.minGroundEdgeClearance(x,z,opts)>1.74);
      assert.ok(ctx.theresiaSideEntrances.every(e=>Math.hypot(e.x-x,e.z-z)>=e.radius+.65));
      const radius=effectiveCrownRadius(sp,computeTreeInstanceScale(0,ctx.hj(x,z),shr));
      assert.ok(walls.every(w=>!pointInRing(x,z,w) && distToRingBoundary(x,z,w)>=radius+WALL_CLEARANCE_M-1e-6));
      assert.ok(trees.slice(i+1).every(([u,v])=>Math.hypot(x-u,z-v)>6.79));
    }
    const count=trees.length;
    ctx.LMK.put=(_m,g)=>g.dispose();
    addTheresiaStreets(ctx);
    assert.equal(trees.length,count,'repeat does not replant trunks');
    assert.equal(JSON.stringify(ctx.ROADS),before);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pejomponganBpk, PEJOMPONGAN_BPK_CURATION } from '../src/world/landmarks/pejompongan-bpk.js';
import { DPR_SENAYAN_PALMERAH_CURATION } from '../src/world/landmarks/dpr-senayan-palmerah-blocks.js';
import { distToRingBoundary, pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { createGeoAuditSession, auditGeometryTopology } from '../src/world/arch/geo-audit.js';
import { effectiveCrownRadius, computeTreeInstanceScale, resolveTreeSpeciesIndex } from '../src/world/vegetation/tree-clearance.js';

const hosts={
 w500845414:'tower',w500845415:'umar',w500845413:'arsip',w493554975:'menara',
 w121243537:'mosque',w493554979:'garage',w121687725:'bank',
};
const ids=Object.keys(hosts);
const meta={...DPR_SENAYAN_PALMERAH_CURATION,...PEJOMPONGAN_BPK_CURATION};
const names='white cream silver stone blue dark teal iron slate tile gold'.split(' ');
const m=Object.fromEntries(names.map(k=>[k,new THREE.MeshBasicMaterial({name:k,side:THREE.DoubleSide})]));

for(const suffix of ['', '-canonical'])test('Pejompongan BPK: seven mapped envelopes and planted frontage '+(suffix||'default'),async t=>{
  const rows=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=rows[0].q, pts2=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const b=rows.filter(r=>r.k==='b');
  const ctx={Qd:q,REC:{b,p:[]},pts2,WORLD_ANCHORS:{},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx); await initLandmarkToolkit(ctx);
  const nearby=([x,z])=>x>-2900&&x<-2540&&z>2230&&z<2650;
  const rds=rows.filter(r=>r.k==='r'&&!r.y&&!r.underpass&&pts2(r.p).some(nearby));
  const forms=ids.map((fid)=>({fid,ring:ctx.orient(b.find(r=>r.id===fid).r.map(pts2))[0]}));
  const outlines=b.filter(r=>pts2(r.r[0]).some(nearby)).map(r=>pts2(r.r[0]));
  for(const lite of [false,true]){
    ctx.state={EXTRA_TREES:[]};ctx.CUSTOM_STERILE_RECTS=[];
    const intel=ctx.roadIntel=createRoadCorridorIndex(rds.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),lite))})));
    const checks=createGeoAuditSession({enabled:true}),models={};
    let tris=0;
    ctx.LMK={put(mat,g,id){
      assert.ok(hosts[id]); assert.ok(g.attributes.position.array.every(Number.isFinite));
      tris+=(g.index||g.attributes.position).count/3;
      checks.record(g,{role:'landmark',id});
      (models[id]??=[]).push(new THREE.Mesh(g,mat));
    }};
    const site=pejomponganBpk(ctx,m);
    for(const host of forms)site[hosts[host.fid]](host);
    const axis=ctx.LK.frame(-2762,2430.5,Math.atan2(75.5,59.5));
    const top=(id,u,v)=>{const [x,z]=axis.P(u,v);return new THREE.Raycaster(new THREE.Vector3(x,100,z),new THREE.Vector3(0,-1,0)).intersectObjects(models[id],false)[0]?.point.y||0;};
    assert.deepEqual(ids.map(id=>meta[id].lv),[19,11,8,7,2,3,4]);
    assert.ok(ids.every(id=>meta[id].own));
    // Compare all roof vertices against the host, sampling the edges of every
    // ground contact against the filleted road network, not just box centres.
    let minStreet=Infinity;
    for(const {fid,ring} of forms){
      let maxY=0;
      for(const {geometry:g} of models[fid]){
        const pos=g.attributes.position, idx=g.index;
        for(let i=0;i<pos.count;i++){
          const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
          if(y>9)assert.ok(pointInRing(x,z,ring),fid+' overhangs its host');
          maxY=Math.max(maxY,y);
        }
        for(let i=0;i<(idx||pos).count;i++){
          const j=i%3===2?i-2:i+1;
          const a=idx?idx.getX(i):i, b=idx?idx.getX(j):j;
          if(pos.getY(a)>.5||pos.getY(b)>.5)continue;
          const x=pos.getX(a),z=pos.getZ(a),dx=pos.getX(b)-x,dz=pos.getZ(b)-z;
          const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)*2));
          for(let k=0;k<steps;k++){
            const margin=intel.minGroundEdgeClearance(x+dx*k/steps,z+dz*k/steps,{maxDist:20});
            minStreet=Math.min(minStreet,margin);
            assert.ok(margin>.25,fid+' touches a carriageway');
          }
        }
      }
      assert.ok(Math.abs(maxY-meta[fid].h)<.01,fid+' HUD roof height mismatch');
    }
    const [tower,umar,arsip]=ids;
    assert.ok(top(tower,115,-14)>79);
    assert.ok(top(umar,12,-20)<34 && top(umar,87,-20)<34 && top(umar,33,-9)>43);
    assert.ok(top(arsip,-65,-20)>29 && top(arsip,-16,-20)<23);
    assert.ok(!models[arsip].some(o=>o.material===m.tile));
    assert.equal(models.w121243537.filter(o=>o.material===m.tile).length,2);
    const front=(u,y)=>{
      const [x,z]=axis.P(u,10), [nx,nz]=axis.v;
      return new THREE.Raycaster(new THREE.Vector3(x,y,z),new THREE.Vector3(-nx,0,-nz)).intersectObjects(models[tower],false)[0];
    };
    // A single ray inside a bay next to the central white pier ought to hit blue
    // glass, not an opaque filler or a bright slab. Verify upper/lower transitions.
    const screen=front(107,62), pane=front(106,62);
    assert.equal(screen.object.material,m.white);
    assert.equal(pane.object.material,m.blue);
    assert.ok(pane.distance-screen.distance>.45);
    assert.equal(front(106,26.7).object.material,m.blue);
    assert.equal(front(106,24.1).object.material,m.white);
    assert.ok(models[tower].some(o=>o.material===m.iron));
    assert.ok(!models[tower].some(o=>o.material===m.gold));
    assert.equal(ctx.CUSTOM_STERILE_RECTS.length,5);
    const trees=ctx.state.EXTRA_TREES;
    assert.ok(trees.length>=8);
    for(const [i,[x,z,sp,sc]] of trees.entries()){
      const radius=effectiveCrownRadius(resolveTreeSpeciesIndex(sp),computeTreeInstanceScale(0,1,sc,false));
      assert.ok(intel.minGroundEdgeClearance(x,z,{maxDist:20})>radius);
      assert.ok(outlines.every(r=>!pointInRing(x,z,r)&&distToRingBoundary(x,z,r)>radius+.4));
      for(const [a,b] of trees.slice(0,i))assert.ok(Math.hypot(x-a,z-b)>=8.5);
    }
    assert.deepEqual(auditGeometryTopology(checks.parts).slice(0,4),[]);
    assert.ok(tris<17000);
    t.diagnostic(JSON.stringify({lite,tris,minStreet,trees:trees.length}));
    for(const mesh of Object.values(models).flat())mesh.geometry.dispose();
  }
});

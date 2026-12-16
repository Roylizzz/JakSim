import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { MANGGALA_GP_CURATION, buildGpPlaza, buildManggalaGarage } from '../src/world/landmarks/manggala-gp.js';
import { computeWallAlignedOBB, pointInRing, distToRingBoundary } from '../src/world/arch/tectonic-kernel.js';
import { createGeoAuditSession, auditGeometryTopology } from '../src/world/arch/geo-audit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';

const ids=['w367730782','w493550878'];
const palette=Object.fromEntries('stone slab paver glass metal smoke dark white blue silver slate green leaf water terrace paper cream'.split(' ').map(k=>[k,k]));
for(const file of ['world','world-canonical'])test('Slipi west: open Manggala deck, GP Plaza pool, street clearance · '+file,async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+file+'.json.gz',import.meta.url))));
  const q=data[0].q, pts2=p=>Array.from({length:p.length/2},(_,i)=>[p[i*2]*q,p[i*2+1]*q]);
  const inZone=([x,z])=>(x>-3200&&x<-3030&&z>2040&&z<2190)||(x>-3050&&x<-2900&&z>2370&&z<2520);
  const b=data.filter(r=>r.k==='b'&&pts2(r.r[0]).some(inZone));
  const streets=data.filter(r=>r.k==='r'&&!r.y&&!r.underpass&&pts2(r.p).some(inZone));
  const ctx={REC:{b,p:[]},Qd:q,pts2,patch:m=>m};
  initMath(ctx);await initLandmarkToolkit(ctx);
  const target=ids.map((id,fid)=>({fid,ring:ctx.orient(b.find(r=>r.id===id).r.map(pts2))[0]}));
  const others=b.filter(r=>!ids.includes(r.id)).map(r=>[r.id,pts2(r.r[0])]);
  const mat=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  for(const lite of [false,true]){
    ctx.CFG={mobileLite:lite};ctx.state={};ctx.CUSTOM_STERILE_RECTS=[];ctx.WORLD_ANCHORS={};
    ctx.ROADS=streets.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),lite))}));
    const intel=ctx.roadIntel=createRoadCorridorIndex(ctx.ROADS);
    const checks=createGeoAuditSession({enabled:true}),parts=[],counts=[0,0],hits=new Set();
    const clearance={},shrubs=[];
    ctx.streetStreamer={enqueueShrubs:(_,r)=>shrubs.push(...r)};
    ctx.LMK={put(m,g,fid,{role}){
      assert.ok(m&&ids[fid]&&g.attributes.position.array.every(Number.isFinite));
      checks.record(g,{role:'landmark',id:ids[fid]});
      const p=g.attributes.position;
      counts[fid]+=(g.index||p).count/3;
      const mesh=new THREE.Mesh(g,mat);
      mesh.name=role;g.computeBoundingBox();mesh.bounds=g.boundingBox;
      parts.push(mesh);
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        if(y<4.1){
          const d=intel.minGroundEdgeClearance(x,z,{maxDist:18,driveOnly:true});
          const key=fid+'-'+role;
          if(!clearance[key]||clearance[key][0]>d)clearance[key]=[d,x,z].map(n=>+n.toFixed(2));
        }
        for(const [id,r] of others)if(pointInRing(x,z,r))hits.add(id);
      }
    }};
    buildManggalaGarage(ctx,target[0],palette);
    buildGpPlaza(ctx,target[1],palette);
    const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
    const at=(x,z,y=120,meshes=parts)=>{
      ray.ray.origin.set(x,y,z);
      return ray.intersectObjects(meshes,false)[0];
    };
    const role=k=>parts.filter(p=>p.name===k);
    const decks=role('deck'), ramps=role('ramp'), top=decks.at(-1).bounds.max.y;
    const {boxCx,boxCz,a}=computeWallAlignedOBB(target[0].ring);
    const frame=ctx.LK.frame(boxCx,boxCz,a);
    const treeD=ctx.state.EXTRA_TREES.filter(t=>t[6]<1).map(([x,z])=>[intel.minGroundEdgeClearance(x,z,{maxDist:20}),...target.map(o=>pointInRing(x,z,o.ring)?-1:distToRingBoundary(x,z,o.ring))].map(n=>+n.toFixed(2)));
    const margin=Math.min(...Object.values(clearance).map(v=>v[0]));
    t.diagnostic(JSON.stringify({lite,counts,margin,trees:treeD.length,shrubs:shrubs.length}));
    assert.ok(margin>.05,JSON.stringify(clearance));
    assert.ok(treeD.length>30&&shrubs.length>70);
    assert.ok(treeD.every(([d,a,b])=>d>2.6&&a>3&&b>3),JSON.stringify(treeD));
    assert.ok(shrubs.every(([x,,z])=>!intel.isOnGroundCarriageway(x,z,1.2,{driveOnly:false})));
    assert.ok(counts[0]+counts[1]<(lite?11500:13500));
    // Probe the full service lane, not only the sidewalk vertices:
    // a projecting canopy is fine, an opening filled by a wall is not.
    const streetside=parts.filter(o=>o.bounds.min.y<4.1&&o.bounds.max.y>.17);
    const approaches=new Set(['w1211611881','w1103286367','w1194222374','w1103286366','w1211606777']);
    for(const {r,pl} of ctx.ROADS)if(approaches.has(r.id)){
      for(let i=1;i<pl.p.length;i++){
        const [x,z]=pl.p[i-1], [u,v]=pl.p[i], length=Math.hypot(u-x,v-z);
        if(!length)continue;
        for(let d=0;d<=length;d+=.52)for(const side of [-1,0,1]){
          const shift=side*(r.w/2-.04);
          const sx=x+((u-x)*d-(v-z)*shift)/length, sz=z+((v-z)*d+(u-x)*shift)/length;
          const hit=at(sx,sz,4.1,streetside);
          assert.ok(!hit,r.id+' intersects '+hit?.object.name+' at '+[sx,sz]);
        }
      }
    }
    for(const o of role('column')){
      const c=o.bounds.getCenter(new THREE.Vector3());
      assert.ok(at(c.x,c.z,.36,role('walk')),'floating arrival support');
    }
    for(const o of [...role('stilt'),...role('planter')]){
      const c=o.bounds.getCenter(new THREE.Vector3());
      assert.ok(at(c.x,c.z,15.8,role('terrace')),'off-podium '+o.name+' '+[c.x,c.z]);
    }
    assert.equal(decks.length,6);assert.equal(ramps.length,10);
    assert.equal(at(boxCx,boxCz).object.name,'deck','open centre of roof');
    assert.equal(ctx.WORLD_ANCHORS.parkedVehicles.length,15);
    for(const v of ctx.WORLD_ANCHORS.parkedVehicles){
      assert.ok(Math.abs(v.y-top)<.005);
      assert.ok(Math.abs(at(v.x,v.z).point.y-v.y)<.03,'unsupported roof vehicle');
    }
    for(const r of ramps){
      const c=r.bounds.getCenter(new THREE.Vector3());
      const side=Math.sign((c.z-boxCz)*Math.cos(a)-(c.x-boxCx)*Math.sin(a));
      for(let i=-6;i<=6;i++){
        const x=i*2.24,h=c.y+.105+3.04*side*x/28;
        const p=at(c.x+Math.cos(a)*x,c.z+Math.sin(a)*x,h+2.3);
        assert.ok(p&&p.object===r&&Math.abs(h-p.point.y)<.005,'ramp headroom and support');
      }
    }
    const [ex,ez]=pts2(streets.find(r=>r.id==='w974020175').p).at(-1);
    assert.ok(at(ex,ez,2.45).point.y<.3);
    assert.ok(at(...frame.P(-21,17),2.45).point.y<.3);
    const pool=role('pool')[0].bounds.getCenter(new THREE.Vector3());
    assert.equal(at(pool.x,pool.z).object.name,'pool');
    assert.ok(pool.x< -3130 && pool.z<2100);
    assert.equal(MANGGALA_GP_CURATION.w493550878.own,true);
    assert.equal(Math.max(...parts.map(o=>o.bounds.max.y)),MANGGALA_GP_CURATION.w493550878.h);
    assert.ok(role('tower')[0].bounds.min.y>role('pool')[0].bounds.max.y);
    assert.ok(role('column').length>=4);
    assert.deepEqual([...hits],[]);
    assert.deepEqual(auditGeometryTopology(checks.parts),[]);
    for(const mesh of parts)mesh.geometry.dispose();
  }
  mat.dispose();
});

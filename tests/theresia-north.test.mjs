import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createGeoAuditSession, runGeoAudit } from '../src/world/arch/geo-audit.js';
import { buildSarinahDeck, buildSarinahCanopy } from '../src/world/landmarks/theresia-north.js';
import { THAMRIN_CFD_SHOWCASE_CURATION as owners } from '../src/world/landmarks/thamrin-cfd-showcase.js';

const garage='w1514023977', canopy='w1514023984';
const mats=Object.fromEntries('steel trim paving red yellow dark soil glass'.split(' ').map(k=>[k,k]));
for(const atlas of ['data/jakpus','compiled/world'])test(atlas+': split decks, drive-under canopy and Jl Sunda service access',async t=>{
  const raw=JSON.parse(gunzipSync(readFileSync('public/'+atlas+'.json.gz'))), q=raw[0].q;
  const path=arr=>Array.from({length:arr.length/2},(_,i)=>[arr[2*i]*q,arr[2*i+1]*q]);
  const byId=id=>raw.find(r=>r.id===id);
  const shrubs=[], parts=[], audit=createGeoAuditSession();
  const ctx={REC:{b:[]},state:{},WORLD_ANCHORS:{},patch:m=>m,streetStreamer:{enqueueShrubs:(_,rows)=>shrubs.push(...rows)}};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  let tris=0;
  ctx.LMK={put(mat,g,fid,{role}){
    assert.ok(mat&&role); assert.ok([garage,canopy].includes(fid));
    audit.record(g,{fid:Number(fid.slice(1)),matKey:mat,role});
    tris+=(g.index?.count??g.attributes.position.count)/3;
    const mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
    g.computeBoundingBox();
    parts.push({mesh,role,box:g.boundingBox,fid});
  }};
  for(const [fid,build] of [[garage,buildSarinahDeck],[canopy,buildSarinahCanopy]]){
    assert.equal(owners[fid]?.own,true);
    build(ctx,{fid,ring:path(byId(fid).r[0])},mats);
  }
  const roles=role=>parts.filter(p=>p.role===role), decks=roles('deck'), ramps=roles('ramp');
  assert.equal(ramps.length,18); assert.equal(decks.length,9);
  assert.ok(decks.at(-1).box.max.x<decks.at(-3).box.max.x-3);
  assert.ok(decks.at(-3).box.max.x<decks.at(-5).box.max.x-3);
  assert.ok(roles('bay').length===32);
  assert.ok(roles('planter').length>=8 && shrubs.length>60);
  assert.equal(ctx.state.EXTRA_TREES.length,2);
  const height=(meshes,x,z)=>{
    const ray=new THREE.Raycaster(new THREE.Vector3(x,25,z),new THREE.Vector3(0,-1,0));
    return ray.intersectObjects(meshes.map(p=>p.mesh),false).map(h=>h.point.y);
  };
  const center=p=>p.box.getCenter(new THREE.Vector3());
  for(const p of ramps){
    const {x,z}=center(p);
    const dz=p.box.max.z-z-.03;
    const n=height([p],x,z-dz)[0],s=height([p],x,z+dz)[0];
    assert.ok(Math.abs(n-s)<.16*dz*2 && Math.abs(n-s)>1.5);
    for(const [v,h] of [[z-dz-.19,n],[z+dz+.19,s]]){
      assert.ok(height([...decks,...roles('landing')],x,v).some(y=>Math.abs(y-h)<.02),'unconnected ramp: '+[x,v,h]);
    }
    assert.ok(!height(decks,x,z).some(y=>Math.abs(y-(n+s)/2)<1.5),'blocked slot');
  }
  for(const car of ctx.WORLD_ANCHORS.parkedVehicles){
    assert.ok(height(roles('stall-bed'),car.x,car.z).some(y=>Math.abs(y-car.y)<.001));
    const clearance=height([...decks,...ramps],car.x,car.z).filter(y=>y>car.y).map(y=>y-car.y);
    assert.ok(Math.min(...clearance)>2.65);
    // Generous shared-vehicle envelope: the MPV nose must not meet the
    // split-level divider, even when a compact car happens to render.
    for(const l of [-2.58,0,2.58])for(const w of [-1.19,0,1.19]){
      const x=car.x+l*Math.cos(car.yaw)+w*Math.sin(car.yaw);
      const z=car.z-l*Math.sin(car.yaw)+w*Math.cos(car.yaw);
      const hit=height(parts.filter(p=>['column','divider','guard'].includes(p.role)),x,z);
      assert.ok(!hit.some(y=>y>car.y+.01&&y<car.y+2),'parking envelope crosses frame');
    }
  }
  assert.equal(ctx.WORLD_ANCHORS.parkedVehicles.filter(p=>p.y>13).length,8);
  const underside=Math.min(...parts.filter(p=>p.fid===canopy).map(p=>p.box.min.y));
  assert.ok(underside>3.3);
  for(const id of ['w458631484','w1466932286','w1466932287','w1466932828','w1493169242','w1493169243','w1493169244','w1493169245']){
    const [a,b]=path(byId(id).p), dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
    for(let i=0;i<=l;i+=.28)for(const lane of [-1.5,-.75,0,.75,1.5]){
      const x=a[0]+(dx*i-dz*lane)/l,z=a[1]+(dz*i+dx*lane)/l;
      const under=parts.filter(p=>p.box.min.y<2.7&&p.box.max.y>.18&&p.box.min.x<=x&&p.box.max.x>=x&&p.box.min.z<=z&&p.box.max.z>=z);
      const hits=height(under,x,z).filter(y=>y>.18&&y<2.7);
      assert.equal(hits.length,0,id+' obstruction '+[x,z,hits]);
    }
  }
  const defects=runGeoAudit(audit);
  assert.deepEqual(defects.byCode,{},JSON.stringify(defects.defects[0]));
  t.diagnostic(tris+' triangles, '+shrubs.length+' shrubs, '+ctx.WORLD_ANCHORS.parkedVehicles.length+' parked anchors');
  assert.ok(tris<6600);
  for(const p of parts){p.mesh.material.dispose();p.mesh.geometry.dispose();}
});

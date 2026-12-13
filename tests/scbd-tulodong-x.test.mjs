import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { SCBD_ENV_CURATION as district } from '../src/world/landmarks/scbd-district-env.js';
import { SCBD_OUTER_DISTRICT_CURATION as outer } from '../src/world/landmarks/scbd-outer-district-plan.js';
import { tulodongX } from '../src/world/landmarks/scbd-tulodong-x.js';

const ids=['w498717432','w498717437','w498717438','w498717439','w498717440'];
for(const suffix of ['', '-canonical']) test('Tulodong Bawah X: detached fronts and passable lane '+suffix,async t=>{
  const rows=[],ctx={REC:{b:[]},state:{},WORLD_ANCHORS:{},patch:m=>m,
    streetStreamer:{enqueueShrubs:(k,r)=>rows.push(...r)}};
  initMath(ctx); await initLandmarkToolkit(ctx);
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q, pts=r=>Array.from({length:r.length/2},(_,i)=>[r[2*i]*q,r[2*i+1]*q]);
  const near=ps=>ps.some(([x,z])=>x>-1800&&x<-1610&&z>4800&&z<4950);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&near(pts(r.p))).map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts(r.p),false))}));
  const corridor=createRoadCorridorIndex(roads);
  const buildings=new Map(data.filter(r=>r.k==='b'&&near(pts(r.r[0]))).map(r=>[r.id,pts(r.r[0])]));
  const materials=new Proxy({}, {get:(_,k)=>k});
  const meshes=[],mat=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  let triangles=0,clear=Infinity;
  for (const [fid,id] of ids.entries()){
    const host=district[id]??outer[id],ring=buildings.get(id);
    assert.ok(host.own && ring.length>=4);
    assert.notEqual(Boolean(district[id]),Boolean(outer[id]));
    if(fid)assert.equal(host.n,'');
    else assert.match(data.find(r=>r.id===id).n,/Sedjuk/);
    let high=0,low=Infinity,glyphs=0;
    const others=[...buildings].filter(([k])=>k!==id);
    ctx.LMK.put=(m,g,key)=>{
      assert.equal(key,fid);
      const p=g.attributes.position;
      assert.ok(m && p.array.every(Number.isFinite));
      triangles+=(g.index?.count??p.count)/3;
      if(g.parameters?.options?.depth && m==='metal')glyphs++;
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
        high=Math.max(high,y);low=Math.min(low,y);
        clear=Math.min(clear,corridor.minGroundEdgeClearance(x,z,{maxDist:6}));
        for(const [key,rg] of others) if(pointInRing(x,z,rg)) assert.fail(id+' in '+key+' '+[x,z]);
      }
      meshes.push(new THREE.Mesh(g,mat));
    };
    tulodongX(ctx,id,{ring:ctx.orient([ring])[0],fid},materials);
    assert.ok(Math.abs(high-host.h)<.02 && Math.abs(low+.15)<.01,id+' '+[high,low]);
    assert.equal(glyphs>0,!fid,'Only the photographed address on the named host');
  }
  const down=new THREE.Vector3(0,-1,0);
  function walk(x,z){
    const hit=new THREE.Raycaster(new THREE.Vector3(x,2.38,z),down,0,2.35).intersectObjects(meshes,false)[0];
    assert.ok(hit && hit.point.y>=.15&&hit.point.y<.31,'blocked or missing '+[x,z,hit?.point.y]);
  }
  for(let x=-1728.25;x< -1715.8;x+=.16)walk(x,4853.84);
  for(let z=4853.84;z>4850;z-=.17)walk(-1728.25,z);
  for(let z=4888.80;z>4879.88;z-=.17)walk(-1725.5,z);
  assert.ok(rows.length>=14&&rows.every(r=>r[10]==='shrubPucuk'));
  assert.ok(ctx.CUSTOM_STERILE_RECTS.length>=5);
  t.diagnostic(JSON.stringify({clear,triangles,shrubs:rows.length}));
  assert.ok(clear>.25,'road clearance '+clear);
  assert.ok(triangles<6400);
  for(const mesh of meshes)mesh.geometry.dispose();
  mat.dispose();
});

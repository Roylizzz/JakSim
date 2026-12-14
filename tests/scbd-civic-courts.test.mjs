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
import { SCBD_OUTER_DISTRICT_CURATION as hosts, SCBD_GROUND_PADS } from '../src/world/landmarks/scbd-outer-district-plan.js';
import { buildCivicCourts } from '../src/world/landmarks/scbd-civic-courts.js';

const sites = [['w157344786','campus'], ['w157344787','office'], ['w157344791','clinic']];
for(const suffix of ['', '-canonical']) test('SCBD civic: separate roofs, clear corners, continuous paths '+suffix,async t=>{
  const rows=[],ctx={REC:{b:[]},state:{},WORLD_ANCHORS:{},patch:m=>m,
    streetStreamer:{enqueueShrubs:(k,r)=>rows.push(...r)}};
  initMath(ctx); await initLandmarkToolkit(ctx);
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q, pts=r=>Array.from({length:r.length/2},(_,i)=>[r[2*i]*q,r[2*i+1]*q]);
  const near=ps=>ps.some(([x,z])=>x>-1680&&x<-1540&&z>4760&&z<4910);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&near(pts(r.p))).map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts(r.p),false))}));
  const corridor=createRoadCorridorIndex(roads);
  const buildings=new Map(data.filter(r=>r.k==='b'&&near(pts(r.r[0]))).map(r=>[r.id,pts(r.r[0])]));
  const mats=new Proxy({}, {get:(_,k)=>k});
  const meshes=[], mat=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  let triangles=0,clear=Infinity,raw=Infinity;
  const roofs=[],courtSites=[];
  const originals=[];
  for(const [id,role] of sites) {
    const fid=sites.findIndex(s=>s[0]===id), ring=ctx.orient([buildings.get(id)])[0];
    originals.push(structuredClone(ring));
    courtSites.push([role,{fid,ring}]);
    assert.ok(hosts[id].own);
    if(id==='w157344791') for(const p of ring) raw=Math.min(raw,corridor.minGroundEdgeClearance(...p,{maxDist:8}));
  }
  const stats=sites.map(()=>({glyphs:0,minY:Infinity,maxY:-Infinity,nearest:Infinity}));
  ctx.LMK.put=(material,g,key)=>{
      const [id]=sites[key];
      const stat=stats[key];
      const others=[...buildings].filter(([k])=>k!==id);
      const p=g.attributes.position;
      assert.ok(material && p.array.every(Number.isFinite));
      triangles+=(g.index?.count??p.count)/3;
      if(g.parameters?.options?.depth && material==='white')stat.glyphs++;
      if(material==='terra')roofs.push(new THREE.Box3().setFromBufferAttribute(p));
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
        stat.minY=Math.min(stat.minY,y);stat.maxY=Math.max(stat.maxY,y);
        stat.nearest=Math.min(stat.nearest,corridor.minGroundEdgeClearance(x,z,{maxDist:8}));
        for(const [key,rg] of others) if(pointInRing(x,z,rg)) assert.fail(id+' in '+key+' '+[x,y,z]+' '+material);
      }
      meshes.push(new THREE.Mesh(g,mat));
    };
  buildCivicCourts(ctx,courtSites,SCBD_GROUND_PADS,mats);
  for(const [i,{minY,maxY,nearest,glyphs}] of stats.entries()) {
    const [id]=sites[i];
    assert.deepEqual(courtSites[i][1].ring,originals[i]);
    t.diagnostic(JSON.stringify({id,minY,maxY,nearest,glyphs}));
    assert.ok(Math.abs(minY+.15)<.01 && Math.abs(maxY-hosts[id].h)<.12);
    assert.ok(glyphs>=4);
    clear=Math.min(clear,nearest);
  }
  assert.equal(hosts.w157344791.st,1);
  assert.equal(hosts.w157344786.st,3);
  assert.equal(roofs.length,2);
  assert.ok(roofs[1].min.x-roofs[0].max.x>.25);
  const down=new THREE.Vector3(0,-1,0);
  let probes=0;
  function walk(x,z){
    const hit=new THREE.Raycaster(new THREE.Vector3(x,2.38,z),down,0,2.35).intersectObjects(meshes,false)[0];
    assert.ok(hit && hit.point.y>=.185 && hit.point.y<.26,'blocked or missing '+[x,z,hit?.point.y]);
    probes++;
  }
  for(const offset of [-.64,0,.64]) {
    for(let z=4889.78;z>4881.56;z-=.19) {
      walk(-1642.5+offset,z);
      walk(-1627.8+offset,z);
    }
    for(let x=-1623.9;x< -1606;x+=.23) walk(x,4810.85+offset);
    for(let z=4810.85;z<4822;z+=.24) walk(-1606.1+offset,z);
    for(let x=-1606.1;x< -1582.5;x+=.23) walk(x,4822+offset);
    for(let z=4822;z>4798.74;z-=.21) walk(-1583.75+(z-4798)*.08+offset,z);
  }
  t.diagnostic(JSON.stringify({raw,clear,triangles,probes,shrubs:rows.length}));
  assert.ok(raw < -.5 && clear>.18);
  assert.ok(rows.length>40 && rows.every(r=>r[10]==='shrubPucuk'||r[10]==='shrub'));
  assert.equal(ctx.CUSTOM_STERILE_RECTS.length,6);
  assert.ok(triangles<13000);
  for(const mesh of meshes)mesh.geometry.dispose();
  mat.dispose();
});


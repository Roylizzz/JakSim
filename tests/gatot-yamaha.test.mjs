import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {filletGroundRoad} from '../src/world/roads.js';
import {buildYamahaCenter,yamahaFront} from '../src/world/landmarks/gatot-yamaha.js';

for (const variant of ['', '-canonical']) test('Gatot Kav. 4 faces the service loop with visible recessed glass '+(variant||'legacy'), async t=>{
  const records=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+variant+'.json.gz',import.meta.url))));
  const q=records[0].q;
  const decode=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const ring=decode(records.find(r=>r.id==='w122152185').r[0]);
  const ctx={state:{},patch:m=>m,REC:{b:[],p:[]},BID:new Map()};
  initMath(ctx); await initLandmarkToolkit(ctx);
  ctx.ROADS=records.filter(r=>r.k==='r'&&!r.y&&decode(r.p).some(([x,z])=>x>-1450&&x<-1230&&z>4130&&z<4400))
    .map(r=>({r,y0:.31,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  ctx.roadIntel=createRoadCorridorIndex(ctx.ROADS);
  const dist=(x,z)=>ctx.roadIntel.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:10});
  const {f,span}=yamahaFront(ctx.LK,ctx.orient([ring])[0]);
  assert.deepEqual(f.P(0,0),[-1349,4270]);
  assert.ok(f.v[0]<-.8 && f.v[1]>.53);
  const shrubs=[];
  ctx.streetStreamer={enqueueShrubs:(key,batch)=>shrubs.push(...batch)};
  const kit={};
  for (const name of ['stone','pier','band','roof','frame','metal','glass','showroom','asphalt','lawn','paving','letters']) {
    kit[name]=new THREE.MeshBasicMaterial({name});
  }
  const pieces=[];
  let triangles=0, min=Infinity;
  ctx.LMK={put(m,g,id){
    assert.equal(id,45); assert.ok(m);
    const p=g.attributes.position;
    triangles+=(g.index?.count??p.count)/3;
    for(let i=0;i<p.count;i++) {
      assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)));
      min=Math.min(min,dist(p.getX(i),p.getZ(i)));
    }
    pieces.push(new THREE.Mesh(g,m));
  }};
  buildYamahaCenter(ctx,{fid:45,ring},kit);
  const front=(u,y)=>{
    const origin=new THREE.Vector3(...f.P3(u,3,y));
    const dir=new THREE.Vector3(-f.v[0],0,-f.v[1]);
    return new THREE.Raycaster(origin,dir).intersectObjects(pieces,false)[0];
  };
  const stride=(span-1)/8;
  for(let i=0;i<8;i++){
    const u=(i-3.5)*stride+.3;
    assert.equal(front(u,1.45).object.material,kit.showroom);
    const face=front(u,4.5);
    assert.equal(face.object.material,kit.stone);
    for(const y of [5.9,9.07,12.21]) {
      const hit=front(u,y);
      assert.equal(hit.object.material,kit.glass);
      assert.ok(hit.distance-face.distance>.45);
    }
    assert.equal(front(u,13.9).object.material,kit.stone);
    assert.equal(front(u-stride/2-.3,9).object.material,kit.pier);
  }
  const letters=pieces.filter(o=>o.material===kit.letters && o.geometry.type==='ExtrudeGeometry');
  assert.equal(letters.length,10); // six raised letters, ring and three forks
  for (const {geometry:g} of letters) {
    const p=g.attributes.position;
    let lo=Infinity,hi=-Infinity;
    for(let i=0;i<p.count;i++){
      const u=(p.getX(i)-f.cx)*f.u[0]+(p.getZ(i)-f.cz)*f.u[1];
      const v=(p.getX(i)-f.cx)*f.v[0]+(p.getZ(i)-f.cz)*f.v[1];
      assert.ok(u>6&&u<span*.5&&p.getY(i)>16.4&&p.getY(i)<18.5);
      lo=Math.min(lo,v);hi=Math.max(hi,v);
    }
    assert.ok(lo<-.1 && hi>-.01,'letter must straddle its fascia');
  }
  assert.deepEqual(ctx.CUSTOM_STERILE_RECTS.map(r=>r.tag),['yamaha_walk','yamaha_parking','yamaha_garden']);
  assert.equal(shrubs.length,12);
  assert.equal(ctx.state.EXTRA_TREES.length,2);
  for (const [x,,z] of shrubs) assert.ok(dist(x,z)>1.2);
  for (const [x,z,sp] of ctx.state.EXTRA_TREES) { assert.equal(sp,'palem');assert.ok(dist(x,z)>2); }
  assert.ok(min>.12,min);
  assert.ok(triangles<2200,triangles);
  t.diagnostic(JSON.stringify({min,triangles}));
  for(const piece of pieces) piece.geometry.dispose();
  // A street remap cannot leave a detached garden, kerb or parking pad.
  ctx.ROADS=ctx.ROADS.filter(o=>o.r.id!=='w1526635914');
  ctx.CUSTOM_STERILE_RECTS=[];
  ctx.LMK.put=(m,g)=>g.dispose();
  buildYamahaCenter(ctx,{fid:45,ring},kit);
  assert.equal(ctx.CUSTOM_STERILE_RECTS.length,0);
  assert.equal(shrubs.length,12);
  assert.equal(ctx.state.EXTRA_TREES.length,2);
  for(const mat of Object.values(kit)) mat.dispose();
});

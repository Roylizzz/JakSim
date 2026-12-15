import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {distToPolyline,inPoly} from '../src/world/landmarks/club-olympus-plan.js';
import {SCBD_OUTER_DISTRICT_CURATION as plan} from '../src/world/landmarks/scbd-outer-district-plan.js';
import {buildBraudFronts} from '../src/world/landmarks/senopati-braud.js';

const ids=[['w498714777','kopitiam'],['w318794662','bakery'],['w318794661','bend']];
const load=p=>JSON.parse(gunzipSync(fs.readFileSync(new URL('../public/'+p+'.json.gz',import.meta.url))));
test('Senopati: matching tenants, not the historic pin on the neighbouring lot',()=>{
  const names=load('data/overture-enrichment').byId;
  assert.equal(names.w498714777.n,plan.w498714777.n);
  assert.equal(names.w318794662.n,plan.w318794662.n);
  assert.equal(plan.w498714777.st,3);
  assert.doesNotMatch(plan.w318794661.n,/Veloria|Greyhound/);
  const src=fs.readFileSync(new URL('../src/world/landmarks/scbd-outer-district.js',import.meta.url),'utf8');
  for(const [id,site] of ids){
    assert.equal(src.split("'"+id+"'").length,2,'one builder per footprint');
    assert.ok(src.includes("['"+id+"','"+site+"']"));
  }
});

for(const mode of ['','-canonical'])test('Senopati #34, #36 and junction: models and cross-lot clearance '+mode,async()=>{
  const data=load('compiled/world'+mode), q=data[0].q;
  const pts=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const roads=data.filter(b=>b.k==='r'&&b.p&&b.p.some((x,i)=>!(i%2)&&Math.abs(q*x+2255)<110&&Math.abs(q*b.p[i+1]-5202)<110))
    .map(b=>({p:pts(b.p),w:b.w/2}));
  assert.ok(roads.length>3);
  const nearby=data.filter(b=>b.k==='b'&&b.r&&b.r[0].some((x,i)=>!(i%2)&&Math.abs(q*x+2255)<80&&Math.abs(q*b.r[0][i+1]-5202)<80))
    .map(b=>({id:b.id,ring:pts(b.r[0])}));
  const parts=[],plants=[],mat=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  const ctx={REC:{b:[]},state:{},WORLD_ANCHORS:{},patch:m=>m,
    addDet(id,fn){fn({...nearby.find(r=>r.id===id),fid:ids.findIndex(row=>row[0]===id)});},
    streetStreamer:{enqueueShrubs:(key,batch)=>plants.push(...batch)}};
  initMath(ctx); await initLandmarkToolkit(ctx);
  const f=ctx.LK.frame(-2255.25,5202.5,Math.atan2(6,15));
  const local=(x,z)=>[f.u,f.v].map(([dx,dz])=>(x-f.cx)*dx+(z-f.cz)*dz);
  let tri=0,minRoad=Infinity;
  ctx.LMK={put(m,g,fid,meta){
    assert.equal(meta.owner,ids[fid][0]); assert.ok(m);
    const p=g.attributes.position;
    assert.ok(p.array.every(Number.isFinite)&&p.count>0);
    tri+=(g.index?.count??p.count)/3;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i);
      for(const other of nearby)if(other.id!==meta.owner)
        assert.ok(!inPoly(x,z,other.ring),meta.owner+' intrudes on '+other.id);
      for(const r of roads)minRoad=Math.min(minRoad,distToPolyline(x,z,r.p)-r.w);
      if(meta.role==='sign'){
        const [,v]=local(x,z);
        assert.ok(fid===0?v< -12.57:v< -11.72,'sign must face the road');
      }
    }
    parts.push({mesh:new THREE.Mesh(g,mat),fid,role:meta.role});
  }};
  const palette=Object.fromEntries('cream white glass stone iron metal teak navy tile paver slate soil'.split(' ').map(k=>[k,k]));
  buildBraudFronts(ctx,ids,palette);
  assert.ok(tri<5500,'triangle budget: '+tri);
  assert.ok(minRoad>1.8,'nearest emitted vertex to asphalt: '+minRoad);
  assert.equal(parts.filter(a=>a.fid===1&&a.role==='sign').length,6);
  assert.equal(parts.filter(a=>a.fid===2&&a.role==='sign').length,0);
  assert.deepEqual(ctx.WORLD_ANCHORS.parkedVehicles.map(v=>v.kind),['car','moto','moto','car']);
  assert.ok(plants.length>=40);
  for(const [x,,z] of plants)for(const b of nearby)assert.ok(!inPoly(x,z,b.ring),'plant in solid footprint');
  const bakery=parts.filter(a=>a.fid===1).map(a=>a.mesh);
  const ray=new THREE.Raycaster();
  function pick(u,v,y,dir) {
    ray.set(new THREE.Vector3(...f.P3(u,v,y)),new THREE.Vector3(...dir));
    return ray.intersectObjects(bakery)[0];
  }
  const door=pick(-5.37,-24,1.85,[f.v[0],0,f.v[1]]);
  assert.ok(door.distance>19.5&&door.distance<20,'main entrance must be recessed and unobstructed');
  const h=u=>pick(u,0,20,[0,-1,0]).point.y;
  assert.ok(h(0)>10.35&&h(7.6)<7.5&&Math.abs(h(7.6)-h(-7.6))<.025);
  for(const {mesh} of parts)mesh.geometry.dispose();
  mat.dispose();
});

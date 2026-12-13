import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {initStreetFurniture} from '../src/world/streetscape/street-furniture.js';
import {prepareSudirmanFrontage} from '../src/world/streetscape/sudirman-frontage.js';
import {putSudirmanPromenade} from '../src/world/streetscape/sudirman-promenade.js';
import {scbdPlantingMask} from '../src/world/vegetation/scbd-planting-mask.js';
import {initMath} from '../src/core/math.js';
import {initRoads} from '../src/world/roads.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';

for(const suffix of ['','-canonical']) test('Sudirman road/kerb ownership '+(suffix||'legacy'), async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q, pts2=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const local=data.filter(r=>r.k==='r'&&pts2(r.p).some(([x,z])=>x>-2520&&x<-1750&&z>4070&&z<4740));
  const DX=Object.fromEntries(data.filter(r=>['sigMeta','xw','xwMeta','stop'].includes(r.k)).map(r=>[r.k,r]));
  const ctx={Qd:q,pts2,REC:{b:[],l:[],w:[],a:[],r:local},DX,SX0:-2600,SX1:-1650,SZ0:4200,SZ1:4900,
    loaderSet(){},tick0(){},scene:new THREE.Scene(),CFG:{},state:{},PICK:[],patch:m=>m,groundMat:k=>k,WORLD_ANCHORS:{crosswalks:[]}};
  initMath(ctx);
  const win=globalThis.window;
  globalThis.window={};
  const end=Symbol('zebra-flush'), captured=[];
  ctx.addFeat=(k,r)=>r.id??'';
  ctx.Buckets=class{add(){} flush(k){if(k===10)throw end; return []}};
  ctx.GB=class{add(){} put(){} slopedWall(){} box(){} cyl(){} beam(){}};
  ctx.groundAttrs=g=>{g.setAttribute('aRoad',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3),3));return g};
  ctx.ribbon=(pl,w,y,road,rd2,id,yfn,wfn,normal,asym)=>{
    const r=local.find(r=>r.id===id);
    if(r)captured.push({r,pl,y0:y,yfn,asym,finish:rd2[1]});
    return new THREE.BufferGeometry();
  };
  try {await assert.rejects(initRoads(ctx),err=>err===end)} finally {globalThis.window=win}
  const byId=new Map(captured.map(rd=>[rd.r.id,rd]));
  const index=ctx.roadIntel=createRoadCorridorIndex(captured);
  async function kerbs(sudirmanFrontage){
    const probe={...ctx,ROADS:captured,roadIntel:index,SW:950,SD:700,
      DRIVE:new Set(['primary','secondary','secondary_link','service','busway']),ROADCLS:{primary:[.488,6],busway:[.592,5],service:[.302,2],secondary:[.444,5],secondary_link:[.422,5]},
      RAILPL:[],OCC:[],MODS:[],sanitizeGeometry(){},scene:new THREE.Scene(),WORLD_ANCHORS:{sidewalks:[]},
      DX:{...DX,get stop(){throw end}},sudirmanFrontage,groundMat:()=>new THREE.MeshBasicMaterial({side:THREE.DoubleSide})};
    await assert.rejects(initStreetFurniture(probe),e=>e===end);
    const ray=new THREE.Raycaster();
    return (x,z)=>{
      ray.set(new THREE.Vector3(x,2,z),new THREE.Vector3(0,-1,0));
      return ray.intersectObjects(probe.MODS,false).length>0;
    };
  }
  const plan=ctx.sudirmanFrontage;
  assert.equal(plan.owned.size,2);
  assert.equal(plan.cuts.size,11);
  assert.equal(prepareSudirmanFrontage(1,captured),undefined);
  assert.equal(prepareSudirmanFrontage(.5,captured.filter(rd=>rd.r.id!=='w998288836')),undefined);
  assert.equal(prepareSudirmanFrontage(.5,captured.map(rd=>rd.r.id===plan.bike.r.id?{...rd,r:{...rd.r,ly:1}}:rd)),undefined);
  const missing=prepareSudirmanFrontage(.5,captured.filter(rd=>rd.r.id!=='w454806860'));
  assert.equal(missing.cuts.has('w454806860'),false);
  assert.equal(missing.beds.length,0);
  const before=await kerbs(null),after=await kerbs(plan);
  const {walk,bike}=plan;
  assert.equal(byId.get(walk.r.id).finish,72);
  assert.equal(byId.get(bike.r.id).finish,64);
  for(const id of ['w1263520678','w1263520677','w1263520676']){
    const p=byId.get(id);
    assert.equal(p.finish,72);
    const [x,z]=p.pl.p[0];
    assert.ok(walk.pl.p.some(([u,v])=>u===x&&v===z));
    assert.ok(plan.reserved(x,z));
  }
  let previous=0, checked=0, remaining=0;
  for(const [id,cuts] of plan.cuts){
    const {r,pl}=byId.get(id);
    for(const [i,[a,b,both]] of cuts.entries()){
      const path=i?bike:walk;
      assert.equal(both,true);
      const origin=pts2(r.p).find(([x,z])=>path.pl.p.some(([u,v])=>u===x && v===z));
      if(id==='w1481292144')assert.equal(origin,undefined);
      else {
        assert.ok(origin);
        const [x,z]=pl.at((a+b)*.5);
        assert.ok(Math.hypot(x-origin[0],z-origin[1])<1.5);
      }
      const opts={driveOnly:false,maxDist:4,includeIds:new Set([path.r.id])};
      for(const sign of [-1,1]){
        for(let s=Math.max(0,a-1);s<=Math.min(pl.L,b+1);s+=.13) {
          const [x,z,tx,tz]=pl.at(s),v=sign*(r.w/2+.16),u=x+tz*v,w=z-tx*v;
          if(index.minGroundEdgeClearance(u,w,opts)>.01)continue;
          checked++;
          previous+=+before(u,w);
          remaining+=+after(u,w);
        }
      }
    }
  }
  t.diagnostic(JSON.stringify({previous,checked,remaining}));
  assert.ok(checked>490 && previous>130);
  assert.equal(remaining,0);
  // The outer kerb was also partly *inside* the parallel cycle track.
  let track=0,kept=0;
  const opts={driveOnly:false,maxDist:3,includeIds:new Set([bike.r.id])};
  for(const id of plan.owned) {
    const {r,pl}=byId.get(id);
    for(let s=1;s<pl.L;s+=.56) {
      const [x,z,tx,tz]=pl.at(s),v=r.w/2+.16,u=x+tz*v,w=z-tx*v;
      const d=index.minGroundEdgeClearance(u,w,opts);
      if(d<0) {track+=+before(u,w);assert.ok(!after(u,w),'kerb through bike lane '+[id,u,w]);}
      if(d>.75 && before(u,w))kept+=+after(u,w);
    }
  }
  t.diagnostic(JSON.stringify({track,kept}));
  assert.ok(track>20&&kept>70);
  await initLandmarkToolkit(ctx);
  const plants=[],meshes=[],mask=scbdPlantingMask(ctx);
  const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  let triangles=0,min=Infinity;
  ctx.LMK.put=(m,g,fid)=>{
    assert.equal(fid,71);
    assert.ok(m);
    meshes.push(new THREE.Mesh(g,material));
    const p=g.attributes.position;
    triangles+=(g.index?.count??p.count)/3;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
      assert.ok(Number.isFinite(x+y+z));
      const gap=index.minGroundEdgeClearance(x,z,{driveOnly:false,maxDist:10});
      min=Math.min(gap,min);
      assert.ok(gap>0,'overlap '+[x,y,z,gap]);
    }
  };
  ctx.streetStreamer={enqueueShrubs:(k,rows)=>plants.push(...rows)};
  putSudirmanPromenade(ctx,71,{stone:'stone',soil:'soil',wood:'wood',paving:'paving'});
  const trees=ctx.state.EXTRA_TREES;
  t.diagnostic(JSON.stringify({triangles,min,plants:plants.length,trees:trees.length}));
  assert.ok(plants.length>95&&plants.length<=190&&trees.length>=5&&triangles<2800);
  const ray=new THREE.Raycaster();
  for(const [x,y,z] of [...plants,...trees.map(r=>[r[0],r[6],r[1]])]){
    assert.ok(mask.owns(x,z));
    assert.ok(index.minGroundEdgeClearance(x,z,{driveOnly:false,maxDist:8})>1);
    ray.set(new THREE.Vector3(x,y+.21,z),new THREE.Vector3(0,-1,0));
    const top=ray.intersectObjects(meshes,false)[0]?.point.y;
    assert.ok(Math.abs(top-y)<.002,'plant off soil at '+[x,z,y,top]);
  }
});

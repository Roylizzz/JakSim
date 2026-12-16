import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {initMath} from '../src/core/math.js';
import {initRoads} from '../src/world/roads.js';

import {initTraffic} from '../src/sim/traffic.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {buildWismaTower,buildWismaPodium,buildMandiriCourt} from '../src/world/landmarks/wisma-mandiri.js';
import {prepareWismaMandiriAccess} from '../src/world/streetscape/wisma-mandiri-access.js';

// Capture the native road ribbons through the zebra flush; use the same
// road objects that supply lane geometry to the traffic graph.
const inBox=([x,z])=>x>-518&&x<-290&&z>-55&&z<155;

async function produce(file,mobileLite) {
  const data=JSON.parse(gunzipSync(readFileSync('public/compiled/'+file+'.json.gz')));
  const q=data[0].q;
  const decode=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const crop=k=>data.filter(r=>r.k===k&&decode(r.p).some(inBox));
  const ctx={
    Qd:q,pts2:decode,REC:{b:data.filter(r=>r.k==='b'&&['w120691393','w120691378','w657131795'].includes(r.id)),l:[],w:crop('w'),a:[],r:crop('r')},
    DX:Object.fromEntries(data.filter(r=>['sigMeta','sig','turnRest','xw','xwMeta','stop'].includes(r.k)).map(r=>[r.k,r])),
    SX0:-4450,SX1:1185,SZ0:-1985,SZ1:7150,loaderSet(){},tick0(){},
    scene:new THREE.Scene(),CFG:{mobileLite},state:{},PICK:[],patch:m=>m,
    groundMat:k=>k,WORLD_ANCHORS:{crosswalks:[]}
  };
  initMath(ctx);
  const roads=new Map();
  ctx.addFeat=(kind,r)=>{if(kind==='r')roads.set(r.id,r);return r.id??''};
  const end=Symbol('crossing-flush'),captured=[];
  ctx.Buckets=class{add(){}flush(k){if(k===10) throw end;return []}};
  ctx.GB=class{constructor(){this.p=[]}add(){}put(){}tri(){}quad(){}box(){}slopedWall(){}cyl(){}};
  ctx.groundAttrs=g=>g.setAttribute('aRoad',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3),3));
  ctx.ribbon=(pl,w,y,road,road2,id,yfn,wfn,nOvr,asym)=>{
    const r=roads.get(id);
    if (r) captured.push({r,pl,y0:y,road,road2,yfn,asym,wfn});
    return new THREE.BufferGeometry();
  };
  const prev=globalThis.window;
  if (!prev) globalThis.window={};
  try { await assert.rejects(initRoads(ctx),e=>e===end); }
  finally { if(prev===undefined) delete globalThis.window; else globalThis.window=prev; }
  return {ctx,captured};
}

test('No guessed junctions outside the full Mandiri compound',()=>{
  const roads=[{id:'w1107211044',c:'service',o:0,w:3.2,p:[-846,-56,-847,-75]}],copy=structuredClone(roads);
  prepareWismaMandiriAccess(roads,.5);assert.deepEqual(roads,copy);
});

for(const atlas of ['world','world-canonical'])for(const lite of [false,true])
test('Thamrin and Kebon Sirih entrances, court and return lanes: '+atlas+(lite?' lite':' desktop'),async t=>{
  const {ctx,captured}=await produce(atlas,lite);
  ctx.ROADS=captured;ctx.RAILPL=[];ctx.toXZ=()=>[0,0];ctx.CFG.hour=9;
  const {edges,canUseEdge}=await initTraffic(ctx,{graphOnly:true});
  const route=(start,pin,ids)=>{
    let e=edges.find(e=>e.r.id===start&&e.b===pin&&canUseEdge('car',e));
    assert.ok(e,'lost junction '+start+' '+pin);
    // Canonical includes extra split points on the same OSM way. Follow
    // only consecutive, direction-preserving portions of the requested way.
    let step=0;
    const seen=new Set();
    while(step<ids.length){
      const prev=e;
      const valid=e.out.filter(f=>f.a===e.b&&canUseEdge('car',f)&&!seen.has(f));
      // West approach continues south to the exit, not back to Kebon Sirih.
      let next=valid.find(f=>f.r.id===ids[step]&&f.r.id!==e.r.id&&
        (f.r.id!=='w458638479'||!f.rev));
      if(next){step++;seen.clear();}
      else next=valid.find(f=>f.r.id===prev.r.id&&f.rev===prev.rev);
      assert.ok(next,'broken link '+prev.r.id+' -> '+ids[step]+' at '+prev.b+' options '+valid.map(f=>f.r.id+':'+f.b));
      seen.add(e); e=next;
    }
  };
  route('w521425771','-956,49,0',['w458638756','w1040404199','w458638479','w458638757','w1107211045','w521425771']);
  route('w248618360','-750,-81,0',['w1107211043','w1107216549','w595354081',
    'w1107216547','w1107216548','w1107216545','w657131797','w1107216546','w1107216547',
    'w975911430','w458638481','w1107216549','w1107211043','w248618360']);
  route('w248618360','-847,-75,0',['w1107211044','w462302025','w458638479','w458638757']);
  assert.equal(edges.find(e=>e.r.id==='w595354080'),undefined);
  const index=createRoadCorridorIndex(captured);
  await initLandmarkToolkit(ctx);
  const basic=new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),parts=[],shrubs=[];
  ctx.FT=[{},{},{}];ctx.state.EXTRA_TREES=[];
  ctx.streetStreamer={enqueueShrubs:(_,rows)=>shrubs.push(...rows)};
  ctx.LMK={put:(mat,g,fid,meta)=>{
    assert.ok(mat&&g.attributes.position.array.every(Number.isFinite));
    g.computeBoundingBox();
    const mesh=new THREE.Mesh(g,basic);
    mesh.name=meta.role;mesh.bounds=g.boundingBox;mesh.fid=fid;parts.push(mesh);
  }};
  const m=Object.fromEntries('bronze trim cream glass metal stone dark roof green teal tactile leaf paver'.split(' ').map(k=>[k,k]));
  buildWismaTower(ctx,{fid:0},m,false);
  buildWismaTower(ctx,{fid:1},m,true);
  buildWismaPodium(ctx,{fid:2},m);
  buildMandiriCourt(ctx,m);
  assert.deepEqual(ctx.FT.map(f=>f.top),[56.5,113,14.89]);
  assert.deepEqual(parts.filter(p=>p.name==='pad').map(p=>p.fid),[1,1]);
  assert.equal(parts.filter(p=>p.name==='vault').length,12);
  const hit=(x,z,top,parts)=>new THREE.Raycaster(new THREE.Vector3(x,top,z),new THREE.Vector3(0,-1,0)).intersectObjects(parts,false)[0];
  const posed=parts.filter(p=>p.name==='paving');
  const cars=ctx.WORLD_ANCHORS.parkedVehicles;
  assert.equal(cars.length,19);
  const near=(x,z)=>index.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:25});
  for(const c of cars){
    assert.ok(c.y<.32);
    for(const i of [-1,1])for(const j of [-1,1]){
      const x=c.x+2.5*i*Math.cos(c.yaw)+j*1.12*Math.sin(c.yaw);
      const z=c.z-2.5*i*Math.sin(c.yaw)+j*1.12*Math.cos(c.yaw);
      assert.ok(near(x,z)>.03,'stall crosses road '+[x,z,near(x,z)]);
      assert.ok(Math.abs(hit(x,z,1,posed).point.y-c.y)<.002);
    }
  }
  for(const [x,z] of ctx.state.EXTRA_TREES)assert.ok(near(x,z)>1.3,'root clearance '+[x,z,near(x,z)]);
  const solids=parts.filter(p=>p.bounds.min.y<2.72&&p.bounds.max.y>.44);
  for(const e of edges.filter(e=>e.r._garageApron)){
    const lane=e.lanes[0];
    for(let s=0;s<lane.L;s+=.4){
      const [x,z,tx,tz]=lane.at(s);
      for(const d of [-1,0,1]){
        const X=x+tz*d,Z=z-tx*d;
        const block=solids.find(p=>X>=p.bounds.min.x&&X<=p.bounds.max.x&&Z>=p.bounds.min.z&&Z<=p.bounds.max.z&&hit(X,Z,120,[p]));
        assert.ok(!block,'vehicle envelope clips '+[e.r.id,X,Z,block?.name,block?.fid]);
      }
    }
  }
  t.diagnostic(cars.length+' supported surface cars, '+ctx.state.EXTRA_TREES.length+' trees, '+shrubs.length+' shrubs');
});

// Exercise the real stepper, not a second implementation of path-following.
// Supply only a local window, dummy canvas/texture targets for bus and truck
// liveries and a stationary camera. No network, WebGL or renderer required.
for(const atlas of ['world','world-canonical'])for(const west of [false,true])
test('Guided car actually returns to '+(west?'Thamrin':'Kebon Sirih')+' · '+atlas,async t=>{
  const {ctx,captured}=await produce(atlas,false);
  const saved={window:globalThis.window,document:globalThis.document};
  t.after(()=>{
    for(const [k,v] of Object.entries(saved)){
      if(v===undefined)delete globalThis[k];
      else globalThis[k]=v;
    }
  });
  const canvas2D=new Proxy({},{get:()=>()=>canvas2D});
  globalThis.window={};
  globalThis.document={createElement:()=>({getContext:()=>canvas2D})};
  t.mock.method(THREE.TextureLoader.prototype,'load',()=>new THREE.Texture());
  ctx.ROADS=captured;ctx.toXZ=()=>[0,0];ctx.RAILPL=[];ctx.CFG.hour=10;
  ctx.CFG.traffic={car:4,truck:1,taxi:1,moto:1,bus:1,coach:1,bajaj:1,mikro:1,container:1,boxvan:1};
  ctx.renderer={capabilities:{getMaxAnisotropy:()=>4}};
  ctx.ortho=new THREE.OrthographicCamera(-150,150,100,-100,.1,1000);
  ctx.ortho.position.set(-386,130,5);ctx.ortho.lookAt(-386,0,5);ctx.ortho.updateMatrixWorld();
  ctx.state.cam=ctx.ortho;ctx.CAM={cur:{x:-386,z:5,zoom:7,yaw:.78},vel:{}};
  ctx.ENV={hour:10,realtime:false};
  ctx.U=new Proxy({uSunDir:{value:new THREE.Vector3(0,1,0)}},{get:(o,k)=>o[k]||{value:0}});
  ctx.fillAttr=(g,name,size,val)=>{
    const n=g.attributes.position.count,a=new Float32Array(n*size);
    for(let i=0;i<n;i++)a.set(val,i*size);
    g.setAttribute(name,new THREE.BufferAttribute(a,size));
  };
  await initTraffic(ctx);
  const {trafficHazards:pool,VEH,EDGES}=ctx;
  const v=VEH.find(v=>v.type==='car'&&!v.spbu&&!v._bodyDetached&&!v.hailReq);
  const e=EDGES.find(s=>west?s.r.id==='w458638756'&&!s.rev:s.r.id==='w1107211043'&&s.rev);
  assert.ok(v&&e);
  pool.release(v);pool.detachBody(v);
  Object.assign(v,{e,s:.6,lane:0,v:4.4,lat:0,laneSlide:0,prevE:null,prevE2:null,
    pauseT:0,yieldT:0,brake:0,acc:0,yaw:null,servedE:-1,servedS:-1});
  pool.restoreBody(v);
  let last=e;
  const points=[];
  const route=west?['w1040404199','w458638479','w458638757','w1107211045','w521425771']:
    ['w1107216549','w595354081','w1107216547','w1107216548','w1107216545','w657131797','w1107216546','w1107216547','w975911430','w458638481','w1107216549','w1107211043','w248618360'];
  for(const way of route){
    while(!last.out.some(p=>p.r.id===way)){
      last=last.out.find(p=>p.r.id===last.r.id&&p.rev===last.rev);
      assert.ok(last,'no through way before '+way);
      points.push(last.i);assert.ok(points.length<33);
    }
    last=last.out.find(p=>p.r.id===way&&(way!=='w458638479'||!p.rev));points.push(last.i);
  }
  v._routeOverride={waypoints:points,wpIdx:0,targetEdgeId:last.i};
  v._noExit=false;v.nx=pool.chooseNext(v);
  let steps=0, trace=[v.e.r.id];
  ctx.state.simT=0;
  while(steps<2600){
    ctx.state.simT+=.05;ctx.stepTraffic(.05);steps++;
    if(v.e.r.id!==trace.at(-1))trace.push(v.e.r.id);
    if(v.e.r.c==='primary'&&v.s>1.3)break;
  }
  t.diagnostic(steps+' × 50 ms from gate to main road');
  assert.deepEqual(trace.slice(1),route);
  assert.ok(steps<2600);
});


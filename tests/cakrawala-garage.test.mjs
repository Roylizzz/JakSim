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


// Capture the native road ribbons through the zebra flush; use the same
// road objects that supply lane geometry to the traffic graph.
const inBox=([x,z])=>x>-530&&x<-245&&z>170&&z<430;

async function produce(file,mobileLite) {
  const data=JSON.parse(gunzipSync(readFileSync('public/compiled/'+file+'.json.gz')));
  const q=data[0].q;
  const decode=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const crop=k=>data.filter(r=>r.k===k&&decode(r.p).some(inBox));
  const ctx={
    Qd:q,pts2:decode,REC:{b:data.filter(r=>r.k==='b'&&['w483591633','w483591600','w118394238'].includes(r.id)),l:[],w:crop('w'),a:[],r:crop('r')},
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
import {GARAGE_PORTALS,PARKING_AISLE,prepareCakrawalaAccess} from '../src/world/streetscape/cakrawala-access.js';

test('Cakrawala adaptation is opt-in for the matched parcel only',()=>{
  const incomplete=[{id:'w975867449',c:'service',w:3.2,o:0,p:[-911,579,-747,580]}];
  const copy=structuredClone(incomplete);
  prepareCakrawalaAccess(incomplete,.5);
  assert.deepEqual(incomplete,copy);
});

for(const atlas of ['world','world-canonical'])for(const lite of [false,true])
test('Cakrawala garage native road graph '+atlas+(lite?' lite':' desktop'),async t=>{
  const {ctx,captured}=await produce(atlas,lite);
  ctx.ROADS=captured;ctx.toXZ=()=>[0,0];ctx.RAILPL=[];ctx.CFG.hour=8;
  const {edges,canUseEdge}=await initTraffic(ctx,{graphOnly:true});
  const pin=(x,z)=>x*2+','+z*2+',0';
  const edge=(id,rev=false)=>edges.find(e=>e.r.id===id&&e.rev===rev);
  const path=(e,ids)=>{
    assert.ok(e,'start edge');
    for(const id of ids){
      const prev=e;
      e=prev.out.find(n=>n.r.id===id&&prev.b===n.a);
      assert.ok(e,'missing native link '+prev.r.id+' to '+id+' ('+prev.b+')');
      assert.ok(canUseEdge('car',e)&&e.pl.L>=2.2);
    }
    return e;
  };
  assert.deepEqual(edge(PARKING_AISLE)?.pl.p,GARAGE_PORTALS);
  const fromRoad=edges.find(e=>e.r.id==='w556966711'&&e.b===pin(-321.5,375.5));
  const east=path(fromRoad,['w758969155','w1493458230','w913747758',PARKING_AISLE,'w975867449']);
  assert.equal(east.rev,true);
  path(east,['w458634532','w1154763985','w1252899185']);
  path(edge('w975867449'),[PARKING_AISLE,'w913747758','w458634534','w1493458229','w556966711']);
  assert.equal(edge('w1433472331'),undefined,'keep mosque approach car-free');
  assert.ok(captured.filter(rd=>rd.r.id===PARKING_AISLE).length===1);
  assert.ok(captured.filter(rd=>rd.r._garageUnmarked).every(rd=>rd.road[2]&64));
  t.diagnostic('Native junction adjacency and lane eligibility from Wahid Hasyim via both portals to Thamrin + east exit');
});
import {buildCakrawalaGarage,buildHikmah,buildCinemaBack,COVER,WELL} from '../src/world/landmarks/cakrawala-garage.js';
const mats=Object.fromEntries('blue tactile cream dark glass light wood brick granite paver stone leaf metal fill'.split(' ').map(x=>[x,x]));
const near=(a,b,eps=.002)=>Math.abs(a-b)<eps;
for(const atlas of ['world','world-canonical'])
test('Covered garage levels, portal clearances and Gang Masjid '+atlas,async t=>{
  const {ctx,captured}=await produce(atlas,false);
  ctx.ROADS=captured;ctx.toXZ=()=>[0,0];ctx.RAILPL=[];ctx.CFG.hour=8;
  const {edges}=await initTraffic(ctx,{graphOnly:true});
  const roads=createRoadCorridorIndex(captured);
  await initLandmarkToolkit(ctx);
  ctx.FT=[{},{},{}];ctx.state.EXTRA_TREES=[];
  const parts=[],shrubs=[];
  ctx.streetStreamer={enqueueShrubs:(_,rows)=>shrubs.push(...rows)};
  const basic=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  let tris=0;
  ctx.LMK={put:(mat,geo,fid,opts={})=>{
    assert.ok(mat&&geo.attributes.position.array.every(Number.isFinite));
    assert.ok([0,1,2].includes(fid),'must inherit original feature for picking');
    const mesh=new THREE.Mesh(geo,basic);
    mesh.name=opts.role||'detail';
    geo.computeBoundingBox();mesh.bounds=geo.boundingBox;
    parts.push(mesh);tris+=(geo.index?.count||geo.attributes.position.count)/3;
  }};
  const host=(fid,id)=>({fid,ring:ctx.pts2(ctx.REC.b.find(r=>r.id===id).r[0])});
  buildCakrawalaGarage(ctx,host(0,'w483591633'),mats);
  buildHikmah(ctx,host(1,'w483591600'),mats);
  buildCinemaBack(ctx,2,mats);
  const role=k=>parts.filter(p=>p.name===k);
  const decks=role('deck'),ramps=role('ramp'),tops=decks.map(p=>p.bounds.max.y);
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
  const hits=(x,z,y,mesh=parts)=>{
    ray.ray.origin.set(x,y,z);
    return ray.intersectObjects(mesh,false);
  };
  assert.equal(tops.length,10);assert.equal(ramps.length,9);
  const [x0,x1,z0,z1]=WELL;
  assert.ok(!hits((x0+x1)/2,(z0+z1)/2,40,role('cover')).length,'no slab over recess');
  assert.ok(near(hits(-355,282,40,role('cover'))[0].point.y,COVER));
  assert.ok(role('hip').length>=2);
  for(const [i,ramp] of ramps.entries()){
    const {min,max}=ramp.bounds;
    assert.ok((tops[i+1]-tops[i])/(max.x-min.x)<.13);
    for(const z of [281.46,284.54])for(let j=0;j<=30;j++){
      const k=j/30, x=min.x+.02+(max.x-min.x-.04)*k;
      const expected=tops[i]+(tops[i+1]-tops[i])*(x-min.x)/(max.x-min.x);
      const h=hits(x,z,expected+2.27,[...ramps,...decks,...role('beam')])[0];
      assert.ok(h&&h.object===ramp&&near(h.point.y,expected),'ramp headroom & floor support '+[i,x,z]);
    }
  }
  const cars=ctx.WORLD_ANCHORS.parkedVehicles;
  assert.equal(cars.length,14);
  for(const c of cars){
    assert.ok(c.y<tops.at(-1)+.01,'no rooftop cars');
    for(const dx of [-.88,.88])for(const dz of [-2.17,2.17]){
      const below=hits(c.x+dx,c.z+dz,c.y+.01,[...decks,...role('paving')])[0];
      assert.ok(below&&near(below.point.y,c.y),'tyre support '+JSON.stringify(c));
    }
  }
  // Probe both real moving-car lanes, not just the line joining the portals.
  const affected=edges.filter(e=>['w913747758',PARKING_AISLE,'w975867449'].includes(e.r.id));
  assert.equal(affected.length,6);
  const solids=parts.filter(p=>p.bounds.min.y<2.78&&p.bounds.max.y>.42);
  for(const e of affected){
    const lane=e.lanes[0];
    for(let s=0;s<lane.L;s+=.33){
      const [x,z,tx,tz]=lane.at(s);
      for(const d of [-1,0,1]){
        const X=x+tz*d,Z=z-tx*d;
        const block=solids.find(p=>X>=p.bounds.min.x&&X<=p.bounds.max.x&&Z>=p.bounds.min.z&&Z<=p.bounds.max.z&&
          hits(X,Z,2.78,[p]).some(h=>h.point.y>.42||p.bounds.max.y>2.78));
        assert.ok(!block,[e.r.id,X,Z,block?.name].join(' '));
      }
    }
  }
  assert.ok(shrubs.length>80&&ctx.state.EXTRA_TREES.length>=5);
  for(const [x,y,z] of [...shrubs,...ctx.state.EXTRA_TREES.map(r=>[r[0],r[6],r[1]])]){
    assert.ok(roads.minGroundEdgeClearance(x,z,{driveOnly:false,maxDist:15})>.42,'plant against road '+[x,z]);
    const soil=hits(x,z,y+.032,role('planting'))[0];
    assert.ok(soil&&near(soil.point.y,y),'root on soil '+[x,z]);
  }
  assert.ok(tris<20000);
  t.diagnostic(tris+' triangles, '+shrubs.length+' shrubs, '+ctx.state.EXTRA_TREES.length+' trees');
});

// Exercise the real stepper, not a second implementation of path-following.
// Supply only a local window, dummy canvas/texture targets for bus and truck
// liveries and a stationary camera. No network, WebGL or renderer required.
for(const atlas of ['world','world-canonical'])
test('Two native cars enter and leave opposite garage portals '+atlas,async t=>{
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
  ctx.CFG.traffic={car:25,truck:2,taxi:2,moto:2,bus:2,coach:2,bajaj:2,mikro:2,container:2,boxvan:2};
  ctx.renderer={capabilities:{getMaxAnisotropy:()=>4}};
  ctx.ortho=new THREE.OrthographicCamera(-150,150,100,-100,.1,1000);
  ctx.ortho.position.set(-348,130,290);ctx.ortho.lookAt(-348,0,290);ctx.ortho.updateMatrixWorld();
  ctx.state.cam=ctx.ortho;ctx.CAM={cur:{x:-348,z:290,zoom:7,yaw:.78},vel:{}};
  ctx.ENV={hour:10,realtime:false};
  ctx.U=new Proxy({uSunDir:{value:new THREE.Vector3(0,1,0)}},{get:(o,k)=>o[k]||{value:0}});
  ctx.fillAttr=(g,name,size,val)=>{
    const n=g.attributes.position.count,a=new Float32Array(n*size);
    for(let i=0;i<n;i++)a.set(val,i*size);
    g.setAttribute(name,new THREE.BufferAttribute(a,size));
  };
  await initTraffic(ctx);
  const {trafficHazards:pool,VEH,EDGES}=ctx, traces=[];
  for(const [id,rev,exit] of [['w975867449',false,'w913747758'],['w913747758',true,'w975867449']]){
    const e=EDGES.find(r=>r.r.id===id&&r.rev===rev);
    const v=VEH.find(v=>v.type==='car'&&!v.spbu&&!v._bodyDetached&&!v.hailReq&&!traces.some(t=>t.v===v));
    assert.ok(e&&v);
    // Seed 13 m before the door; from here on the native solver chooses exits.
    pool.release(v);
    pool.detachBody(v);
    assert.ok(v._bodyDetached);
    Object.assign(v,{e,s:e.pl.L-13,lane:0,v:4.4,lat:0,laneSlide:0,prevE:null,prevE2:null,
      pauseT:0,yieldT:0,brake:0,acc:0,yaw:null,servedE:-1,servedS:-1});
    pool.restoreBody(v);
    v._noExit=false;
    v.nx=pool.chooseNext(v);
    assert.equal(v.nx?.r.id,PARKING_AISLE);
    traces.push({v,id,exit,seq:[id],done:false});
  }
  let steps=0,shared=false;
  while(steps<550&&!traces.every(t=>t.done)){
    ctx.state.simT+=.05;
    ctx.stepTraffic(.05);
    steps++;
    if(traces.every(t=>t.v.e.r.id===PARKING_AISLE))shared=true;
    for(const trace of traces){
      if(trace.done)continue;
      const {v}=trace, id=v.e.r.id;
      assert.ok(pool.byUid.has(v.uid));
      if(id!==trace.seq.at(-1))trace.seq.push(id);
      trace.done=id===trace.exit&&v.s>18;
    }
  }
  assert.ok(shared,'both cars in aisle simultaneously');
  for(const {seq,id,exit,done} of traces){
    assert.deepEqual(seq,[id,PARKING_AISLE,exit]);
    assert.ok(done,'must progress 18m beyond the opposite mouth');
  }
  t.diagnostic('Two native cars crossed and cleared the garage in '+steps+' simulation ticks');
});

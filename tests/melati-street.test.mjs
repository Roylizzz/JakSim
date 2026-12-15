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
import {initStreetFurniture} from '../src/world/streetscape/street-furniture.js';

// Capture the real ribbon arguments through the native zebra flush. Neither
// the test nor the implementation emits an extra driveway or asphalt ribbon.
const inBox=([x,z])=>x>-1370&&x<-1030&&z>1310&&z<1630;

async function produce(file,mobileLite) {
  const data=JSON.parse(gunzipSync(readFileSync('public/compiled/'+file+'.json.gz')));
  const q=data[0].q;
  const decode=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const crop=k=>data.filter(r=>r.k===k&&decode(r.p).some(inBox));
  const ctx={
    Qd:q,pts2:decode,REC:{b:[],l:[],w:crop('w'),a:[],r:crop('r')},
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
import { buildMelatiStreet } from '../src/world/landmarks/melati-street.js';
import { melatiAvenue, prepareMelatiSections } from '../src/world/streetscape/melati-edges.js';

const mats=Object.fromEntries('road dark concrete steel light stone sod'.split(' ').map(k=>[k,k]));
function heights(meshes,x,z) {
  const ray=new THREE.Raycaster(new THREE.Vector3(x,6,z),new THREE.Vector3(0,-1,0));
  return ray.intersectObjects(meshes,false).map(h=>h.point.y);
}
function atZ(p,z) {
  for(let i=1;i<p.length;i++) {
    const [x,a]=p[i-1], [u,b]=p[i];
    if((a-z)*(b-z)<=0&&a!==b)return x+(u-x)*(z-a)/(b-a);
  }
  throw Error('z outside road '+z);
}
for(const file of ['world','world-canonical'])for(const lite of [false,true])
test('Kebon Melati approach, court and waterfront '+file+(lite?' lite':' desktop'),async t=>{
  const {ctx,captured}=await produce(file,lite);
  ctx.ROADS=captured;ctx.toXZ=()=>[0,0];ctx.RAILPL=[];ctx.CFG.hour=8;
  const find=id=>captured.find(rd=>rd.r.id===id);
  const pair=captured.filter(rd=>melatiAvenue(rd.r));
  assert.equal(pair.length,6);
  const partial=pair.map(rd=>({...rd.r,w:10,_melatiPair:false}));
  partial.pop();
  prepareMelatiSections(partial,.5);
  assert.ok(partial.every(r=>r.w===10),'leave incomplete corridor alone');
  const {edges}=await initTraffic(ctx,{graphOnly:true});
  for(const rd of pair) {
    assert.equal(rd.r.w,5.2);
    const lanes=edges.filter(e=>e.r.id===rd.r.id);
    assert.ok(lanes.length);
    for(const e of lanes) {
      assert.equal(e.rev,false);
      assert.equal(e.lanes.length,1);
      assert.equal(e.lw,5.2);
      assert.deepEqual(e.lanes[0].p,e.pl.p);
    }
  }
  const intel=ctx.roadIntel=createRoadCorridorIndex(captured);
  await initLandmarkToolkit(ctx);
  const plants=[],meshes=[];
  ctx.streetStreamer={enqueueShrubs:(_,rows)=>plants.push(...rows)};
  let triangles=0;
  ctx.LMK.put=(mat,g)=>{
    assert.ok(mats[mat]);
    assert.ok(g.attributes.position.array.every(Number.isFinite));
    triangles+=(g.index?.count??g.attributes.position.count)/3;
    const obj=new THREE.Mesh(g,new THREE.MeshBasicMaterial());
    obj.name=mat;
    meshes.push(obj);
  };
  assert.deepEqual(buildMelatiStreet(ctx,1,mats),{shopRoad:true,bank:true,court:true});
  assert.ok(triangles>100&&triangles<2700,triangles+' triangles');
  const canal=ctx.pts2(ctx.REC.w.find(r=>r.id==='w28683489').p);
  const hw=ctx.REC.w.find(r=>r.id==='w28683489').w/2;
  assert.ok(plants.length>85);
  assert.ok(ctx.state.EXTRA_TREES.length>12);
  for(const [x,z] of [...plants.map(v=>[v[0],v[2]]),...ctx.state.EXTRA_TREES]){
    if(x> -1200)assert.ok(x<atZ(canal,z)-hw-1.6,'plant on the canal');
    assert.ok(intel.minGroundEdgeClearance(x,z,{driveOnly:false,maxDist:8})>.9,'plant on lane '+[x,z]);
  }
  // Raycast emitted ramps at the curb and each private parcel seam.
  const probes=[[1439.5,1454.5],[1465,1490.5],[1505,1530.5],[1540.5,1556],[1499.5,1506.5],[1513,1516],[1522.5,1529.5]];
  const ramps=meshes.filter(g=>g.name==='concrete'||g.name==='stone');
  for(const [i,[a,b]] of probes.entries()) {
    const shop=i<4;
    for(const z of [a+.2,(a+b)/2,b-.2]){
      const rd=find(shop ? z<1450.5?'w1063583039':'w1526725991':'w985470923');
      const x=atZ(rd.pl.offset(rd.r.w/2).p,z),u=shop?atZ(rd.pl.offset(4.7).p,z):-1102.5;
      assert.ok(heights(ramps,x+(shop ? .035 : -.035),z).some(h=>Math.abs(h-rd.y0)<.012),'kerb '+[x,z]);
      assert.ok(heights(ramps,u+(shop?-.035:.035),z).some(h=>Math.abs(h-(shop ? .4 : .46))<.004),'outer '+[u,z]);
    }
  }
  for(const z of [1436.5,1461,1498.3,1538,1560]) {
    const rd=find(z<1450.5?'w1063583039':'w1526725991');
    assert.ok(heights(ramps,atZ(rd.pl.offset(4.68).p,z),z).some(h=>Math.abs(h-.43)<.001));
  }
  for(let z=1453;z<1555;z+=1.21) {
    const left=atZ(find('w158408710').pl.p,z),right=atZ(find('w1526725991').pl.p,z);
    assert.ok(right-left>5.2);
    assert.ok(heights(meshes,(left+right)/2,z).some(h=>Math.abs(h-.347)<.001));
  }
  const stop=Symbol('kerbs');
  const probe={...ctx,SW:3000,SD:4000,DRIVE:new Set(['residential','service']),
    ROADCLS:{service:[.302,2],residential:[.36,3]},RAILPL:[],OCC:[],MODS:[],sanitizeGeometry(){},
    scene:new THREE.Scene(),WORLD_ANCHORS:{sidewalks:[]},DX:{...ctx.DX,get stop(){throw stop}},
    groundMat:()=>new THREE.MeshBasicMaterial({side:THREE.DoubleSide})};
  await assert.rejects(initStreetFurniture(probe),err=>err===stop);
  for(const [i,[a,b]] of probes.entries()) {
    const z=(a+b)/2,rd=find(i<4 ? z<1450.5?'w1063583039':'w1526725991':'w985470923');
    const x=atZ(rd.pl.offset(rd.r.w/2+.16).p,z);
    assert.equal(heights(probe.MODS,x,z).length,0,'kerb blocking '+[x,z]);
  }
  const court=find('w985470923');
  if(!lite)assert.ok(heights(probe.MODS,atZ(court.pl.offset(court.r.w/2+.16).p,1509),1509).length);
  t.diagnostic('6 one-way ribbons; 7 access cuts; '+triangles+' tris, '+plants.length+' shrub requests, '+ctx.state.EXTRA_TREES.length+' tree requests');
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {initMath} from '../src/core/math.js';
import {initRoads} from '../src/world/roads.js';

import {initTraffic} from '../src/sim/traffic.js';
import {prepareScbdLoop} from '../src/world/streetscape/scbd-loop.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {putParkStreetEdges} from '../src/world/landmarks/scbd-park-streets.js';
import {placeParkVerge} from '../src/world/landmarks/scbd-lot8-planting.js';
import {initStreetFurniture} from '../src/world/streetscape/street-furniture.js';

// Capture the real ribbon arguments through the native zebra flush. Neither
// the test nor the implementation emits an extra driveway or asphalt ribbon.
const inBox=([x,z])=>x>-2290&&x<-1650&&z>4200&&z<4865;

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
  const end=Symbol('crossing-flush'),captured=[],zebra=[];
  ctx.Buckets=class{add(){}flush(k){if(k===10) throw end;return []}};
  ctx.GB=class{constructor(){this.p=[]}add(){}put(){}tri(){}quad(){}box(){}slopedWall(){}cyl(){}};
  ctx.groundAttrs=g=>g.setAttribute('aRoad',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3),3));
  ctx.ribbon=(pl,w,y,road,road2,id,yfn,wfn,nOvr,asym)=>{
    const r=roads.get(id);
    if (r) captured.push({r,pl,y0:y,road,road2,yfn,asym});
    if (w===3.2&&id===-1&&inBox(pl.p[0])) zebra.push(pl.at(pl.L/2));
    return new THREE.BufferGeometry();
  };
  const prev=globalThis.window;
  if (!prev) globalThis.window={};
  try { await assert.rejects(initRoads(ctx),e=>e===end); }
  finally { if(prev===undefined) delete globalThis.window; else globalThis.window=prev; }
  return {ctx,captured,zebra};
}
const laneIds=['w637686423','w28197304','w760239631','w760239632','w457858652','w652238731','w535867317','w22093984'];

async function checkLandings(ctx,t){
  const {x,z,id}=ctx.scbdLoop.parkEast;
  await initLandmarkToolkit(ctx);
  const shrubs=[], sides=new Set();
  ctx.streetStreamer={enqueueShrubs(key,rows){if(key==='scbd-park-kerb-east')shrubs.push(...rows)}};
  placeParkVerge(ctx,{trees:[],shrubs:[]});
  assert.ok(shrubs.length>10);
  assert.ok(shrubs.every(row=>Math.abs(row[2]-z)>2.55),'hedge blocks park access');
  const mats=Object.fromEntries(['silver','dark','white','granite','yellow','teal'].map(m=>[m,m]));
  ctx.mkArchSign=(w,h,key)=>key;
  ctx.putArchSign=()=>{};
  ctx.LMK={put(mat,g){
    const p=g.attributes.position;
    for(let i=0;mat==='granite' && i<p.count;i++){
      const px=p.getX(i),pz=p.getZ(i);
      if(Math.abs(pz-z)>1.91||Math.abs(px-x)>6.1||Math.abs(p.getY(i)-ctx.scbdLoop.parkEast.y0-.006)>.001)continue;
      assert.ok(ctx.roadIntel.minGroundEdgeClearance(px,pz,{driveOnly:false,maxDist:5})>.10);
      sides.add(Math.sign(px-x));
    }
    g.dispose();
  }};
  putParkStreetEdges(ctx,1,()=>false,mats);
  assert.deepEqual(sides,new Set([-1,1]));
  const end=Symbol('kerbs');
  const probe={...ctx,SW:3000,SD:4000,DRIVE:new Set(['secondary','secondary_link','service']),
    ROADCLS:{service:[.302,2],secondary:[.444,5],secondary_link:[.422,5]},
    RAILPL:[],OCC:[],MODS:[],sanitizeGeometry(){},scene:new THREE.Scene(),WORLD_ANCHORS:{sidewalks:[]},
    DX:{...ctx.DX,get stop(){throw end}},groundMat:()=>new THREE.MeshBasicMaterial({side:THREE.DoubleSide})};
  await assert.rejects(initStreetFurniture(probe),err=>err===end);
  const ray=new THREE.Raycaster(),s=ctx.scbdLoop.accessCuts.get(id),rd=ctx.ROADS.find(r=>r.r.id===id);
  function hits(delta,side) {
    const [x,z,tx,tz]=rd.pl.at(s+delta);
    ray.set(new THREE.Vector3(x+tz*side*4.16,2,z-tx*side*4.16),new THREE.Vector3(0,-1,0));
    return ray.intersectObjects(probe.MODS,false).length;
  }
  for(const side of [-1,1]){
    assert.equal(hits(0,side),0,'kerb spans crossing');
    if(!ctx.CFG.mobileLite)assert.ok(hits(4,side)&&hits(-4,side),'flanking kerb missing');
  }
  const walk=probe.WORLD_ANCHORS.sidewalks.filter(a=>a.rdId===id);
  assert.equal(walk.length,2);
  t.diagnostic('park mouths '+sides.size+'; walkways '+walk.length+'; shrubs '+shrubs.length);
}

for(const file of ['world','world-canonical'])for(const lite of [false,true])
test('Pacific Place to SCBD Park: '+file+' '+(lite?'lite':'desktop'),async t=>{
  const {ctx,captured,zebra}=await produce(file,lite);
  ctx.ROADS=captured; ctx.toXZ=()=>[0,0]; ctx.RAILPL=[];ctx.CFG.hour=8;
  const loop=ctx.scbdLoop, xs=ctx.WORLD_ANCHORS.crosswalks;
  const crossing=xs.find(c=>c.p0[0]===-1896.5 && c.p0[1]===4567);
  assert.equal(crossing.trafficHits.length,3);
  const east=xs.find(x=>x.sourceNode==='n6684299819');
  assert.deepEqual(east.mid,[-1875,4802.5]);
  assert.ok(!zebra.some(([x,z])=>Math.hypot(x+1875,z-4802.5)<8));
  assert.equal(xs.filter(x=>Math.hypot(x.mid[0]+1875,x.mid[1]-4802.5)<15).length,1);
  const {edges}=await initTraffic(ctx,{graphOnly:true});
  const binds=x=>edges.filter(e=>e.xws?.some(h=>h.xw===x)).map(e=>e.r.id).sort();
  assert.deepEqual(binds(crossing),['w457844180','w650447884','w650564059']);
  assert.deepEqual(binds(east),['w652556206']);
  assert.equal(east.sig,undefined);assert.equal(east.junctionId,undefined);
  const byId=id=>edges.filter(e=>e.r.id===id);
  assert.equal(loop.laneCounts.size,laneIds.length);
  for(const id of laneIds){
    assert.ok(byId(id).length);
    for(const e of byId(id)){
      assert.equal(e.rev,false);
      assert.equal(e.lanes.length,e.r.ln);
      assert.equal(e.r.w,e.lw*e.lanes.length);
    }
  }
  for(const [id,mask] of loop.mute){
    const rd=captured.find(a=>a.r.id===id);
    assert.equal(rd.road[2]&mask,mask,id+' still has automatic paint');
    for(const x of xs.filter(x=>x.rdId===id && x.kind==='proc'))
      assert.equal(mask & (x.s<rd.pl.L/2?16:32),0,'stale NPC link '+id);
  }
  const next=(id,out)=>byId(id).some(e=>e.out.some(o=>o.r.id===out && o.a===e.b && Math.abs(o.yA-e.yB)<.06));
  for(const pair of [['w28197468','w1298951392'],['w28197468','w760239633'],['w1298951392','w760239632'],
    ['w652238731','w28197304'],['w652238731','w637686424'],['w637686423','w759497242'],['w759497242','w652556206'],
    ['w650411426','w650447889'],['w28197304','w760239631']]) assert.ok(next(...pair),pair.join(' -> '));
  const bore=byId(file==='world'?'syn_scbd_up_tunnel':'w28197464');
  assert.ok(bore.length && bore.every(e=>!e.xws && e.out.every(o=>o.r.underpass)));
  const park=loop.ways.get('w652556206'), link=loop.ways.get('w637686423');
  assert.equal(prepareScbdLoop({xw:{d:[[-3740,9605,-3760,9605]]}},.5,[park]).parkEast,undefined);
  assert.equal(prepareScbdLoop({},.5,[{...park,r:{...park.r,y:4}}]).parkEast,undefined);
  for(const change of [{w:7},{o:0},{ln:2},{tn:1},{c:'residential'}])
    assert.equal(prepareScbdLoop({},.5,[{...link,r:{...link.r,...change}}]).laneCounts.size,0);
  ctx.roadIntel=createRoadCorridorIndex(captured);
  await checkLandings(ctx,t);
});


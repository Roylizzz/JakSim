import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { initMath } from '../src/core/math.js';
import { initRoads } from '../src/world/roads.js';
import { initTraffic } from '../src/sim/traffic.js';
import { prepareBiPublic } from '../src/world/streetscape/bi-public.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';

const inCrop=([x,z])=>x>-1270&&x< -441&&z> -502&&z<114;
const map=Object.fromEntries(['world','world-canonical'].map(n=>[n,
  JSON.parse(gunzipSync(readFileSync('public/compiled/'+n+'.json.gz')))
]));
async function emittedRoads(atlas,mobileLite){
  const data=map[atlas],q=data[0].q;
  const pts2=a=>Array.from({length:a.length/2},(_,i)=>[a[i*2]*q,a[i*2+1]*q]);
  const crop=k=>data.filter(r=>r.k===k&&r.p&&pts2(r.p).some(inCrop)).map(r=>({...r,p:r.p.slice()}));
  const ctx={ Qd:q,pts2,REC:{r:crop('r'),b:[],a:[],l:[],w:crop('w')},
    SX0:-4450,SX1:1185,SZ0:-1985,SZ1:7150,scene:new THREE.Scene(),CFG:{mobileLite,hour:8},
    state:{},PICK:[],patch:m=>m,groundMat:k=>k,WORLD_ANCHORS:{crosswalks:[]},loaderSet(){},tick0(){},
    DX:Object.fromEntries(data.filter(r=>['sigMeta','sig','turnRest','xw','xwMeta','stop'].includes(r.k)).map(r=>[r.k,r]))
  };
  initMath(ctx);
  const byId=new Map(),env=[],end=Symbol('zebra-flush');
  ctx.addFeat=(kind,r)=>{if(kind==='r')byId.set(r.id,r);return r.id??''};
  ctx.Buckets=class{add(){}flush(k){if(k===10)throw end;return []}};
  ctx.GB=class{constructor(){this.p=[]}add(){}put(){}tri(){}quad(){}box(){}slopedWall(){}cyl(){}};
  ctx.groundAttrs=g=>g.setAttribute('aRoad',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3),3));
  ctx.ribbon=(pl,w,y,road,road2,id,yfn,wfn,nOvr,asym)=>{
    if(byId.has(id))env.push({r:byId.get(id),pl,y0:y,yfn,wfn,road,road2,asym});
    return new THREE.BufferGeometry();
  };
  const oldWindow=globalThis.window;
  globalThis.window={};
  try { await assert.rejects(initRoads(ctx),e=>e===end); }
  finally { if(oldWindow===undefined)delete globalThis.window;else globalThis.window=oldWindow; }
  ctx.toXZ=()=>[0,0];ctx.RAILPL=[];ctx.ROADS=env;
  return ctx;
}
for(const atlas of Object.keys(map)) for(const mobileLite of [false,true])
test(atlas+' Budi low bridge and public frontage '+(mobileLite?'lite':'full'),async t=>{
  const ctx=await emittedRoads(atlas,mobileLite), find=id=>ctx.ROADS.find(({r})=>r.id===id);
  const north=find('w692222151'),south=find('w812717597');
  for(const {r,road} of [north,south,find('w28216264'),find('w594852448')]){
    assert.equal(r.ln,2);
    assert.equal(r._biOuterWalk,true);
    assert.ok(road[2]&512,'inner road shoulder off, outer walk unchanged');
  }
  const sorted=[north,south].map(({pl})=>pl.p);
  const Z=(ps,x)=>{
    for(let i=1;i<ps.length;i++){
      const [a,b]=[ps[i-1],ps[i]],t=(x-a[0])/(b[0]-a[0]);
      if(t>=0&&t<=1)return a[1]+t*(b[1]-a[1]);
    }
  };
  let gap=Infinity;
  for(let x=-666;x< -578;x+=.25)gap=Math.min(gap,Math.abs(Z(sorted[0],x)-Z(sorted[1],x))-(north.r.w+south.r.w)/2);
  assert.ok(gap>.25,'no opposing asphalt overlap');
  t.diagnostic('Opposing travel lane gap ≥ '+gap.toFixed(2)+' m; before ≈ '+(gap-1.82).toFixed(2)+' m');
  const roadIndex=createRoadCorridorIndex(ctx.ROADS);
  for(const rd of [north,south,find('w28216264'),find('w594852448')]) {
    let walkable=0;
    for(let s=12;s<rd.pl.L-12;s+=7) {
      const [x,z,tx,tz]=rd.pl.at(s),d=rd.r.w/2+1.05;
      if(!roadIndex.isOnGroundCarriageway(x+tz*d,z-tx*d,.15))walkable++;
    }
    assert.ok(walkable>=5,'outside approach sidewalk remains possible '+rd.r.id);
  }
  assert.ok(!find('syn_tas_bk_split')&&!find('syn_ta13_ta_timur'));
  assert.ok(find('w18077710').pl.p.some(([x,z])=>x===-1018.5&&z===-409.5));
  assert.ok(find('w594852448').pl.p.some(([x,z])=>x===-832.5&&z===-82));
  const low=find('w761588429'),camp=find('w776905973');
  assert.equal(low.r.bk,'kali');
  assert.equal(camp.r.bk,'kali');
  for(const {pl,r,yfn} of [low,camp]){
    assert.ok((yfn?yfn(pl.L/2):r.y)<1.05, 'not a false flyover');
  }
  assert.ok(Math.abs(low.yfn(low.pl.L)-find('w761588428').y0)<.015,'west bridge transition');
  assert.ok(Math.abs(low.yfn(0)-find('w18077710').y0)<.015,'east bridge transition');
  const {edges,canUseEdge}=await initTraffic(ctx,{graphOnly:true});
  const route=ids=>{
    let cur=edges.filter(e=>e.r.id===ids[0]&&canUseEdge('car',e));
    for(const id of ids.slice(1)){
      cur=cur.flatMap(e=>e.out.filter(t=>t.r.id===id&&canUseEdge('car',t)));
      assert.ok(cur.length, 'lost connection '+id);
    }
  };
  route(['w761588428','w761588429','w18077710']);
  route(['w18077710','w761588429','w761588428','w736959495']);
  route(['w594852448','w28948337','w776905973','w497048626']);
});
test('No adaptation for different road geometry/source generation',()=>{
  const r={id:'w761588428',c:'secondary',n:'Jalan Budi Kemuliaan',w:8,o:0,p:[1,2,3,4]};
  assert.deepEqual([...prepareBiPublic([r],.5)],[]);
  assert.deepEqual(r.p,[1,2,3,4]);
});

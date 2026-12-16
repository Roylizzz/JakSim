import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { initMath } from '../src/core/math.js';
import { initRoads } from '../src/world/roads.js';
import { initTraffic } from '../src/sim/traffic.js';
import { pointInRing, distToRingBoundary } from '../src/world/arch/tectonic-kernel.js';
import { mtaGroundPlan } from '../src/world/landmarks/taman-anggrek-frontage.js';
import { cutMtaPodium, MTA_MALL, MTA_DROP, MTA_WALK, MTA_PARK, MTA_WALK_PATH,
  MTA_PARK_PATH, prepareMtaAccess } from '../src/world/streetscape/mta-access.js';

const crop=([x,z])=>x> -4110&&x< -3703&&z> -790&&z< -385;
function samples(path,fn,w=0) {
  for(let j=1;j<path.length;j++) {
    const a=path[j-1],b=path[j], dx=b[0]-a[0],dz=b[1]-a[1],D=Math.hypot(dx,dz);
    if(D<.005)continue;
    const n=Math.ceil(D/.4);
    for(let k=0;k<=n;k++) for(const s of w?[-1,0,1]:[0])
      fn(a[0]+dx*k/n-s*w*dz/D,a[1]+dz*k/n+s*w*dx/D);
  }
}
const all=Object.fromEntries(['world','world-canonical'].map(n=>{
  return [n,JSON.parse(gunzipSync(readFileSync('public/compiled/'+n+'.json.gz')))];
}));

for (const [name,data] of Object.entries(all)) for(const mobileLite of [false,true])
test(name+' MTA distinct native lobby, south parking, and pedestrian paths '+(mobileLite?'lite':'full'),async t=>{
  const q=data[0].q;
  const decode=a=>Array.from({length:a.length/2},(_,i)=>[q*a[i*2],q*a[i*2+1]]);
  const main=data.find(r=>r.id===MTA_MALL);
  const roads=data.filter(r=>r.k==='r'&&r.p&&decode(r.p).some(crop)).map(r=>({...r,p:r.p.slice()}));
  const noHost=structuredClone(roads);
  prepareMtaAccess(noHost,q,[]);
  assert.deepEqual(noHost,roads);
  prepareMtaAccess(roads,q,[main]);
  prepareMtaAccess(roads,q,[main]);
  assert.equal(roads.filter(r=>r.id===MTA_PARK).length,1);
  assert.equal(roads.filter(r=>r.id===MTA_WALK).length,1);
  const ctx={toXZ:()=>[0,0],CFG:{mobileLite,hour:8},RAILPL:[],state:{},Qd:q,pts2:decode,loaderSet(){},tick0(){},
    REC:{b:[main],r:roads,l:[],a:[],w:data.filter(r=>r.k==='w'&&r.p&&decode(r.p).some(crop))},
    SX0:-4450,SX1:1185,SZ0:-1985,SZ1:7150,
    scene:new THREE.Scene(),PICK:[],patch:m=>m,groundMat:m=>m,WORLD_ANCHORS:{crosswalks:[]},
    DX:Object.fromEntries(data.filter(r=>['sigMeta','sig','turnRest','xw','xwMeta','stop'].includes(r.k)).map(r=>[r.k,r]))
  };
  initMath(ctx);
  const byId=new Map(), emitted=[], end=Symbol('road-zebra');
  ctx.addFeat=(kind,r)=>{if(kind==='r')byId.set(r.id,r);return r.id??''};
  ctx.Buckets=class{add(){}flush(k){if(k===10) throw end;return []}};
  ctx.GB=class{constructor(){this.p=[]}add(){}put(){}tri(){}quad(){}box(){}slopedWall(){}cyl(){}};
  ctx.groundAttrs=g=>g.setAttribute('aRoad',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3),3));
  ctx.ribbon=(pl,w,y,road,road2,id,yfn,wfn,nOvr,asym)=>{
    const r=byId.get(id);
    if(r)emitted.push({r,pl,y0:y,yfn,road,road2,asym,wfn});
    return new THREE.BufferGeometry();
  };
  const hadWindow=globalThis.window!==undefined;
  if(!hadWindow)globalThis.window={};
  try { await assert.rejects(initRoads(ctx),e=>e===end); }
  finally { if(!hadWindow)delete globalThis.window; }
  ctx.ROADS=emitted;
  const {edges,canUseEdge}=await initTraffic(ctx,{graphOnly:true});
  function route(ids) {
    let possible=edges.filter(e=>e.r.id===ids[0]&&canUseEdge('car',e));
    for(const id of ids.slice(1)){
      possible=possible.flatMap(e=>e.out.filter(n=>n.r.id===id&&canUseEdge('car',n)));
      assert.ok(possible.length,'Missing drivable turn into '+id);
    }
    return possible;
  }
  route(['w1153134490','w462712295',MTA_DROP,'w368051222','w759852083']);
  route([MTA_DROP,'w453254606','w1221908136',MTA_PARK,'w1221908137','w462712296']);
  assert.ok(edges.every(e=>e.r.id!==MTA_WALK));
  assert.ok(!edges.some(e=>e.r.id===MTA_PARK&&e.rev));
  const ctxWalk=ctx.ROADS.find(r=>r.r.id===MTA_WALK);
  const crossing=ctx.ROADS.find(r=>r.r.id==='w1316224581');
  assert.deepEqual(ctxWalk.pl.p[0],crossing.pl.p[0]);
  const ring=decode(main.r[0]),cut=cutMtaPodium(ring);
  assert.ok(cut.length>0);
  let maxGap=Infinity;
  samples(MTA_WALK_PATH,(x,z)=>{
    assert.ok(!pointInRing(x,z,ring),'walk inside host: '+[x,z]);
    maxGap=Math.min(maxGap,distToRingBoundary(x,z,ring));
  });
  assert.ok(maxGap>=.45);
  const checkRoad=(x,z)=>assert.ok(!cut.some(([p])=>pointInRing(x,z,p)),'wall across private path at '+[x,z]);
  samples(MTA_PARK_PATH,checkRoad,1.7);
  samples(ctx.ROADS.find(rd=>rd.r.id===MTA_PARK).pl.p,checkRoad,1.55);
  const plan=mtaGroundPlan(ctx.ROADS,ring);
  assert.ok(plan.islands.length>=2);
  for(const {poly} of plan.islands)samples([...poly,poly[0]],(x,z)=>assert.ok(plan.free(x,z,.46)));
  assert.ok(plan.palms.length>=4);
  t.diagnostic('Separate live lanes; clear pedestrian wall and planting samples; '+plan.islands.length+' planted islands / '+plan.palms.length+' accepted palms');
});

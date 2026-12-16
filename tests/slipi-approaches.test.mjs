import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {initMath} from '../src/core/math.js';
import {initRoads} from '../src/world/roads.js';

import {initTraffic} from '../src/sim/traffic.js';

import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {createLateShrubIntake} from '../src/world/vegetation/late-shrub-intake.js';
import {SPATIAL_REGIONS} from '../src/core/world-streamer.js';
import {plantSlipiVerge} from '../src/world/landmarks/slipi-verges.js';
import {pointInRing,distToRingBoundary} from '../src/world/arch/tectonic-kernel.js';

// Capture the real ribbon arguments through the native zebra flush. Neither
// the test nor the implementation emits an extra driveway or asphalt ribbon.
const inBox=([x,z])=>x>-3260&&x<-2440&&z>1840&&z<2630;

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
  const rings = data.filter(r=>r.k==='b'&&r.r?.length&&decode(r.r[0]).some(inBox)).map(r=>decode(r.r[0]));
  ctx.OCC=rings;
  ctx.inBld = (x,z,pad)=>rings.some(r=>pointInRing(x,z,r)||distToRingBoundary(x,z,r)<pad);
  return {ctx,captured,zebra};
}

test('verges stream exactly once, after local parcel tree reservations',()=>{
  const ids=SPATIAL_REGIONS.flatMap(r=>r.tasks);
  assert.equal(ids.filter(id=>id==='slipiVerge').length,1);
  const zone=SPATIAL_REGIONS.find(r=>r.tasks.includes('slipiVerge'));
  assert.equal(zone.bundle,'south');
  assert.equal(zone.tasks[zone.tasks.indexOf('slipiVerge')-1],'dprSenayanPalmerahBlocks');
});

// Chainage at the exact projected crossing, not the nearest tessellation vertex.
function crossing(a,b) {
  for(let i=1;i<a.p.length;i++){
    const [x,z]=a.p[i-1],u=a.p[i][0]-x,v=a.p[i][1]-z;
    for(let j=1;j<b.p.length;j++){
      const [px,pz]=b.p[j-1],dx=b.p[j][0]-px,dz=b.p[j][1]-pz;
      const det=u*dz-v*dx;
      if(!det)continue;
      const t=((px-x)*dz-(pz-z)*dx)/det,s=((px-x)*v-(pz-z)*u)/det;
      if(t>=0&&t<=1&&s>=0&&s<=1)return a.c[i-1]+t*(a.c[i]-a.c[i-1]);
    }
  }
}
for(const file of ['world','world-canonical'])for(const lite of [false,true]){
  test('Pejompongan / Slipi: levels, merge, pedestrian priority + verges '+file+' lite='+lite,async()=>{
    const {ctx,captured,zebra}=await produce(file,lite);
    const map=new Map(captured.map(rd=>[rd.r.id,rd])),roads=[...map.values()];
    for(const id of ['w28799344','w28799347','w723926368','w1288609441','w514077531','w518966610']){
      const deck=map.get(id);
      for(const ids of [['w307011101'],['w320137099','w1120512642']]){
        const gaps=ids.flatMap(key=>{
          const floor=map.get(key),s=crossing(deck.pl,floor.pl);
          return s==null?[]:[deck.yfn(s)-floor.y0];
        });
        assert.ok(gaps.length&&Math.min(...gaps)>6.15,id+' over '+ids+': '+gaps);
      }
    }
    ctx.ROADS=roads;ctx.toXZ=()=>[0,0];ctx.RAILPL=[];ctx.CFG.hour=8;
    const {edges}=await initTraffic(ctx,{graphOnly:true});
    for(const [a,b] of [['w28799344','w557524216'],['w1288609441','w724843280'],
      ['w557524217','w28799347'],['w723089528','w723926368'],['w28229376','w557524217'],
      ['w514077531','w1220260102'],['w518966610','w514485761']]){
      assert.ok(edges.some(e=>e.r.id===a&&e.out.some(out=>out.r.id===b)),a+' -> '+b);
    }
    assert.ok(map.get('w28799344').road[2]&64);
    const arms=ctx.WORLD_ANCHORS.crosswalks.filter(v=>v.crossingArm);
    assert.equal(arms.filter(x=>x.unmarked).length,6);
    const dipo=arms.find(x=>x.crossingArm==='n13658928923');
    assert.equal(dipo.trafficHits[0].id,'w28229340');
    assert.ok(dipo.unmarked&&!dipo.sig);
    assert.equal(zebra.filter(([x,z])=>x> -3000&&x< -2600&&z>2150&&z<2280).length,6);
    for(const [id,signal] of [['w760400329',true],['w760400330',false]]){
      const v=arms.find(x=>x.crossingArm===id);
      assert.deepEqual(v.trafficHits.map(h=>h.id),['w28229175','w320137104']);
      assert.equal(!!v.sig,signal);
      assert.ok(v.L>24);
    }
    const link=arms.find(x=>x.crossingArm==='w1486028767');
    assert.deepEqual(link.trafficHits.map(h=>h.id),['w760401172','w320137101']);
    ctx.roadIntel=createRoadCorridorIndex(roads);
    const intake=createLateShrubIntake({cells:[],cfgs:[{key:'shrub'},{key:'shrubPucuk'}],cellSize:96});
    ctx.streetStreamer={enqueueShrubs:intake.enqueue};
    const inBld=ctx.inBld;
    ctx.inBld=null; // released at early hydration
    const {trees,shrubs}=plantSlipiVerge(ctx);
    assert.equal(intake.stats().curatedShrubs,shrubs.length);
    ctx.inBld=inBld;
    assert.ok(trees.length>=35&&shrubs.length>=200);
    for(const side of [-1,1])assert.ok(trees.some(([x,z])=>z>2250&&z<2350&&side*(x+2910)>0));
    const clear=(x,z)=>ctx.roadIntel.minGroundEdgeClearance(x,z,{driveOnly:false,maxDist:12});
    for(const [x,z,,,pad] of trees){
      assert.ok(pad>=.62&&clear(x,z)>=Math.max(1.9,pad)&&!ctx.inBld(x,z,1.9));
    }
    for(const [x,,z] of shrubs)assert.ok(clear(x,z)>=1.22&&!ctx.inBld(x,z,1.22));
  });
}

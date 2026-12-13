import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { initMath } from '../src/core/math.js';
import { initRoads } from '../src/world/roads.js';
import { prepareScbdLoop, openLoopKerb } from '../src/world/streetscape/scbd-loop.js';

import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { distToRingBoundary, pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { putScbdLoopEdges } from '../src/world/landmarks/scbd-loop-public.js';

async function verifyEdges(ctx,captured,data,decode,inside,t) {
  ctx.ROADS=captured;
  const index=ctx.roadIntel=createRoadCorridorIndex(captured);
  ctx.archSolidPBR=m=>m;
  await initLandmarkToolkit(ctx);
  const rings=data.filter(r=>r.k==='b'&&decode(r.r[0]).some(inside)).map(r=>decode(r.r[0]));
  const mats=Object.fromEntries(['steel','dark','stone','cream','blue','red','yellow','white'].map(k=>[k,k]));
  const boxes=[];
  const inBld=(x,z,p)=>boxes.some(([a,b,c,d])=>x>=a-p&&x<=b+p&&z>=c-p&&z<=d+p) ||
    rings.some(r=>pointInRing(x,z,r)||distToRingBoundary(x,z,r)<p);
  let triangles=0, roof=0, bay=0, refuge=0, cuts=0, hatch=0;
  ctx.LMK={put(m,g){
    const a=g.attributes.position;
    triangles+=(g.index?.count??a.count)/3;
    for(let i=0;i<a.count;i++) {
      const x=a.getX(i), y=a.getY(i), z=a.getZ(i);
      assert.ok(Number.isFinite(x+y+z));
      const paint=m==='yellow'||(m==='white'&&y<.6);
      const clr=index.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:5});
      assert.ok(paint?clr<0:clr>0,'road clearance '+[m,x,y,z,clr]);
      if (y>.9) assert.ok(!rings.some(r=>pointInRing(x,z,r)), 'structure entered wall');
    }
    const z=a.getZ(0);
    if (m==='cream') {roof++;assert.ok(z>4450&&z<4541);}
    if (m==='blue') {bay++;assert.ok(z>5008&&z<5025);}
    if (m==='red') {refuge++;assert.ok(z>5212.1&&z<5220);}
    if (m==='stone'&&a.count===6) cuts++;
    if (m==='yellow') hatch++;
    g.dispose();
  }};
  putScbdLoopEdges(ctx,1,mats,inBld,boxes);
  assert.equal(cuts,6);
  assert.equal(roof,2);
  assert.ok(bay>0&&refuge>0&&hatch===16);
  assert.ok(triangles<2500);
  t.diagnostic(JSON.stringify({cuts,triangles,hatch}));
  boxes.length=0;
  ctx.DX.stop={d:[[-4094,10032,'Existing stop']]};
  bay=0;
  putScbdLoopEdges(ctx,1,mats,inBld,boxes);
  assert.equal(bay,0,'native stop takes precedence');
}

test('kerb interpolation keeps existing driveway gaps and split points',()=>{
  const p=s=>[s,s,1,0,s];
  const rows=[p(0),p(4.2),p(8.4),null,p(14),p(18)];
  assert.equal(openLoopKerb(rows),rows);
  assert.deepEqual(openLoopKerb(rows,5),[p(0),p(3),null,null,p(7),p(8.4),null,p(14),p(18)]);
  assert.deepEqual(openLoopKerb([p(1),p(5)],3),[p(1),null,p(5)]);
});

for(const suffix of ['','-canonical']) test('SCBD loop: native crossing ribbons and turn hierarchy '+(suffix||'legacy'), async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q, decode=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const inside=([x,z])=>x>-2110&&x<-1910&&z>4380&&z<5370;
  const local=data.filter(r=>r.k==='r'&&!r.y&&decode(r.p).some(inside));
  const DX=Object.fromEntries(data.filter(r=>['sigMeta','xw','xwMeta','stop'].includes(r.k)).map(r=>[r.k,r]));
  const original=DX.xw, n=original.d.length;
  const ctx={Qd:q,pts2:decode,REC:{b:[],l:[],w:[],a:[],r:local},DX,SX0:-2600,SX1:-1650,SZ0:4200,SZ1:5600,
    loaderSet(){},tick0(){},scene:new THREE.Scene(),CFG:{},state:{},PICK:[],patch:m=>m,groundMat:k=>k,WORLD_ANCHORS:{crosswalks:[]}};
  initMath(ctx);
  const win=globalThis.window;
  globalThis.window={};
  const end=Symbol('zebra-flush'), captured=[], zebra=[];
  ctx.addFeat=(k,r)=>r.id??'';
  ctx.Buckets=class{add(){} flush(k){if(k===10)throw end; return []}};
  ctx.GB=class{};
  ctx.groundAttrs=g=>{g.setAttribute('aRoad',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3),3));return g};
  ctx.ribbon=(pl,w,y,road,rd2,id)=>{
    const r=local.find(r=>r.id===id);
    if(r)captured.push({r,pl,y0:y,flags:road[2]});
    if(w===3.2&&id===-1&&inside(pl.p[0]))zebra.push([pl.p[0],pl.p.at(-1),y]);
    return new THREE.BufferGeometry();
  };
  try {await assert.rejects(initRoads(ctx),err=>err===end)} finally {globalThis.window=win}
  assert.equal(original.d.length,n);
  assert.equal(DX.xw.d.length,n+4,'Equity plus three newly confirmed crossings');
  if (DX.xwMeta) assert.equal(DX.xwMeta.d.at(-1).i,n+3);
  const near=(x,z,p)=>Math.hypot(p[0]-x,p[1]-z)<12;
  const cross=ctx.WORLD_ANCHORS.crosswalks;
  for(const [x,z,runs] of [[-2037,4492,1],[-2045,5001,1],[-1962.5,5210.5,2],[-2051,4792,1],[-1964,5298.5,0],[-1980.5,5114.5,0]]) {
    const paths=cross.filter(a=>near(x,z,a.mid));
    assert.equal(paths.length,runs?1:0,'crossing ownership at '+x+','+z);
    if(runs)assert.equal(paths[0].kind,'osm');
    assert.equal(zebra.filter(([a])=>near(x,z,a)).length,runs);
  }
  assert.ok(zebra.every(([a,b,y])=>y>.455&&y<.48&&(a[1]<5200||b[0]<=-1964||a[0]>=-1961)));
  assert.equal(ctx.scbdLoop.cuts.size,4);
  for(const [id,flag] of ctx.scbdLoop.mute) {
    const rd=captured.find(d=>d.r.id===id);
    assert.ok(rd.flags&flag,id+' still has procedural zebra');
    assert.equal(rd.r.o,1);
  }
  assert.equal(prepareScbdLoop(DX,q,captured).added.size,0,'infill idempotent');
  assert.equal(prepareScbdLoop({},1,captured).added.size,0);
  assert.equal(prepareScbdLoop({},q,captured.filter(d=>d.r.id!=='w18565473')).added.size,2);
  assert.equal(prepareScbdLoop({sigMeta:{d:[{id:'other'}]}},q,captured).added.size,1);
  const reverse=DX.xw.d.map(a=>decode(a).reverse().flat().map(x=>x/q));
  assert.equal(prepareScbdLoop({xw:{d:reverse}},q,captured).added.size,0);
  await verifyEdges(ctx,captured,data,decode,inside,t);
  t.diagnostic(JSON.stringify({paths:ctx.scbdLoop.added.size,cuts:ctx.scbdLoop.cuts.size,ribbons:zebra.length-1}));
});


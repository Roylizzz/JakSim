import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { SCBD_SEMANGGI_CURATION as hosts } from '../src/world/landmarks/scbd-semanggi.js';
import { scbdPlantingScope } from '../src/world/landmarks/scbd-planting-batch.js';
import { northGateKit } from '../src/world/landmarks/scbd-north-gate.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';

for(const suffix of ['','-canonical']) test('SCBD north: IDX dual frontage, Equity decks, Niaga gallery and court '+suffix, async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const points=r=>Array.from({length:r.length/2},(_,i)=>[r[i*2]*q,r[i*2+1]*q]);
  const ctx={REC:{b:[]},state:{},WORLD_ANCHORS:{},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const ring=id=>ctx.orient([points(data.find(r=>r.id===id).r[0])])[0];
  const roads=data.filter(r=>r.k==='r'&&!r.y&&points(r.p).some(([x,z])=>x>-2490&&x<-1960&&z>4250&&z<4840))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,points(r.p),false))}));
  const streets=createRoadCorridorIndex(roads);
  const mat=Object.fromEntries('pale stone metal gloss graphite bronze clear charcoal warm white aqua lawn'.split(' ').map(s=>[s,s]));
  const shrubs=[], signs=[], pads=[], levels=[];
  const keys=[];
  ctx.streetStreamer={enqueueShrubs:(key,group)=>{keys.push(key);shrubs.push(...group);}};
  let phase,triangles=0,mg=Infinity,bad=[],top=0;
  const measure=(x,z)=>{
    const d=streets.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:12});
    if(d<mg) {mg=d;bad=[x,z,d]}
  };
  const annex=ring('w122159872'),podium=ring('w1244589743'),shaft=ring('w227442906');
  ctx.LMK={put(m,g,fid){
    assert.equal(fid,375);
    assert.ok(m);
    const p=g.attributes.position;
    assert.ok(p.array.every(Number.isFinite));
    triangles+=(g.index?.count??p.count)/3;
    g.computeBoundingBox();
    const {min,max}=g.boundingBox;
    top=Math.max(top,max.y);
    if(phase==='equity'&&m==='metal'&&max.x-min.x>47&&Math.abs(max.y-min.y-.58)<.01) levels.push(min.y);
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
      if(y<4.7) measure(x,z);
      if(phase==='annex' && m==='lawn') assert.ok(pointInRing(x,z,annex),'unsupported court');
      if(phase==='equity'&&y>19) {
        assert.ok(pointInRing(x,z,podium),'overhang outside Equity '+[x,z]);
        assert.ok(!pointInRing(x,z,shaft),'parking overlaps office '+[x,z]);
        if (min.z<4745.9) {
          const v=-(x+2108.7)*Math.sin(.03)+(z-4764.2)*Math.cos(.03);
          assert.ok(v>=-19.10,'deck passes shaft tangent '+v);
        }
      }
    }
    g.dispose();
  }};
  const north=scbdPlantingScope(ctx,'scbd-north-gate');
  const kit=northGateKit(north.ctx,mat,(f,u,v,y,d,s,h,t,mat,id)=>{assert.equal(id,375);signs.push([s,-f.v[0],-f.v[1]]);},(...args)=>pads.push(args));
  let front;
  for (const [key,id] of Object.entries({exchange:'w228375370',equity:'w1244589743',annex:'w122159872',niaga:'w521807756'})) {
    assert.ok(hosts[id].own);
    top=0;mg=Infinity;bad=[];phase=key;
    const f=kit[key](375);
    if(key==='exchange') front=f;
    if(key!=='exchange') assert.ok(Math.abs(hosts[id].h-top)<.03,key+' height '+top);
    if (Number.isFinite(mg)) t.diagnostic(key+' nearest lane '+mg.toFixed(2)+'m');
    assert.ok(mg>1.5,key+' intrudes on access '+bad);
  }
  assert.ok(front.v[0]>.5 && front.v[1]>.8);
  assert.ok(!pointInRing(...front.P(0,-3.6),ring('w228375370')),'portal buried inside block');
  assert.deepEqual(levels,[5.25,8.25,11.25,14.25,17.25,20.25,23.25,26.25]);
  assert.equal(pads.length,1);
  assert.ok(pointInRing(pads[0][0],pads[0][1],ring('w521807756')));
  assert.ok(signs.some(([s,x])=>s==='EXCELSO' && x<-.95));
  assert.ok(signs.some(([s,x])=>s==='WAKI' && x>.95));
  assert.equal(ctx.state.EXTRA_TREES.filter(t=>t[2]==='palem').length,4);
  assert.equal(shrubs.length,0);
  north.flush();
  assert.deepEqual(keys,['scbd-north-gate-0']);
  assert.equal(shrubs.length,126);
  mg=Infinity;
  for(const [x,z,,,,,y] of ctx.state.EXTRA_TREES) {
    if(y>18) assert.ok(pointInRing(x,z,annex));
    else measure(x,z);
  }
  // EV island phase and the front court have separate material owners.
  for(const [f,u,v,w,d] of [[ctx.LK.frame(-2078.2,4759.5,-1.54),0,0,11.8,5.6],[front,0,-9.5,4.7,7]])
    for(const i of [-1,0,1]) for(const j of [-1,0,1]) measure(...f.P(u+w*i*.5,v+d*j*.5));
  assert.ok(mg>.5,'planting or forecourt reserve '+bad);
  t.diagnostic(triangles+' batched triangles');
  assert.ok(triangles<8500);
});

test('independent planting groups survive a stream yield and keep the 256-row boundary',async()=>{
  const calls=[];
  const ctx={streetStreamer:{enqueueShrubs(key,rows){calls.push([key,rows.length]);}}};
  const a=scbdPlantingScope(ctx,'scbd-north-gate');
  const b=scbdPlantingScope(ctx,'scbd-lot10-11');
  const row=[-1998,.18,4430,.2,.7,.7,.65,.1,.3,.1,'shrub'];
  const plant=(bank,n)=>bank.ctx.streetStreamer.enqueueShrubs('bed',Array(n).fill(row));
  plant(a,126);
  plant(b,4);
  await Promise.resolve();
  ctx.streetStreamer.enqueueShrubs('other-stage',[row]);
  for(const n of [12,45,26,54]) plant(b,n);
  b.flush();
  b.flush();
  a.flush();
  const c=scbdPlantingScope(ctx,'third');
  plant(c,200);
  plant(c,57);
  c.flush();
  assert.deepEqual(calls,[['other-stage',1],['scbd-lot10-11-0',141],['scbd-north-gate-0',126],['third-0',256],['third-1',1]]);
});

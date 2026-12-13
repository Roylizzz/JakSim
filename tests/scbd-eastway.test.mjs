import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { prepareEastway, eastwayProfile, eastwaySlipSide } from '../src/world/streetscape/scbd-eastway.js';
import * as THREE from 'three';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { initRoads, solidCenterPaint } from '../src/world/roads.js';
import { initScbdUnderpass } from '../src/world/landmarks/scbd-underpass.js';

// Same height quantization as traffic.js.
const node = ([x,z],y) => [Math.round(2*x),Math.round(2*z),Math.round(y/3.2)];
for (const suffix of ['','-canonical']) test('Eastway: single grade-separated passage ' + (suffix||'legacy'), async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q, decode=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const ways=data.filter(r=>r.k==='r'), ctx={Qd:q,pts2:decode,REC:{b:[]},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const plan=prepareEastway(ways,q);
  assert.equal(plan.size,suffix?4:3);
  assert.equal(prepareEastway(ways,q).size,plan.size);
  assert.equal(ways.filter(r=>r.id==='syn_scbd_up_tunnel').length,suffix?0:1);
  const byId=new Map(ways.map(r=>[r.id,r]));
  const chain=['w1109088785',...(suffix?['w759491855','w28197464']:['syn_scbd_up_tunnel']),'w28197468'];
  // Execute production bridge classification, smoothing, elevation and
  // sidewalk dedupe on an atlas slice. Stop at the first renderer upload.
  const local=ways.filter(r=>r.id!=='syn_scbd_up_tunnel' &&
    decode(r.p).some(([x,z])=>x>-2300&&x<-1650&&z>4550&&z<4750));
  const prep={Qd:q,pts2:decode,REC:{b:[],l:[],w:[],a:[],r:local},DX:{},SX0:-2300,SX1:-1650,
    SZ0:4550,SZ1:4750,loaderSet(){},tick0(){},scene:new THREE.Scene(),CFG:{},state:{},
    PICK:[],patch:m=>m,groundMat:()=>new THREE.MeshStandardMaterial()};
  initMath(prep);
  const done = new Error('road upload'), built=new Map(), slip=new Map(), walks=new Map(), surface=[];
  prep.addFeat=(k,r)=>r.id;
  prep.Buckets=class{add(){} flush(){throw done}};
  prep.GB=class{add(){} put(){}};
  prep.ribbon=(pl,w,y0,road,road2,id,yfn,wfn,nOvr,asym)=>{
    const r=local.find(r=>r.id===id);
    if (r && !r.y && !r.underpass) surface.push({r,pl,y0});
    if (r?.n==='Jl. Underpass SCBD') {
      const {role}=plan.get(id);
      assert.ok(!r.y || r.y<0,'the bridge solver must not elevate tunnel records');
      assert.ok(pl.c.every(s=>Number.isFinite(yfn(s))),'unmodified breakpoints');
      built.set(id,{r,pl,y0,...eastwayProfile(role,pl,y0),yfn});
    }
    if (r && eastwaySlipSide.has(id)) slip.set(pl,id);
    if (id===-1 && slip.has(pl)) walks.set(slip.get(pl),asym);
    return new THREE.BufferGeometry();
  };
  const previous=globalThis.window;
  globalThis.window={};
  try { await assert.rejects(initRoads(prep), err=>err===done); }
  finally { if (previous===undefined) delete globalThis.window; else globalThis.window=previous; }
  assert.deepEqual([...built.keys()].sort(),[...chain].sort());
  const idx=createRoadCorridorIndex(surface);
  const sections = ctx.SCBD_UP_DATA={};
  let last, samples=[];
  for (const id of chain) {
    const rd=built.get(id), {r,pl}=rd;
    assert.equal(r.o,1); assert.equal(r.ln,2);
    sections[plan.get(id).role]=rd;
    if (last) {
      assert.deepEqual(node(last.pl.p.at(-1),last.yfn(last.pl.L)),node(pl.p[0],rd.yfn(0)));
      assert.ok(Math.abs(last.yfn(last.pl.L)-rd.yfn(0))<1e-6);
    }
    last=rd;
    for(let i=0;i<pl.L;i+=0.5) samples.push([...pl.at(i).slice(0,2),rd.yfn(i)]);
  }
  assert.equal(solidCenterPaint(sections.west.r),0);
  assert.equal(solidCenterPaint(sections.east.r),1);
  assert.ok(samples.every(([x,z,y])=>Number.isFinite(y)&&y>=-4.601&&y<=0.445));
  for(const x of [-2049,-1870.5]) {
    const at=samples.filter(p=>Math.abs(p[0]-x)<0.25);
    assert.equal(at.length,1,'one bore underneath each junction');
    assert.notDeepEqual(node(at[0],at[0][2]),node(at[0],0.44));
    assert.equal(at[0][2],-4.6);
  }
  for(const [id,side] of eastwaySlipSide) {
    const r=byId.get(id), pl=new ctx.PL(decode(r.p));
    const [x,z,tx]=pl.at(pl.L/2);
    const edges=walks.get(id);
    const [outside,inside]=side===1?edges:[edges[1],edges[0]];
    assert.ok(Math.max(...outside)>r.w/2+2 && Math.max(...inside)<r.w/2+0.01);
    assert.ok(tx>0 && (side===1 ? z<4664 : z>4664),'outside only '+id);
  }
  const portals=[sections.west.pl.at(sections.west.to),sections.east.pl.at(sections.east.from)];
  assert.equal(portals[0][0],-2071);
  assert.equal(portals[1][0],-1845.5);
  const signs=[],obstructions=[];
  let shrubs=0, painted=0;
  ctx.archSolidPBR=(material,id)=>id;
  ctx.streetStreamer={enqueueShrubs(key,rows) {
    for(const [x,,z] of rows) {
      assert.ok(idx.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:10})>0.75);
      shrubs++;
    }
  }};
  ctx.mkArchSign=(w,h,k)=>k;
  ctx.putArchSign=(k,w,h,fr,du,dv,y,rot)=>signs.push({k,du,dv,y,rot,x:fr.cx});
  ctx.addFeat=()=>1;
  let tris=0;
  ctx.LMK={put(m,g) {
    tris+=(g.index?.count??g.attributes.position.count)/3;
    if(m==='scbdYelM') {
      const p=g.attributes.position;
      for(let i=0;i<p.count;i++) {
        assert.ok(idx.minGroundEdgeClearance(p.getX(i),p.getZ(i),{driveOnly:true,maxDist:8})<-0.1);
        painted++;
      }
    }
    g.computeBoundingBox();
    const {min,max}=g.boundingBox;
    for(const [x,z] of portals) {
      if (min.x<=x+1.8 && max.x>=x-1.8 && min.z<z+2.85 && max.z>z-2.85 &&
          min.y< -0.60 && max.y> -4.55) obstructions.push([min.toArray(),max.toArray()]);
    }
    g.dispose();
  }};
  initScbdUnderpass(ctx,{});
  assert.deepEqual(obstructions,[],'apertures must be clear, not black walls');
  assert.ok(signs.every(v=>v.x===-2071 && v.rot===-Math.PI/2));
  assert.deepEqual(signs.filter(v=>v.k.startsWith('eastwayLane')).map(v=>v.dv),[-1.7,1.7]);
  assert.equal(shrubs,14);
  assert.ok(tris>1000 && painted>100);
  t.diagnostic(JSON.stringify({chain,portals,tris,signs:signs.length,shrubs,painted}));
  if(suffix) {
    const partial=ways.filter(r=>r.id!=='w28197464');
    assert.equal(prepareEastway(partial,q).size,0);
    assert.ok(!partial.some(r=>r.id==='syn_scbd_up_tunnel'));
  }
});


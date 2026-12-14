import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { initScbdSemanggi } from '../src/world/landmarks/scbd-semanggi.js';
import { connectTwinDeck } from '../src/world/landmarks/district8-west.js';

import { scbdPlantingMask } from '../src/world/vegetation/scbd-planting-mask.js';

const treasury='w513330873', prosperity='w498714774', revenue='w513330872';
const office='w513330876', a='w513330874', b='w513330875', twin='w513330880', other='w513330878';
for (const suffix of ['','-canonical']) test('Senopati garage, paired podium bridges and private pool '+(suffix||'default'),async t=>{
  const hosts=new Map(), shrubs=[];
  const ctx={ROADS:[],renderer:{capabilities:{getMaxAnisotropy:()=>1}},REC:{b:[],p:[]}, patch:m=>m, archSolidPBR:m=>m, archGlassPBR:m=>m, state:{}, WORLD_ANCHORS:{}, BID:new Map(),
    addDet:(id,fn)=>hosts.set(id,fn), addFeat:()=>{}, streetStreamer:{enqueueShrubs:(k,rows)=>shrubs.push(...rows)}};
  initMath(ctx); await initLandmarkToolkit(ctx);
  Object.assign(ctx,{box:ctx.LK.box,ext:ctx.LK.ext,cyl:ctx.LK.cyl});
  for(const k of ['spbuYel','matCoolGrey','matDarkCharc','matWhiteClean','matLeafL','matLeafD','matCourtGreen','matCourtBlue','matSolar','matAndesite','matCyanGlass','w1Pool','w1Bronze','woodLM','w1Champ','w1PO']) ctx[k] ??= new THREE.MeshStandardMaterial();
  globalThis.window={};t.after(()=>delete globalThis.window);
  const paint=new Proxy({measureText:()=>({width:40})},{get:(o,k)=>o[k]??(()=>paint)});
  const saved=globalThis.document, image=globalThis.Image;
  globalThis.Image=class {};
  t.after(()=>{ if(image) globalThis.Image=image; else delete globalThis.Image; });
  globalThis.document={createElement:()=>({getContext:()=>paint})};
  t.after(()=>{ if(saved) globalThis.document=saved; else delete globalThis.document; });
  ctx.addDet=(id,fn)=>hosts.set(id,fn);
  ctx.addFeat=()=>{};
  const raw=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=raw[0].q;
  const decode=flat=>Array.from({length:flat.length/2},(_,i)=>[flat[2*i]*q,flat[2*i+1]*q]);
  const near=pts=>pts.some(([x,z])=>x>-2500&&x<-2140&&z>4750&&z<5160);
  const roads=raw.filter(r=>r.k==='r'&&!r.y&&near(decode(r.p)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  const intel=createRoadCorridorIndex(roads);
  const walls=new Map(raw.filter(r=>r.k==='b'&&near(decode(r.r[0]))).map(r=>[r.id,ctx.orient([decode(r.r[0])])[0]]));
  const hits=new Set(), stats={}, meshes=[], waters=new Set();
  let drive=Infinity, triangles=0, owner, worst;
  const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  ctx.LMK.put=(mat,g,fid)=>{
    if(!owner) return;
    assert.ok(mat,'missing material '+owner);
    const p=g.attributes.position;
    assert.ok(p.count && p.array.every(Number.isFinite));
    triangles+=(g.index?.count??p.count)/3;
    if(mat===ctx.w1Pool) waters.add(owner);
    if([a,b,office,twin].includes(owner)) meshes.push(new THREE.Mesh(g,material));
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
      if(y<4.3) {
        const d=intel.minGroundEdgeClearance(x,z,{maxDist:4});
        if(d<drive) { drive=d; worst=[owner,x,z,y,d]; }
      }
      for(const [id,rg] of walls) if(id!==owner && !(owner===a && id===b) && !(owner===twin&&id===other) && pointInRing(x,z,rg)) hits.add(owner+'->'+id);
    }
  };
  // Register real building callbacks, stopping at the next landmark group.
  const ready=Symbol();
  ctx.yieldStreamSlice=()=>{ if(hosts.has(office)) throw ready; };
  try { await initScbdSemanggi(ctx); } catch(error) { if(error!==ready) throw error; }
  for(const id of [office,a,b,treasury,prosperity,revenue]){
    owner=id;
    const ring=walls.get(id),[cx,cz]=ctx.centroid(ring), before=triangles;
    hosts.get(id)({fid:id,cx,cz,ring});
    stats[id]=triangles-before;
  }
  const west=ctx.LK.frame(-2442,5089,.248), f=ctx.LK.frame(-2252,5080,.20);
  owner=twin;
  connectTwinDeck(ctx,twin,f,14.67,{glass:'glass',steel:'steel',stone:'stone'});
  assert.ok(drive>.08,JSON.stringify(worst));
  assert.deepEqual([...hits],[]);
  assert.deepEqual([...waters],[a,revenue]); // no Office pool
  assert.ok(triangles<27000,JSON.stringify(stats));
  assert.ok(shrubs.length>50 && shrubs.every(row=>row.at(-1)==='shrubPucuk'));
  const roofTrees=ctx.state.EXTRA_TREES.filter(t=>t[6]>15 && t[0]<-2320);
  assert.ok(roofTrees.length>=10);
  const ray=new THREE.Raycaster();
  const down=(frame,u,v,h,depth)=>{
    ray.set(new THREE.Vector3(...frame.P3(u,v,h)),new THREE.Vector3(0,-1,0));
    ray.far=depth;
    return ray.intersectObjects(meshes,false)[0]?.point.y;
  };
  for(const u of [49.24,54.33]) for(const du of [-1.32,0,1.32]) for(let v=-8;v<=1;v+=.5) {
    assert.equal(down(west,u+du,v,4.2,4.1),undefined,'garage mouth');
  }
  const mask=scbdPlantingMask({REC:{a:[]}});
  for(const [u,v] of [[51.8,-85.3],[59.5,-95.6],[63.4,-77.6],[66.1,-70.3],[35.7,-82],[32,-88.1]]) {
    assert.ok(mask.owns(...west.P(u,v)),'no ground scatter in custom podium or island');
  }
  for(const [u,v] of [[17,-112],[-6,-96],[95,7]]) assert.ok(!mask.owns(...west.P(u,v)),'keep public verges');
  const height=(u,v,ref,from)=>assert.ok(Math.abs(down(west,u,v,from,7)-ref)<.012,'surface at '+[u,v]);
  // Compare the actual surfaced geometry, not source strings or host IDs.
  height(65,-87,16.835,18);
  height(58.15,-89,16.835,18);
  height(58.15,-86.24,16.97,18);
  height(57.69,-95.56,19.343,20);
  height(57.69,-98.87,19.343,20);
  height(33,-86.4,.19,6);
  height(33,-100,7.43,12);
  height(-4.67,-33.3,8.45,11);
  for(const [u,v] of [[33,-100],[-4.67,-33.3]]) assert.equal(down(west,u,v,4.3,4.28),undefined,'drive access');
  const walk=(frame,u,v,y)=>assert.ok(Math.abs(down(frame,u,v,y+1.6,1.8)-y)<.016,'walk blocked at '+[u,v]);
  for(const du of [-1,0,1]){
    for(let v=-105.5;v<=-71.4;v+=.5) walk(west,52.4+du,v,16.45);
    for(let u=52.4;u<74.9;u+=.5) walk(west,u,-71.4+du,16.45);
    for(const s of [-1,1]) for(let v=6.56;v<(s<0?12.2:10.3);v+=.25)
      walk(f,5+du,s*v,14.67);
  }
  t.diagnostic(JSON.stringify({stats,triangles,drive,shrubs:shrubs.length}));
  for(const mesh of meshes) mesh.geometry.dispose();
  material.dispose();
});

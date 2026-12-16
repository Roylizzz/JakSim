import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { THAMRIN_CORRIDOR_CURATION as sites } from '../src/world/landmarks/thamrin-corridor.js';
import { THAMRIN_CFD_SHOWCASE_CURATION as cfd } from '../src/world/landmarks/thamrin-cfd-showcase.js';
import { ANNEX_BRIDGE, BANK_ATRIUM, buildBankIndex, buildPullmanAnnex, buildPullmanRearParking } from '../src/world/landmarks/pullman-rear-26.js';

const m=Object.fromEntries('stone black white metal grey blue letters roofGreen sand dark glass lettersWhite paver paint wheelstop soil'.split(' ').map(k=>[k,k]));
for(const suffix of ['', '-canonical'])test('Pullman rear: distinct Bank Index, Annex, covered second-floor link and flowed rear parking '+suffix, async t=>{
  const a=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=a[0].q;
  const points=r=>Array.from({length:r.length/2},(_,i)=>[r[2*i]*q,r[2*i+1]*q]);
  const ctx={REC:{b:[]},state:{}, WORLD_ANCHORS:{},patch:m=>m };
  initMath(ctx);await initLandmarkToolkit(ctx);
  const localRoads=a.filter(r=>r.k==='r'&&!r.y&&points(r.p).some(([x,z])=>x>-492&&x< -250&&z>895&&z<1170))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,points(r.p),false))}));
  ctx.roadIntel=createRoadCorridorIndex(localRoads);
  for(const id of ['w121870887','w452675873','w121870884','w974945518','w974945517','w974945519','w1384554832'])assert.ok(localRoads.some(({r})=>r.id===id),id);
  const margins=(x,z)=>ctx.roadIntel.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:18});
  const get=id=>({fid:853,ring:ctx.orient([points(a.find(r=>r.id===id).r[0])])[0]});
  const bank=get('w120691348'), annex=get('w122140788'), site=get('w203858825');
  assert.match(sites.w120691348.n,/Plaza Bank Index/);
  assert.doesNotMatch(sites.w120691255.n,/Permata|Bank Index/);
  assert.match(sites.w122140788.t,/parking/);
  assert.equal(cfd.w122140788,undefined);
  const part=[];
  const getvertices=(g)=>Array.from({length:g.attributes.position.count},(_,i)=>[g.attributes.position.getX(i),g.attributes.position.getY(i),g.attributes.position.getZ(i)]);
  ctx.LMK={put:(mat,g,fid,meta)=>{
    assert.ok(mat);
    assert.equal(fid,853);
    g.computeBoundingBox();
    part.push({mat,box:g.boundingBox.clone(),role:meta?.role,xyz:getvertices(g)});
    g.dispose();
  }};
  buildBankIndex(ctx,bank,m);
  const cap=part.find(g=>g.role==='atrium-cover');
  assert.equal(part.filter(g=>g.role==='atrium-cover').length,1);
  assert.ok(Math.abs(cap.box.max.y-BANK_ATRIUM.h)<.001);
  assert.ok(cap.xyz.filter(([x,y,z])=>!pointInRing(x,z,bank.ring)).length===0,'atrium cover clips roof edge');
  const broad=part.filter(g=>g.role==='glazing-joint');
  assert.ok(broad.length>100);
  assert.ok(part.some(g=>g.role==='canopy-fascia'&&g.box.max.y<4.3));
  assert.ok(part.filter(g=>!g.role&&g.box.min.y>42).length>=8,'raised BANK INDEX crown sign');
  for(const face of part.filter(g=>g.role==='ground-floor'||g.role==='threshold')){
    for(const [x,,z] of face.xyz)assert.ok(margins(x,z)>.1,'bank front in traffic');
  }
  part.length=0;
  buildPullmanAnnex(ctx,annex,m);
  const bridge=part.find(g=>g.role==='link-deck');
  assert.ok(Math.abs(bridge.box.max.y-ANNEX_BRIDGE.y)<.001);
  assert.ok(bridge.box.min.y>5,'service lane headroom');
  const hotel=get('w120691230');
  assert.ok(pointInRing(ANNEX_BRIDGE.left,ANNEX_BRIDGE.z,hotel.ring),'left end touches Pullman');
  assert.ok(pointInRing(ANNEX_BRIDGE.right,ANNEX_BRIDGE.z,annex.ring),'right end touches Annex');
  assert.ok(part.filter(g=>g.role==='standing-seam').length>=20);
  assert.ok(part.every(g=>g.role?.startsWith('link')||g.box.max.y<46));
  part.length=0;
  buildPullmanRearParking(ctx,site,m);
  const cars=ctx.WORLD_ANCHORS.parkedVehicles;
  t.diagnostic(JSON.stringify({doors:[bridge.box.min.x,bridge.box.max.x],cars:cars?.length,trees:ctx.state.EXTRA_TREES?.length,parts:part.length}));
  assert.ok(cars.length>=16 && cars.length<=40);
  assert.ok(ctx.state.EXTRA_TREES.length>=2 && ctx.state.EXTRA_TREES.length<=5);
  for(const [x,z] of ctx.state.EXTRA_TREES){
    assert.ok(margins(x,z)>1.85,'trunk in service lane');
    assert.ok(!ctx.CUSTOM_NO_TREE_RECTS.some(([l,r,n,s])=>x>l&&x<r&&z>n&&z<s),'tree rejected by parking exclusion');
  }
  for(const {x,z,y} of cars){
    assert.ok(pointInRing(x,z,site.ring)&&margins(x,z)>2.55&&Math.abs(y-.058)<.001,'ground bay bounds');
  }
  const paint=new Set();
  for(const g of part.filter(g=>g.role!=='parking-apron')){
    for(const [x,,z] of g.xyz){
      assert.ok(pointInRing(x,z,site.ring),'rear parking: geometry outside plot');
      assert.ok(margins(x,z)>0,'rear parking: paint or bed in drivable aisle');
    }
    if (g.role==='stall') {
      const key=[g.box.min.x,g.box.min.z].join();
      assert.ok(!paint.has(key),'overdraw from duplicated divider');
      paint.add(key);
    }
  }
});

test('Pullman’s customized rear apron has one parking population owner', () => {
  const own=readFileSync(new URL('../src/world/landmarks/thamrin-cfd-showcase.js',import.meta.url),'utf8');
  const gen=readFileSync(new URL('../src/world/streetscape/street-furniture.js',import.meta.url),'utf8');
  assert.match(own,/find\(p=>p.id==='w203858825'\)/);
  assert.doesNotMatch(own,/fillParkingLot\(-368, -333/);
  assert.match(gen,/lot.id==='w203858825'\) continue/);
});

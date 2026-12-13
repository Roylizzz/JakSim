import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { GAMBIR_CIVIC_CURATION as claims, initGambirCivicFrontage } from '../src/world/landmarks/gambir-civic-frontage.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';

const read = path => JSON.parse(gunzipSync(readFileSync(new URL('../public/'+path+'.json.gz',import.meta.url))));
const points = (r,q) => Array.from({length:r.length/2},(_,i)=>[r[i*2]*q,r[i*2+1]*q]);

test('Gambir: tenant points are inside the named host and not assigned to the opposite block',()=>{
  const data=read('data/jakpus-canonical');
  const poi=data.find(r=>r.k==='poi').d;
  for (const [nid,bid] of [['n6251586088','w501954790'],['n14320254101','w501954791'],['n14320257601','w501954794']]) {
    const p=poi.find(n=>n.id===nid);
    const host=data.find(r=>r.id===bid);
    assert.ok(pointInRing(p.qx,p.qz,points(host.r[0],1)),bid);
    assert.ok(p.n.startsWith(claims[bid].n),bid);
  }
});

for(const suffix of ['', '-canonical']) test('Gambir: south street, civic block and back lane '+suffix,async()=>{
  const ctx={REC:{b:[]},state:{},WORLD_ANCHORS:{},patch:m=>m,archSolidPBR:(_,k)=>k,archGlassPBR:(_,k)=>k};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  for(const key of ['matTerra','matAndesite','goldM','spbuYel','spbuRed']) ctx[key]=key;
  const data=read('compiled/world'+suffix), q=data[0].q;
  const near=pts=>pts.some(([x,z])=>x>-993&&x<-806&&z>-1490&&z<-1320);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&near(points(r.p,q)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,points(r.p,q),false))}));
  const corridor=createRoadCorridorIndex(roads);
  const buildings=new Map(data.filter(r=>r.k==='b'&&near(points(r.r[0],q))).map(r=>[r.id,points(r.r[0],q)]));
  const seen=new Set();
  let triangles=0,placements=[];
  ctx.streetStreamer={enqueueShrubs:(id,rows)=>placements.push(...rows.map(([x,y,z])=>[x,z]))};
  ctx.LMK={};
  ctx.addDet=(id,build)=>{
    assert.ok(!seen.has(id)&&claims[id]?.own,id);
    seen.add(id);
    const ring=ctx.orient([buildings.get(id)])[0];
    const others=[...buildings.entries()].filter(([other])=>other!==id);
    let high=0,clear=Infinity,glyphs=0,green=0,violations=new Set();
    ctx.LMK.put=(m,g,fid)=>{
      assert.equal(fid,id);
      assert.ok(m);
      const p=g.attributes.position;
      assert.ok(p.array.every(Number.isFinite));
      triangles+=(g.index?.count??p.count)/3;
      if(g.type==='ExtrudeGeometry'&&g.parameters?.options?.depth>0&&g.parameters.options.depth<.2) glyphs++;
      if(m==='gambirClinic') green++;
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
        high=Math.max(high,y);
        clear=Math.min(clear,corridor.minGroundEdgeClearance(x,z,{maxDist:4}));
        for(const [other,r] of others) if(pointInRing(x,z,r)) violations.add(other);
      }
      g.dispose();
    };
    build({fid:id,ring});
    assert.deepEqual([...violations],[],id+' encroaches: '+[...violations]);
    assert.ok(clear>.03,id+' asphalt clearance '+clear);
    assert.ok(Math.abs(high-claims[id].h)<.055,id+' top '+high);
    if(id==='w496643323') assert.ok(green>=5);
    if(['w334811233','w501954790','w501954791','w501954794','w501954792'].includes(id)) assert.ok(glyphs>=6,id+' missing channel letters');
  };
  initGambirCivicFrontage(ctx);
  assert.equal(seen.size,12);
  assert.equal(seen.size,Object.keys(claims).length);
  assert.ok(ctx.WORLD_ANCHORS.parkedVehicles.length>=6);
  assert.ok(placements.length>=16);
  assert.ok(ctx.CUSTOM_STERILE_RECTS.length>=3);
  for(const [x,z] of [...placements,...ctx.WORLD_ANCHORS.parkedVehicles.map(p=>[p.x,p.z])]) {
    assert.ok(corridor.minGroundEdgeClearance(x,z,{maxDist:8})>.5);
    assert.ok(![...buildings.values()].some(r=>pointInRing(x,z,r)));
  }
  assert.ok(triangles<24000,triangles);
});

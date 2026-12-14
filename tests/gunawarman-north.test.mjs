import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { buildGunawarmanNorth } from '../src/world/landmarks/gunawarman-north.js';
import { GUNAWARMAN_NORTH_CURATION as hosts } from '../src/world/landmarks/gunawarman-north-plan.js';
import { GUNAWARMAN_PIN_EVIDENCE as pins } from '../src/data/place-pins.js';

const materials=Object.fromEntries('trim concrete cream stone dark glass wood brick teak tile bronze silver slate soil glow'.split(' ').map(k=>[k,k]));

test('Gunawarman names honor map conflicts and distinguish former tenants',()=>{
  assert.equal(Object.keys(hosts).length,13);
  for(const id of ['w124080273','w124075529','w528351538']) for(const name of pins[id]) assert.ok(hosts[id].n.includes(name),name);
  assert.doesNotMatch(Object.values(hosts).map(h=>h.n).join(' '),/Sofia|Fujin|Eternel|Djournal/i);
  assert.equal(hosts.w124075544.n,'Houma Jakarta / Cantinero');
  assert.match(hosts.w124075544.note,/lantai dua.*lantai bawah tanah/i);
  assert.ok(pins.w528351519.includes(hosts.w528351519.n));
  assert.doesNotMatch(hosts.w528351519.n,/Kilo|ROSÉ/i);
  assert.ok(!hosts.w124080185&&!hosts.w123696162);
});

for(const atlas of ['world','world-canonical']) test('Gunawarman north, kerb to door and adjacent roofs: '+atlas,async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const xy=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const near=pts=>pts.some(([x,z])=>x>-2300&&x<-2110&&z>5200&&z<5850);
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&near(xy(r.p)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,xy(r.p),false))}));
  const intel=createRoadCorridorIndex(roads);
  const contexts=[];
  ctx.roadIntel=intel;
  ctx.onGunawarmanContext=plan=>contexts.push(plan);
  const gap=(x,z)=>intel.minGroundEdgeClearance(x,z,{maxDist:35});
  const buildings=new Map(data.filter(r=>r.k==='b'&&near(xy(r.r[0]))).map(r=>[r.id,ctx.orient(r.r.map(xy))[0]]));
  const original=structuredClone(buildings);
  const claimed=new Set(), signs=new Set(), conflicts=new Set(), aprons=[],walks=[],plants=[];
  let triangles=0,roadGap=Infinity;
  ctx.streetStreamer={enqueueShrubs:(k,rows)=>plants.push(...rows)};
  ctx.LMK={};
  ctx.addDet=(id,emit)=>{
    assert.ok(hosts[id]?.own&&buildings.has(id)&&!claimed.has(id),id);
    claimed.add(id);
    const fid=claimed.size,ring=buildings.get(id);
    const neighbours=[...buildings].filter(([other])=>id!==other);
    let hi=-Infinity,lo=Infinity,clear=Infinity;
    ctx.LMK.put=(mat,g,owner)=>{
      assert.equal(owner,fid);
      assert.ok(mat,id);
      const p=g.attributes.position;
      assert.ok(p.array.every(Number.isFinite));
      triangles+=(g.index?.count??p.count)/3;
      if(Math.abs(g.parameters?.options?.depth-.103)<1e-6) signs.add(id);
      if(mat==='concrete'&&g.type==='ExtrudeGeometry'&&Math.abs(g.parameters.options.depth-.71)<1e-6)
        aprons.push([id,g.parameters.shapes.getPoints().map(pt=>[pt.x,-pt.y])]);
      if(g.type==='ExtrudeGeometry'&&Math.abs(g.parameters.options.depth-.027)<1e-6)
        walks.push([id,g.parameters.shapes.getPoints().map(pt=>[pt.x,-pt.y])]);
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        lo=Math.min(lo,y); hi=Math.max(hi,y); clear=Math.min(clear,gap(x,z));
        for(const [other,r] of neighbours) if(pointInRing(x,z,r)) conflicts.add(id+' over '+other);
      }
      g.dispose();
    };
    emit({fid,ring});
    assert.ok(Math.abs(lo+.15)<.005&&Math.abs(hi-hosts[id].h)<.04,id+' height '+hi+' / '+lo);
    assert.ok(clear>.65,id+' street intrusion '+clear);
    roadGap=Math.min(roadGap,clear);
  };
  buildGunawarmanNorth(ctx,materials);
  const frontage={
    w124080176:['w652042270','host','garden'],
    w124080273:['w652042270','parking','menu'],
    w124075529:['w652041060','threshold','menu'],
    w124075544:['w28191657','garden','menu'],
    w528351519:['w28191657','host','menu'],
    w528351538:['w28191657','threshold','host'],
  };
  assert.deepEqual(contexts.map(c=>c.id).sort(),Object.keys(frontage).sort());
  for(const {id,roadId,items,rejected,frame} of contexts) {
    assert.deepEqual(rejected,[],id);
    assert.deepEqual([roadId,...items.map(i=>i.kind)],frontage[id],id);
    const apron=aprons.find(([key])=>key===id)[1];
    const path=walks.find(([key])=>key===id)[1];
    for(const {kind,u,v,w,d,y} of items){
      for(const i of [-1,0,1]) for(const j of [-1,0,1]){
        const [x,z]=frame.P(u+i*w/2,v+j*d/2);
        assert.ok(pointInRing(x,z,apron),id+' '+kind+' outside paving');
        assert.equal(pointInRing(x,z,path),kind==='threshold',id+' '+kind+' breaks door route');
        assert.ok(gap(x,z)>2.1,id+' '+kind+' on street or sidewalk');
      }
      const thresholdY=id==='w528351538' ? .66 : .582;
      assert.equal(y,kind==='threshold' ? thresholdY : .56,id+' '+kind+' support');
    }
  }
  assert.deepEqual([...conflicts],[]);
  assert.deepEqual(buildings,original);
  assert.equal(claimed.size,13);
  assert.equal(aprons.length,13);
  assert.equal(walks.length,13);
  for(const car of ctx.WORLD_ANCHORS.parkedVehicles){
    const length=car.kind==='car'?4.55:2.06;
    const width=car.kind==='car'?1.94:.77;
    const f=ctx.LK.frame(car.x,car.z,-car.yaw);
    for(const i of [-1,0,1]) for(const j of [-1,0,1]) {
      const [x,z]=f.P(i*length/2,j*width/2);
      assert.ok(aprons.some(([,r])=>pointInRing(x,z,r)),'parking footprint off apron '+[x,z]);
      assert.ok(walks.every(([,r])=>!pointInRing(x,z,r)),'parking across door path '+[x,z]);
      assert.ok(gap(x,z)>2.08,'parking on sidewalk '+[x,z]);
    }
  }
  assert.equal(ctx.CUSTOM_STERILE_RECTS.length,13);
  assert.deepEqual(signs,new Set(['w124080176','w124080273','w124080211','w124075529','w124075544','w528351519','w528351538']));
  assert.ok(plants.length>25&&plants.length<=256);
  assert.ok(ctx.WORLD_ANCHORS.parkedVehicles.length>=5);
  for(const [id,r] of aprons) for(const [other,s] of aprons) if(id!==other)
    for(const [x,z] of r) assert.ok(!pointInRing(x,z,s),id+' apron overlaps '+other);
  for (const [x,z] of [...plants.map(([x,,z])=>[x,z]), ...ctx.WORLD_ANCHORS.parkedVehicles.map(v=>[v.x,v.z])]) {
    assert.ok(gap(x,z)>2.14,'clutter near road: '+[x,z]);
    assert.ok(![...buildings.values()].some(r=>pointInRing(x,z,r)),'within a building '+[x,z]);
  }
  t.diagnostic('13 parcels, '+triangles+' triangles, '+plants.length+' shrubs, '+ctx.WORLD_ANCHORS.parkedVehicles.length+' vehicles, '+roadGap.toFixed(3)+' m min road clearance');
});

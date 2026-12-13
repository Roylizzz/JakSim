import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { SCBD_OUTER_DISTRICT_CURATION as hosts } from '../src/world/landmarks/scbd-outer-district-plan.js';
import { buildTulodongEdge } from '../src/world/landmarks/scbd-tulodong-edge.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { createLateShrubIntake } from '../src/world/vegetation/late-shrub-intake.js';
import { PLACE_PINS } from '../src/data/place-pins.js';

const sites=[
  ['w529329335','vendor'], ['w124080231','atas-west'], ['w124080214','atas-east'],
  ['w529329329','tenun'], ['w529329325','d1-entry'], ['w529329332','d1'],
  ['w528667335','bawah'], ['w528667336','house'], ['w529329251','fork'],
];
const materials=Object.fromEntries(('glass trim cream concrete stone charcoal dark silver '+
  'tile wood teak gold brick tan slate soil').split(' ').map(k=>[k,k]));
for(const atlas of ['world','world-canonical']) test('Tulodong D1 and Atas street thresholds: '+atlas,async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const xy=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const near=pts=>pts.some(([x,z])=>x>-2150&&x<-1810&&z>5100&&z<5400);
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&near(xy(r.p)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,xy(r.p),false))}));
  const intel=createRoadCorridorIndex(roads);
  const gap=(x,z)=>intel.minGroundEdgeClearance(x,z,{maxDist:6});
  const bld=new Map(data.filter(r=>r.k==='b'&&near(xy(r.r[0]))).map(r=>[r.id,ctx.orient(r.r.map(xy))[0]]));
  const aliases=new Map(sites);
  assert.equal(PLACE_PINS.w529329329,undefined);
  assert.equal(hosts.w529329329.n,'Tenun Coffee Roasters');
  const rings=new Map(sites.map(([id])=>[id,bld.get(id)]));
  const before=structuredClone(rings);
  const called=new Set(), labels=new Set(), conflicts=new Set();
  const cfgs=['shrub','shrubPucuk','shrubPalm'].map(key=>({key}));
  const intake=createLateShrubIntake({cells:[],cfgs,cellSize:280});
  let triangles=0,tightest=Infinity,groups=0;
  ctx.streetStreamer={enqueueShrubs(key,rows){
    groups++;
    assert.equal(intake.enqueue(key,rows),rows.length);
    for(const [x,y,z] of rows) {
      assert.ok(y>.4 && gap(x,z)>2.5);
      assert.ok(!Array.from(bld.values()).some(r=>pointInRing(x,z,r)));
    }
  }};
  ctx.LMK={};
  ctx.addDet=(id,emit)=>{
    assert.ok(hosts[id]?.own && rings.has(id) && !called.has(id));
    called.add(id);
    const kind=aliases.get(id), fid=4200+called.size;
    let high=-Infinity, low=Infinity, clear=Infinity;
    const neighbours=[...bld].filter(([other])=>other!==id);
    ctx.LMK.put=(mat,g,owner)=>{
      assert.equal(owner,fid);
      assert.ok(mat);
      const p=g.attributes.position;
      assert.ok(p.array.every(Number.isFinite));
      triangles+=(g.index?.count??p.count)/3;
      const glyph=g.type==='ExtrudeGeometry' && (mat==='brick'||mat==='wood'||mat==='cream')
        && g.parameters?.options?.depth<.12 && p.count>12;
      if(glyph) labels.add(kind);
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        high=Math.max(high,y);low=Math.min(low,y);
        clear=Math.min(clear,gap(x,z));
        for(const [other,r] of neighbours) if(pointInRing(x,z,r)) conflicts.add(id+' vs '+other);
      }
      g.dispose();
    };
    emit({fid,ring:rings.get(id)});
    assert.ok(Math.abs(low+.15)<.005 && Math.abs(high-hosts[id].h)<.035,id+' mass/bearing '+high);
    assert.ok(clear>.65,id+' road intrusion '+clear);
    if (kind==='fork') assert.ok(clear>1 && Math.min(...rings.get(id).map(p=>gap(...p))) < -1.5);
    if (kind==='house') assert.ok(clear>1 && Math.min(...rings.get(id).map(p=>gap(...p))) < .1);
    tightest=Math.min(tightest,clear);
  };
  buildTulodongEdge(ctx,sites.map(([id,k])=>[id,k,hosts[id].h]),materials);
  assert.deepEqual(rings,before,'source contours are immutable');
  assert.equal(called.size,9);
  assert.deepEqual([...conflicts],[]);
  assert.equal(groups,1);
  assert.ok(intake.stats().curatedShrubs>=30);
  assert.deepEqual([...labels].sort(),['d1-entry','tenun']);
  assert.ok(triangles<14000);
  t.diagnostic(triangles+' triangles; narrowest sample '+tightest.toFixed(2)+' m; '+intake.stats().curatedShrubs+' plants');
});

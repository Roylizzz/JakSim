import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { SCBD_OUTER_DISTRICT_CURATION as outer } from '../src/world/landmarks/scbd-outer-district-plan.js';
import { SCBD_ENV_CURATION as civic } from '../src/world/landmarks/scbd-district-env.js';
import { buildTulodongCourts } from '../src/world/landmarks/scbd-tulodong-courts.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { createLateShrubIntake } from '../src/world/vegetation/late-shrub-intake.js';

const sites=[
  ['w124080197','hall'], ['w498714770','annex'],
  ['w124080202','screen'], ['w124080205','return'], ['w124080290','narrow'],
];
const m=Object.fromEntries('cream light stone wood dark tile slate glass soil'.split(' ').map(k=>[k,k]));
const owners={...civic,...outer};
for(const atlas of ['world','world-canonical']) test('Masjid Nurul Iman and active Atas fronts, '+atlas,async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const xy=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const near=pts=>pts.some(([x,z])=>x>-2230&&x<-2080&&z>5115&&z<5225);
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&near(xy(r.p)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,xy(r.p),false))}));
  ctx.ROADS=roads;
  const intel=createRoadCorridorIndex(roads);
  const gap=(x,z)=>intel.minGroundEdgeClearance(x,z,{maxDist:16});
  const bld=new Map(data.filter(r=>r.k==='b'&&near(xy(r.r[0]))).map(r=>[r.id,ctx.orient(r.r.map(xy))[0]]));
  const rings=new Map(sites.map(([id])=>[id,bld.get(id)]));
  const before=structuredClone(rings);
  const called=new Set(), conflicts=new Set(), treeSites=[];
  const cfgs=['shrub','shrubPucuk'].map(key=>({key}));
  const intake=createLateShrubIntake({cells:[],cfgs,cellSize:280});
  let triangles=0,tightest=Infinity,groups=0;
  const free=(x,z)=>!Array.from(bld.values()).some(r=>pointInRing(x,z,r));
  ctx.streetStreamer={enqueueShrubs(key,rows){
    groups++;
    assert.equal(intake.enqueue(key,rows),rows.length);
    for(const [x,y,z] of rows) assert.ok(y>.4 && gap(x,z)>2 && free(x,z),'planting conflict '+x+','+z);
  }};
  const materials={...m,tree(x,z){treeSites.push([x,z]);assert.ok(gap(x,z)>2.5&&free(x,z));}};
  ctx.LMK={};
  ctx.addDet=(id,emit)=>{
    assert.ok(owners[id]?.own && rings.has(id) && !called.has(id));
    assert.ok(!!civic[id]!==!!outer[id]);
    called.add(id);
    const fid=4200+called.size;
    let high=-Infinity, low=Infinity, clear=Infinity, hip=false;
    const neighbours=[...bld].filter(([other])=>other!==id);
    ctx.LMK.put=(mat,g,owner)=>{
      assert.equal(owner,fid);
      assert.ok(mat);
      const p=g.attributes.position;
      assert.ok(p.array.every(Number.isFinite));
      triangles+=(g.index?.count??p.count)/3;
      if (g.type==='BufferGeometry' && p.count===18 && p.getY(0)>4) hip=true;
      const unique=new Set();
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        high=Math.max(high,y);low=Math.min(low,y);
        const key=x+':'+z;
        if(unique.has(key)) continue;
        unique.add(key);
        clear=Math.min(clear,gap(x,z));
        for(const [other,r] of neighbours) if(pointInRing(x,z,r)) conflicts.add(id+' vs '+other);
      }
      g.dispose();
    };
    emit({fid,ring:rings.get(id)});
    t.diagnostic(id+' gap '+clear+' maxY '+high);
    if(outer[id]) {
      assert.equal(outer[id].t,'residential');
      assert.equal(outer[id].n,'');
      assert.equal(outer[id].st,2);
    }
    assert.equal(hip,id!=='w498714770');
    assert.ok(Math.abs(low+.15)<.005 && Math.abs(high-owners[id].h)<.035,id+' mass/bearing '+high);
    assert.ok(clear>.65,id+' road intrusion '+clear);
    tightest=Math.min(tightest,clear);
  };
  for(const [key,subset] of [['hall',sites.slice(0,2)],['homes',sites.slice(2)]])
    buildTulodongCourts(ctx,subset.map(([id,k])=>[id,k,owners[id].h]),materials,key);
  assert.deepEqual(rings,before,'source contours are immutable');
  assert.equal(called.size,5);
  assert.deepEqual([...conflicts],[]);
  assert.equal(groups,2);
  assert.equal(treeSites.length,3);
  assert.ok(intake.stats().curatedShrubs>=25);
  assert.ok(triangles<9500);
  t.diagnostic(triangles+' triangles; narrowest sample '+tightest.toFixed(2)+' m; '+intake.stats().curatedShrubs+' shrub rows');
});

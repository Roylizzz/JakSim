import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { buildDukuhPinggir, melatiWalk } from '../src/world/landmarks/dukuh-pinggir.js';
import { DUKUH_PINGGIR_CURATION as claims, DUKUH_FRONTS } from '../src/world/landmarks/dukuh-pinggir-plan.js';

for (const atlas of ['world','world-canonical']) test('RW 06 / Kebon Melati: '+atlas,async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const xy=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const near=p=>p.some(([x,z])=>x>-1320&&x<-1050&&z>1550&&z<1740);
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  for(const key of ['matAndesite','matDarkCharc','matCoolGrey','matWhiteClean','matMaroon','matCourtGreen','matTerra'])ctx[key]=key;
  const buildings=new Map(data.filter(b=>b.k==='b'&&near(xy(b.r[0]))).map(b=>[b.id,ctx.orient(b.r.map(xy))[0]]));
  const original=structuredClone(buildings), labels=new Set(), built=new Set(), conflicts=new Set(), steps=[],courts=[];
  const roads=data.filter(r=>r.k==='r'&&!r.y&&near(xy(r.p))).map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,xy(r.p),false))}));
  ctx.ROADS=roads;
  const boulevard=melatiWalk(roads);
  const intel=createRoadCorridorIndex(roads);
  const gap=(x,z)=>intel.minGroundEdgeClearance(x,z,{maxDist:30});
  let min=Infinity, solid=Infinity, tris=0, plants=0;
  ctx.streetStreamer={enqueueShrubs(key,rows){
    for(const [x,y,z] of rows) {
      assert.ok(y>.7 && gap(x,z)>.4);
      plants++;
    }
  }};
  ctx.addDet=(id,emit)=>{
    assert.ok(claims[id].own && !built.has(id) && buildings.has(id),id);
    built.add(id);
    const fid=600+built.size, ring=buildings.get(id);
    const others=[...buildings].filter(([key])=>key!==id);
    let high=-Infinity,low=Infinity,walk=false,door=false;
    ctx.LMK.put=(m,g,owner,meta)=>{
      assert.ok(m,id+' missing material');
      assert.equal(owner,fid);
      const p=g.attributes.position;
      assert.ok(p.array.every(Number.isFinite),id+' bad geometry '+meta?.role);
      tris+=(g.index?.count??p.count)/3;
      if(!meta)labels.add(id);else assert.equal(meta.owner,id);
      if(meta?.role==='court'){
        const poly=g.parameters.shapes.getPoints().map(p=>[p.x,-p.y]);
        courts.push(poly);
        for(let j=0;j<poly.length;j++) {
          const [a,b]=poly[j],[c,d]=poly[(j+1)%poly.length];
          for(let k=0;k<1;k+=.025) {
            const x=a+k*(c-a),z=b+k*(d-b);
            for(const [key,r] of buildings) if(pointInRing(x,z,r)) conflicts.add(id+' path '+key+' '+a.toFixed(1)+','+b.toFixed(1));
            if(gap(x,z)<.025) conflicts.add(id+' path on road '+a.toFixed(1)+','+b.toFixed(1));
          }
        }
      }
      if(meta?.role==='entry')door=true;
      if(meta?.role==='walk') {
        const poly=g.parameters.shapes.getPoints().map(p=>[p.x,-p.y]);
        const [, , , ,x,z]=DUKUH_FRONTS[id];
        if(z<1601) {
          for(const [u,v] of [poly[2],poly[3]]) assert.ok(Math.abs(boulevard(u)-v)<.005);
          assert.ok(Math.abs(gap(poly[2][0],poly[2][1])-2.1)<.16);
        } else assert.ok(Math.hypot((poly[2][0]+poly[3][0])/2-x,(poly[2][1]+poly[3][1])/2-z)<.005);
        steps.push([id,poly]); walk=true;
      }
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        low=Math.min(low,y);high=Math.max(high,y);
        const d=gap(x,z);
        min=Math.min(min,d); if(y>.58)solid=Math.min(solid,d);
        if(d<.03 || y>.58&&d<.28)conflicts.add(id+' road '+meta?.role+' '+d.toFixed(2));
        for(const [k,r] of others)if(pointInRing(x,z,r))conflicts.add(id+' vs '+k+' '+meta?.role);
      }
      g.dispose();
    };
    emit({fid,ring});
    assert.ok(door && walk,id+' no entrance');
    assert.ok(Math.abs(low+.15)<.003 && Math.abs(high-claims[id].h)<.03,id+' extent '+high);
  };
  buildDukuhPinggir(ctx);
  assert.deepEqual(buildings,original);
  assert.deepEqual([...built].sort(),Object.keys(claims).sort());
  assert.equal(built.size,48);
  assert.equal(courts.length,13);
  assert.equal(steps.length,48);
  assert.deepEqual(labels,new Set(['w492962221','w492962207']));
  for(const [id,r] of steps)for(const [key,s] of steps)if(key!==id)
    if(r.some(([x,z])=>pointInRing(x,z,s)))conflicts.add(id+' path vs '+key);
  for(let j=0;j<courts.length;j++)
    for(let i=j+1;i<courts.length;i++)
      if(courts[j].some(([x,z])=>pointInRing(x,z,courts[i]))||courts[i].some(([x,z])=>pointInRing(x,z,courts[j])))conflicts.add(j+' walk crosses '+i);
  const contacts=[];
  for(const [id,poly] of steps){
    const [u,v]=poly[2].map((x,i)=>(x+poly[3][i])/2);
    const edge=gap(u,v);
    if(edge>2.3&&!courts.some(r=>poly.some(([x,z])=>pointInRing(x,z,r))||r.some(([x,z])=>pointInRing(x,z,poly))))contacts.push(id+' '+u.toFixed(1)+','+v.toFixed(1));
  }
  assert.deepEqual(contacts,[]);
  t.diagnostic(JSON.stringify({tris,min,solid,plants}));
  assert.deepEqual([...conflicts],[]);
  assert.ok(plants>=140&&tris<22000);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { buildSenopatiStreet } from '../src/world/landmarks/senopati-street.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { prepareScbdLoop } from '../src/world/streetscape/scbd-loop.js';
import { prepareScbdGateways } from '../src/world/streetscape/scbd-gateways.js';
import { openCidengKerb } from '../src/world/streetscape/cideng-network.js';
import { senopatiSection, senopatiCuts, senopatiForecourt } from '../src/world/streetscape/senopati-verges.js';
import { trimBumbuSatuRing } from '../src/world/landmarks/senopati-bend-courts.js';
import { createLateShrubIntake } from '../src/world/vegetation/late-shrub-intake.js';

const palette = Object.fromEntries('dark paving tactile bike cream stone rib soil gold glow teak concrete'
  .split(' ').map(k=>[k,k]));
const near = points => points.some(([x,z])=>x>-2500 && x<-1910 && z>4980 && z<5400);
const pins = [
  ['w28197757','w761196190',[-2296.5,5153.5]],
  ['w652015785','w28207717',[-2004.5,5350.5]],
];

for (const atlas of ['world','world-canonical']) test('Senopati street, shoulder, kerb and alley bearings: '+atlas,async t=>{
  const data = JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz', import.meta.url))));
  const q=data[0].q, xy=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{EXTRA_TREES:[]},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const occ=data.filter(r=>r.k==='b'&&near(xy(r.r[0]))).map(r=>{
    const p=xy(r.r[0]), x=p.map(a=>a[0]), z=p.map(a=>a[1]);
    return [p,Math.min(...x),Math.max(...x),Math.min(...z),Math.max(...z),r.id];
  });
  const raw=data.filter(r=>r.k==='r' && near(xy(r.p)));
  const roads=new Map(raw.map(r=>[r.id,r]));
  for(const [owner,peer] of pins){
    const single={...roads.get(owner)};
    prepareScbdGateways([single,{...roads.get(peer),ly:1}],[],q);
    assert.equal(single._scbdPins,undefined,'never join a bridge by proximity');
  }
  prepareScbdGateways(raw,[],q);
  for (const lite of [false,true]) {
    ctx.ROADS=raw.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,xy(r.p),lite)),
      y0:(r.c==='secondary'?.444:.36)+(Number(r.id.slice(1))%17)*.014/17}));
    const byId=new Map(ctx.ROADS.map(rd=>[rd.r.id,rd]));
    for(const [owner,peer,node] of pins) for(const id of [owner,peer])
      assert.ok(byId.get(id).pl.p.some(([x,z])=>x===node[0]&&z===node[1]),id+' keeps junction');
    assert.equal(raw.filter(senopatiSection).length,12);
    for(const [id,side,count] of [['w28197757',-1,2],['w27989892',-1,1],['w651967814',1,1],['w650428282',-1,4]]){
      const rd=byId.get(id),cuts=senopatiCuts(rd,side);
      assert.equal(cuts.length,count);
      if (id==='w650428282') assert.deepEqual(senopatiCuts(rd,-side),
        [[21.93,24.33,true],[61.17,63.77,true],[74.9,77.8,true],[82.81,85.71,true],[181.3,184.1,true]]);
      else assert.equal(senopatiCuts(rd,-side),undefined);
      assert.equal(senopatiSection({...rd.r,underpass:true}),undefined);
      const sampled=[];
      for(let s=0;s<rd.pl.L;s+=4.2) sampled.push([...rd.pl.at(s),s]);
      const out=openCidengKerb(sampled,cuts,side);
      for(const [a,b] of cuts){
        assert.ok(b-a >= (id==='w650428282' ? 3.0999 : 3.2));
        assert.ok(out.some(v=>v&&v[4]===a) && out.some(v=>v&&v[4]===b));
        assert.ok(!out.some((v,i)=>v&&out[i+1]&&v[4]<b&&out[i+1][4]>a),'kerb bridging '+id);
      }
    }
  }
  ctx.scbdLoop=prepareScbdLoop({},q,ctx.ROADS);
  const stop=ctx.scbdLoop.accessCuts.get('w650428282');
  assert.ok(stop>37 && stop<38);
  const intel=ctx.roadIntel=createRoadCorridorIndex(ctx.ROADS);
  const clearance=(x,z)=>intel.minGroundEdgeClearance(x,z,{maxDist:10,driveOnly:false});
  const bumbu=occ.find(([,,,,,id])=>id==='w124080224');
  const bumbuBuilt=trimBumbuSatuRing(ctx,bumbu[0]);
  assert.notDeepEqual(bumbuBuilt,bumbu[0],'shared trimmed Bumbu Satu boundary');
  const cells=[],cfgs=['shrub','shrubPucuk'].map(key=>({key,minZ:200,cast:false,castZ:0}));
  const intake=createLateShrubIntake({cells,cfgs,cellSize:40,allow:row=>clearance(row[0],row[2])>.35});
  let shrubs=0;
  ctx.streetStreamer={enqueueShrubs:(key,rows)=>{shrubs+=rows.length;return intake.enqueue(key,rows);}};
  let tris=0, wheels=0, returnWalk=false;
  const bikeSides=new Set(), lights=[];
  ctx.LMK.put=(mat,g,fid)=>{
    assert.equal(fid,-1);
    assert.ok(mat);
    const a=g.attributes.position;
    tris+=(g.index?.count || a.count)/3;
    if (g.type==='TorusGeometry') wheels++;
    if (mat==='paving' && g.type==='ExtrudeGeometry') returnWalk=true;
    for(let i=0;i<a.count;i++){
      const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
      assert.ok(Number.isFinite(x+y+z));
      if(mat==='bike'||mat==='cream'){
        const h=intel.queryGroundRoad(x,z,{maxDist:6});
        assert.ok(h && ['west','east'].includes(senopatiSection(roads.get(h.roadId))));
        const side=Math.sign((x-h.projX)*h.tz-(z-h.projZ)*h.tx);
        bikeSides.add(senopatiSection(roads.get(h.roadId))+side);
        assert.ok(clearance(x,z)<-.09);
        continue;
      }
      if(y<5)assert.ok(clearance(x,z)>.008,'street collision '+mat+' at '+[x,z]);
      for (const [ring,x0,x1,z0,z1,id] of occ) {
        if (x<x0||x>x1||z<z0||z>z1) continue;
        assert.ok(!pointInRing(x,z,id==='w124080224'?bumbuBuilt:ring),'object inside '+id);
      }
    }
    g.dispose();
  };
  buildSenopatiStreet(ctx,palette,(x,z)=>lights.push([x,z]),occ);
  assert.deepEqual([...bikeSides].sort(),['east1','west-1','west1']);
  assert.ok(returnWalk && wheels>=8 && lights.length>8);
  assert.ok(tris<30000 && tris>0);
  assert.ok(shrubs>0 && shrubs<=256);
  assert.equal(intake.stats().curatedShrubs,shrubs);
  assert.ok(ctx.state.EXTRA_TREES.length>0);
  assert.ok(ctx.state.EXTRA_TREES.every(([x,z,sp])=>sp==='mahoni'&&clearance(x,z)>.55));
  t.diagnostic(JSON.stringify({tris,wheels,lights:lights.length,shrubs,trees:ctx.state.EXTRA_TREES.length}));
});

test('automatic garden furniture stays out of the shop court without a blanket no-tree zone',()=>{
  for (const p of [[-2255.3,5179.58],[-2237.35,5186.3],[-2262.48,5180.51],[-2269.24,5174.04],
                   [-2156.74,5198.02],[-2108.99,5238.71]]) assert.ok(senopatiForecourt(...p));
  for (const p of [[-2270.35,5219.42],[-2289.17,5190.06],[-2252.44,5154.75],[-2168.3,5197.7]])
    assert.equal(senopatiForecourt(...p),false);
});

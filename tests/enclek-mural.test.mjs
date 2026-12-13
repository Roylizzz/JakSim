import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createSignAtlasBatcher } from '../src/world/landmarks/sign-atlas-batcher.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { enclekRoadSample } from '../src/world/landmarks/enclek-civic-edge.js';
import { enclekVergePlan } from '../src/world/landmarks/enclek-verge.js';
import { buildEnclekMural } from '../src/world/landmarks/enclek-mural.js';

test('no orphaned wall when the road is missing', () => {
  let calls=0;
  buildEnclekMural({LMK:{put(){calls++;}}},12,[],{});
  assert.equal(calls,0);
});

for(const suffix of ['', '-canonical']) test('XIV wall follows its verge and only the street face carries paint '+(suffix||'core'), async()=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const r=data.find(d=>d.k==='r' && d.id==='w28934604');
  const q=data[0].q, pts=Array.from({length:r.p.length/2},(_,i)=>[r.p[i*2]*q,r.p[i*2+1]*q]);
  const ctx={REC:{b:[]},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const pl=new ctx.PL(filletGroundRoad(r,pts,false));
  ctx.ROADS=[{r,pl,y0:.34}];
  const {wall}=enclekVergePlan(ctx);
  const atlas=createSignAtlasBatcher(ctx);
  ctx.mkCanvasPBR=atlas.registerCanvasPBR;
  const paint=[],caps=new Set();
  let triangles=0,low=Infinity,high=-Infinity;
  ctx.LMK={put(m,g,id){
    assert.equal(id,12);
    const {position:p,normal:n,uv}=g.attributes;
    const panel=!!m?.userData?._signMeta;
    assert.ok(p.count>0 && p.array.every(Number.isFinite));
    triangles+=(g.index?.count??p.count)/3;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i), z=p.getZ(i), y=p.getY(i);
      const road=enclekRoadSample(pl,x,z), clearance=road.d-r.w/2;
      low=Math.min(low,clearance);
      high=Math.max(high,clearance);
      assert.ok(road.s<pl.L-5 && road.s>pl.L-41,'ends stay within the run, short of the junction');
      assert.ok(z>pl.at(road.s)[1],'all courses on the southern side');
      if(y>2.83) for(const [j,[a,b]] of wall.entries()) if(Math.hypot(x-a,z-b)<.17) caps.add(j);
      if(panel) {
        assert.ok(n.getZ(i)<-.8,'painted face points back toward the street');
        assert.ok([uv.getX(i),uv.getY(i)].every(v=>v>=0 && v<=1));
      }
    }
    if(panel){
      assert.equal(m.userData._signMeta.nightGain,0);
      assert.ok(atlas.tryEnqueueLMK(m,g),'painting must reuse the shared atlas');
      paint.push(m);
    } else g.dispose();
  }};
  buildEnclekMural(ctx,12,wall,{stone:1,cream:2,white:3});
  assert.equal(paint.length,2);
  assert.equal(caps.size,wall.length,'no straight chord skipping an intermediate bend');
  assert.ok(low>1.6 && high<2.05,[low,high].join(','));
  assert.ok(triangles<650,'keep wall out of the per-leaf mesh budget');
});

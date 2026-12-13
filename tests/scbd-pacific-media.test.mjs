import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createSignAtlasBatcher } from '../src/world/landmarks/sign-atlas-batcher.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { putPacificDisplay } from '../src/world/landmarks/scbd-pacific-media.js';

for(const atlas of ['world','world-canonical'])test(atlas+' • north arrival has three separate LED faces on one supported façade',async t=>{
  const rows=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const q=rows[0].q;
  const footprint=id=>{
    const xy=rows.find(o=>o.id===id).r[0];
    return Array.from({length:xy.length/2},(_,i)=>[xy[i*2]*q,xy[i*2+1]*q]);
  };
  const canopy=footprint('w1244589746'),tower=footprint('w1039442041');
  if(atlas==='world-canonical')canopy.reverse();
  const ctx={REC:{b:[]},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const atlasBatch=createSignAtlasBatcher({scene:new THREE.Scene()});
  ctx.mkArchSign=atlasBatch.registerArchSign;
  const faceBounds=[];
  let tri=0,piers=0;
  ctx.LMK={put(m,g,id){
    assert.equal(id,909);
    assert.ok(m);
    const {position:p,normal:n,uv}=g.attributes;
    tri+=(g.index?.count??p.count)/3;
    assert.ok(p.array.every(Number.isFinite));
    g.computeBoundingBox();
    const {min,max}=g.boundingBox;
    assert.ok(min.y>6.48 && max.y<30,'do not occupy driveway, nameplate, or hotel portal');
    if(m==='pale'){
      piers++;
      assert.ok(Math.abs(min.y-7.66)<.01&&Math.abs(max.y-12.15)<.01);
      for(let i=0;i<p.count;i++)assert.ok(pointInRing(p.getX(i),p.getZ(i),canopy),'pier off supporting slab');
    }
    if(!m.userData?._signMeta){g.dispose();return;}
    // No backwards words, discontinuities, repeated UVs at the folded corners
    // or screen vertices inside the original façade.
    assert.equal(uv.getX(0),0);
    assert.equal(uv.getX(p.count-2),1);
    let scale;
    for(let i=0;i<p.count;i++) {
      assert.ok(n.getZ(i)<-.60);
      assert.ok(!pointInRing(p.getX(i),p.getZ(i),tower));
      assert.equal(pointInRing(p.getX(i),p.getZ(i),canopy),min.y>9);
    }
    for(let i=0;i<p.count;i+=6) {
      if(i)assert.equal(uv.getX(i),uv.getX(i-2));
      const len=Math.hypot(p.getX(i+1)-p.getX(i),p.getZ(i+1)-p.getZ(i));
      const ratio=len/(uv.getX(i+1)-uv.getX(i));
      assert.ok(ratio>29&&ratio<50);
      scale??=ratio;
      assert.ok(Math.abs(ratio-scale)<.03);
    }
    faceBounds.push([min.y,max.y]);
    assert.ok(atlasBatch.tryEnqueueLMK(m,g));
  }};
  putPacificDisplay(ctx,909,canopy,{dark:'dark',trim:'trim',pale:'pale'});
  assert.equal(piers,7);
  assert.equal(faceBounds.length,3);
  assert.ok(faceBounds[1][0]-faceBounds[0][1]>3.5 && faceBounds[2][0]-faceBounds[1][1]>1.35);
  atlasBatch.flush();
  const stats=atlasBatch.getStats();
  assert.equal(stats.packedSigns,2,'both curved ribbons share one texture');
  assert.equal(stats.flushedMeshes,1);
  t.diagnostic('three faces + support geometry: '+tri+' triangles, one atlas mesh');
  assert.ok(tri<1100);
});

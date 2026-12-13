import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createSignAtlasBatcher } from '../src/world/landmarks/sign-atlas-batcher.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { putExchangeDisplay } from '../src/world/landmarks/scbd-exchange-media.js';

for(const atlas of ['world','world-canonical'])test(atlas+' IDX single western wrap, three fascia ribbons, clear entry',async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const q=data[0].q,decode=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const ctx={REC:{b:[]},patch:m=>m};
  initMath(ctx);await initLandmarkToolkit(ctx);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&decode(r.p).some(([x,z])=>x>-2450&&x<-1880&&z>4100&&z<4690))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  const intel=createRoadCorridorIndex(roads);
  const scene=new THREE.Scene();
  const signs=createSignAtlasBatcher({scene});
  const f=ctx.LK.frame(-2127.75,4367.5,Math.atan2(-30,44.5));
  const ribbons=[]; let clear=Infinity, wraps=0,tri=0;
  ctx.mkArchSign=signs.registerArchSign;
  ctx.putArchSign=(m,w,h,fr,u,v,y,angle)=>{
    assert.equal(fr,f); assert.equal(angle,Math.PI);
    assert.equal(w,28);assert.ok(u+w/2 < -4 && y-h/2>5.5);
    ribbons.push(h);
    const [x,z]=f.P(u,v);
    signs.enqueueGeometry(m,new THREE.PlaneGeometry(w,h).rotateY(f.ry+angle).translate(x,y,z),x,z,.72);
  };
  ctx.LMK={put(m,g,id){
    assert.equal(id,23); assert.ok(m);
    const p=g.attributes.position;
    tri+=(g.index?.count??p.count)/3;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
      const u=(x-f.cx)*f.u[0]+(z-f.cz)*f.u[1];
      assert.ok(Number.isFinite(y)&&u<-4&&y>=5.5&&y<=16.1);
      clear=Math.min(clear,intel.minGroundEdgeClearance(x,z,{maxDist:30,driveOnly:false}));
    }
    if(!m.userData?._signMeta){g.dispose();return;}
    const uv=g.attributes.uv;
    let length=0;
    for(let i=0;i<p.count;i+=6){
      assert.ok(Math.abs(uv.getX(i)-length/25)<.0001);
      length+=Math.hypot(p.getX(i+1)-p.getX(i),p.getZ(i+1)-p.getZ(i));
      assert.ok(Math.abs(p.getY(i+2)-p.getY(i)-10)<.001);
      assert.ok(Math.abs(uv.getX(i+1)-length/25)<.0001);
    }
    assert.ok(Math.abs(length-25)<.002);
    assert.ok(signs.tryEnqueueLMK(m,g));wraps++;
  }};
  putExchangeDisplay(ctx,23,f,{metal:1,stone:2,glass:3,dark:4});
  assert.equal(wraps,1); assert.deepEqual(ribbons,[.9,.9,1.9]);
  t.diagnostic('clearance '+clear.toFixed(2)+'m; solid + wrap '+tri+' tris');
  assert.ok(clear>1 && tri<550);
  signs.flush();
  assert.equal(signs.getStats().packedSigns,2);
  assert.equal(signs.getStats().flushedMeshes,1);
});

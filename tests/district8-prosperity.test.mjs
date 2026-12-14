import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { initScbdSemanggi, SCBD_SEMANGGI_CURATION } from '../src/world/landmarks/scbd-semanggi.js';

const id = 'w498714774';
for (const suffix of ['', '-canonical']) test('Prosperity: cutback shoulders and clear east walk '+(suffix||'core'), async t=>{
  const hosts=new Map(), meshes=[];
  const ctx={ROADS:[], renderer:{capabilities:{getMaxAnisotropy:()=>1}}, REC:{b:[],p:[]},
    patch:m=>m, archSolidPBR:m=>m, archGlassPBR:m=>m, state:{}, WORLD_ANCHORS:{}, BID:new Map()};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  Object.assign(ctx,{box:ctx.LK.box, ext:ctx.LK.ext, cyl:ctx.LK.cyl});
  for(const k of ['spbuYel','matCoolGrey','matDarkCharc','matWhiteClean','matLeafL','matLeafD','matCourtGreen',
    'matCourtBlue','matSolar','matAndesite','matCyanGlass','w1Pool','w1Bronze','woodLM','w1Champ'])
    ctx[k] ??= new THREE.MeshStandardMaterial();
  ctx.w1PO={};
  const paint=new Proxy({measureText:()=>({width:40})},{get:(o,k)=>o[k]??(()=>paint)});
  const globals={window:{},Image:class {},document:{createElement:()=>({getContext:()=>paint})}};
  for (const [key,value] of Object.entries(globals)) {
    const prev=Object.getOwnPropertyDescriptor(globalThis,key);
    t.after(()=>{if(prev) Object.defineProperty(globalThis,key,prev); else delete globalThis[key];});
    globalThis[key]=value;
  }
  ctx.addDet=(id,fn)=>hosts.set(id,fn);
  ctx.addFeat=()=>{};
  const ready=Symbol();
  ctx.yieldStreamSlice=()=>{if(hosts.has(id)) throw ready;};
  try{await initScbdSemanggi(ctx);}catch(e){if(e!==ready) throw e;}

  const raw=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=raw[0].q, host=raw.find(r=>r.id===id);
  const decode=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const ring=ctx.orient([decode(host.r[0])])[0], [cx,cz]=ctx.centroid(ring);
  const lane=raw.find(r=>r.id==='w915043419');
  const road=createRoadCorridorIndex([{r:lane,pl:new ctx.PL(filletGroundRoad(lane,decode(lane.p),false))}]);
  const east=ctx.LK.frame(-2242.25,4931.75,Math.atan2(10.5,66.5));
  const tower=ctx.LK.frame(...east.P(-23.35,0),east.a);
  const mat=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  let triangles=0, top=-Infinity;
  ctx.LMK.put=(material,g,fid)=>{
    assert.equal(fid,id);
    const p=g.attributes.position;
    assert.ok(material && p.array.every(Number.isFinite));
    for(let i=0;i<p.count;i++) top=Math.max(top,p.getY(i));
    triangles+=(g.index?.count??p.count)/3;
    meshes.push(new THREE.Mesh(g,mat));
  };
  hosts.get(id)({fid:id,cx,cz,ring});
  t.after(()=>{for(const mesh of meshes) mesh.geometry.dispose(); mat.dispose();});
  const ray=new THREE.Raycaster();
  const down=(f,u,v,y)=>{
    ray.set(new THREE.Vector3(...f.P3(u,v,y)),new THREE.Vector3(0,-1,0));
    return ray.intersectObjects(meshes,false)[0]?.point.y;
  };
  assert.equal(top,SCBD_SEMANGGI_CURATION[id].h);
  assert.match(SCBD_SEMANGGI_CURATION[id].note,new RegExp(host.lv+' lantai'));
  assert.ok(triangles<=4500,'triangle budget: '+triangles);
  for (const s of [-1,1]) {
    assert.ok(down(tower,s*19.4,0,215)>204);
    assert.ok(down(tower,0,s*26.9,215)>204);
    assert.ok(down(tower,s*19.4,21,215)<200,'tiered parapet');
    assert.ok(down(tower,s*17,s*25,215)<190,'lower corner');
    assert.ok(down(tower,3,s*10,215)<199,'roof well');
  }
  // Roof and visor from above; a person beneath must still see the doors.
  assert.ok(down(east,8,0,14)>7.3);
  assert.ok(down(east,10.47,0,14)>7.5);
  for(const v of [-1.8,0,1.8]) {
    for(let i=2;i<=54;i++){
      const u=i/4;
      const y=down(east,u,v,2.35);
      assert.ok(y>=.12&&y<.27,'blocked or missing walk '+[u,v,y]);
    }
    const d=road.minGroundEdgeClearance(...east.P(13.5,v),{maxDist:3});
    assert.ok(d>.08&&d<.8,'walk to lane edge '+d);
  }
  t.diagnostic(JSON.stringify({triangles, top}));
});

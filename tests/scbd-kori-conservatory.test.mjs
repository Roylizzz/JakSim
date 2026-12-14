import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {lot6NorthBays} from '../src/world/landmarks/scbd-beer-garden.js';
import {buildKoriConservatory,KORI_CONSERVATORY_ID} from '../src/world/landmarks/scbd-kori-conservatory.js';

for(const mode of ['', '-canonical'])test('Kori: partial mezzanine, recessed entrance and optical roof '+mode, async()=>{
 const rows=JSON.parse(gunzipSync(fs.readFileSync('public/compiled/world'+mode+'.json.gz')));
 const q=rows[0].q, flat=rows.find(r=>r.id===KORI_CONSERVATORY_ID).r[0];
 const ring=Array.from({length:flat.length/2},(_,i)=>[q*flat[i*2],q*flat[2*i+1]]);
 const plants=[], signs=[], glazed=[], inside=[];
 const ctx={REC:{b:[]},state:{},WORLD_ANCHORS:{},patch:m=>m,
   streetStreamer:{enqueueShrubs:(key,a)=>{assert.ok(key.startsWith('scbd-kori-conservatory-'));plants.push(...a);}}};
 initMath(ctx);await initLandmarkToolkit(ctx);
 const physical=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
 let tri=0;
 ctx.LMK={put(m,g,id,meta){
    assert.equal(id,48);assert.equal(meta.owner,'w1244186471.kori');
    const p=g.attributes.position; tri+=(g.index?.count??p.count)/3;
    assert.ok(p.array.every(Number.isFinite));
    for(let i=0;i<p.count;i++) assert.ok(p.getX(i)>-2012.21, 'Kori intrudes into 6B');
    if(meta.role==='glass')glazed.push(new THREE.Mesh(g,physical));
    if(meta.role==='interior')inside.push(new THREE.Mesh(g,physical));
    if(!['glass','interior'].includes(meta.role))g.dispose();
 }};
 const m=Object.fromEntries('paving iron glass canopyGlass timber table cream soil olive'.split(' ').map(k=>[k,k]));
 const label=(f,u,v,y,dir,mark,h,d)=>signs.push({mark,h,d,u,v,y,dir});
 assert.equal(buildKoriConservatory(ctx,{fid:48,ring},m,label),true);
 assert.deepEqual(signs.map(a=>a.mark),['KORI','SAOLA']);
 assert.ok(signs.every(a=>a.d>0&&a.dir===1));
 assert.ok(plants.length>=34&&tri<2200);
 const ray=new THREE.Raycaster();
 const {east}=lot6NorthBays(ring);
 const center=[(east[0][0]+east[2][0])/2,4692.5];
 const pick=(x,z,originY,objects)=>{
  ray.set(new THREE.Vector3(center[0]+x,originY,center[1]+z),new THREE.Vector3(0,-1,0));
  return ray.intersectObjects(objects)[0]?.point.y;
 };
 assert.ok(pick(6,-2,9,glazed)>6.1);
 assert.ok(pick(-6,.4,6,inside)>3);
 assert.equal(pick(6,.5,6,inside),undefined);
 for(const dx of [3.24,3.90,5.26,5.78]){
  ray.set(new THREE.Vector3(center[0]+dx,1,center[1]+8),new THREE.Vector3(0,0,-1));
  assert.ok(ray.intersectObjects(glazed)[0]?.distance>13,'door bay blocked by a full glass shell');
 }
 for(const o of [...glazed,...inside])o.geometry.dispose();
 physical.dispose();
});

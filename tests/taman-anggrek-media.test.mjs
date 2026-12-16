import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { planMtaMedia, buildMtaMedia } from '../src/world/landmarks/taman-anggrek-media.js';

for (const suffix of ['canonical','expanded']) {
  test('MTA media skin: bound to the mall front in both ring orientations ('+suffix+')',()=>{
    const records=JSON.parse(gunzipSync(readFileSync('public/data/jakpus-'+suffix+'.json.gz')));
    const q=records[0].q, data=records.find(r=>r.id==='w156924651').r[0];
    const ring=Array.from({length:data.length/2},(_,i)=>[data[2*i]*q,data[2*i+1]*q]);
    const plan=planMtaMedia(ring);
    assert.ok(plan.length>55 && plan.length<120);
    assert.deepEqual(plan,planMtaMedia([...ring].reverse()));
    assert.deepEqual(plan[0].p,[-3777,-700]);
    assert.deepEqual(plan.at(-1).p,[-3822,-455.5]);
    for(const [i,f] of plan.entries()){
      assert.ok(f.low>=8.9 && f.top<28);
      assert.ok(f.depth>1.9 && f.depth<=4.05);
      assert.ok(f.normal[0]>.5);
      if(i>0)assert.ok(f.s>plan[i-1].s && f.s-plan[i-1].s<=4.21);
    }
    const all=[],ctx={scene:new THREE.Scene(),LMK:{put:(mat,g,fid)=>all.push({mat,g,fid})},
      archSolidPBR:m=>m,patch:(m,k,f)=>{m.onBeforeCompile=f;return m;},rep:(s,a,b)=>s.replace(a,b)};
    const shell=buildMtaMedia(ctx,ring,191);
    assert.equal(ctx.scene.children.length,1);
    assert.ok(shell.castShadow&&shell.receiveShadow&&!shell.matrixAutoUpdate);
    const normals=shell.geometry.attributes.normal;
    for(let i=0;i<normals.count;i++)assert.ok(normals.getX(i)>.55,'front skin facing out');
    assert.ok(all.length>75 && all.length<210&&all.every(p=>p.fid===191));
    assert.ok([shell.geometry,...all.map(x=>x.g)].every(g=>{
      g.computeBoundingBox();
      const {min,max}=g.boundingBox;
      return [...min,...max].every(Number.isFinite)&&min.y>8.8&&max.y<28.6;
    }));
    const sh={vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
    shell.material.onBeforeCompile(sh);
    assert.match(sh.vertexShader,/vMtaMediaUv=uv/);
    assert.match(sh.fragmentShader,/float mtaGain=mix\(\.014,1\.26,smoothstep\(\.14,\.86,uNight\)\)/);
    assert.match(sh.fragmentShader,/mtaFinS.*mtaU.*8\.5/);
    assert.match(sh.fragmentShader,/fwidth\(mtaFinS\)/);
    assert.ok(!/diffuseColor\.rgb[^;]*uTime/.test(sh.fragmentShader),'daytime albedo never animated');
  });
}
test('a different or partial outline cannot get an accidental media skin',()=>{
  assert.deepEqual(planMtaMedia([[0,0],[0,1],[1,1],[1,0]]),[]);
});

import { planMtaBanks } from '../src/world/landmarks/taman-anggrek-banks.js';
import { clearance } from '../src/world/landmarks/grogol-campus-plan.js';

for(const suffix of ['canonical','expanded']){
  test('Grogol river-bank vegetation never touches water, road or building: '+suffix,()=>{
    const raw=JSON.parse(gunzipSync(readFileSync('public/data/jakpus-'+suffix+'.json.gz')));
    const q=raw[0].q,p=rg=>Array.from({length:rg.length/2},(_,i)=>[rg[i*2]*q,rg[i*2+1]*q]);
    const b=raw.filter(r=>r.k==='b').map(r=>p(r.r[0]));
    const roads=raw.filter(r=>r.k==='r').map(r=>({w:r.w||3,l:p(r.p)}));
    const water=raw.filter(r=>r.id==='w28931504').map(r=>({w:r.w||18,l:p(r.p)}));
    const zone={x:[-3810,-3610],z:[-662,-446]};
    const dry=clearance(water,[],zone),urban=clearance(roads,b,zone);
    const garden=planMtaBanks(roads,b,water);
    assert.ok(garden.trees.length>=9&& garden.shrubs.length>22);
    for(const [x,z] of garden.trees)assert.ok(dry.road(x,z)>1.25&&urban.road(x,z)>1.15&&urban.bld(x,z)>1.4);
    for(const [x,,z] of garden.shrubs)assert.ok(dry.road(x,z)>=1.18&&urban.road(x,z)>=1.3&&urban.bld(x,z)>=1.35);
  });
}

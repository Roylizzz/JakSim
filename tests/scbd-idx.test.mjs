import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { buildExchange } from '../src/world/landmarks/scbd-idx.js';

for(const atlas of ['world','world-canonical']) test(atlas+' IDX wing levels, roof plant and open inter-tower gap',async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const q=data[0].q,pts2=a=>Array.from({length:a.length/2},(_,i)=>[a[i*2]*q,a[i*2+1]*q]);
  const p=['w176438166','w176438165'].map(id=>data.find(r=>r.id===id));
  const towers=p.map(r=>pts2(r.r[0])), pod=pts2(data.find(r=>r.id==='w228375370').r[0]);
  const ctx={REC:{b:[],p},pts2,patch:m=>m,state:{},WORLD_ANCHORS:{}};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const f=ctx.LK.frame(-2127.75,4367.5,Math.atan2(-30,44.5));
  const meshes=[],counts={}, mat=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  const M=Object.fromEntries('glass stone metal pale roof dark clear red white'.split(' ').map(k=>[k,k]));
  let tris=0,maxY=0;
  ctx.LMK.put=(m,g,id)=>{
    assert.equal(id,127); assert.ok(M[m]);
    const a=g.attributes.position;
    assert.ok(a.count&&a.array.every(Number.isFinite));
    tris+=(g.index?.count??a.count)/3;
    counts[m]=(counts[m]||0)+1;
    meshes.push(new THREE.Mesh(g,mat));
    for(let i=0;i<a.count;i++){
      const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
      maxY=Math.max(y,maxY);
      const onTower=towers.some(r=>pointInRing(x,z,r));
      if(y>26) assert.ok(onTower,'outside tower '+[m,x,y,z]);
      if(!onTower && m!=='red' && m!=='white'){
        const v=(x-f.cx)*f.v[0]+(z-f.cz)*f.v[1];
        if(v>0) assert.ok(pointInRing(x,z,pod),'overhang '+[m,x,y,z]);
      }
    }
  };
  buildExchange(ctx,127,f,M);
  const ray=new THREE.Raycaster();
  const above=(x,z)=>{
    ray.set(new THREE.Vector3(x,170,z),new THREE.Vector3(0,-1,0));
    return ray.intersectObjects(meshes,false)[0]?.point.y??0;
  };
  // Three triangular plate heights on both shafts, projected in world coordinates.
  for(const [a,b,c] of [[[-2063,4366],[-2042,4375],[-2038,4400]],
                         [[-2084,4481],[-2081,4458],[-2102,4447]]]){
    const levels=[a,b,c].map(p=>above(...p));
    assert.ok(levels[0]>=136&&levels[1]>=129&&levels[1]<133&&levels[2]>=121&&levels[2]<125,levels.join('/'));
  }
  for(const [u,v] of [[-31,44],[-31,50.96],[-22,45.6]]) assert.ok(above(...f.P(u,v))>21);
  assert.ok(above(...f.P(20.5,67.4))>22);
  for(let u=1;u<41;u+=1.5) for(let v=48;v<84;v+=1.7)
    assert.ok(above(...f.P(u,v))<23,'no elevated bridge');
  assert.equal(counts.red,6);
  assert.equal(counts.white,6);
  assert.ok(Math.abs(maxY-140)<.01);
  t.diagnostic(tris+' triangles, max height '+maxY);
  assert.ok(tris<7500);
});

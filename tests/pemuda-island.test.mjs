import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {PEMUDA,PEMUDA_PARK,PEMUDA_POOL,PEMUDA_WATER_Y,PARTERRE,fitPemudaBusway,fitPemudaVerge,blocksPemudaTree,ownsPemudaArt,openPemudaBusway,pemudaJets} from '../src/world/pemuda-island-plan.js';
import {buildPatungPemuda} from '../src/world/landmarks/patung-pemuda.js';
import {createPemudaStreams} from '../src/atmosphere/monument-pool-streams.js';
import {addFountainBasin,setDryBasins} from '../src/disaster/fountain-basins.js';

function sample(ring){
  return ring.flatMap((p,i)=>{const q=ring[(i+1)%ring.length],n=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/.28));
    return Array.from({length:n},(_,i)=>[p[0]+(q[0]-p[0])*i/n,p[1]+(q[1]-p[1])*i/n]);});
}
function edgeDistance([x,z],r){
  let d=Infinity;for(let i=1;i<r.pl.p.length;i++){const [a,b]=r.pl.p[i-1],[u,v]=r.pl.p[i],dx=u-a,dz=v-b;
    const t=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
    d=Math.min(d,Math.hypot(x-a-t*dx,z-b-t*dz)-r.r.w/2);}
  return d;
}
for(const mode of ['','-canonical'])test('Senayan monument, fountain and road envelope '+(mode||'expanded'),async()=>{
  const all=JSON.parse(gunzipSync(read('public/compiled/world'+mode+'.json.gz'))),q=all[0].q;
  const pts2=p=>p.flatMap((v,i)=>i%2?[]:[[v*q,p[i+1]*q]]);
  const ctx={REC:{b:[]},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m,state:{EXTRA_TREES:[]},WORLD_ANCHORS:{},pts2};initMath(ctx);await initLandmarkToolkit(ctx);
  Object.assign(ctx,{cyl:ctx.LK.cyl,box:ctx.LK.box,ext:ctx.LK.ext});
  const lookup=id=>all.find(a=>a.id===id),pool=pts2(lookup(PEMUDA_POOL).r[0]),island=pts2(lookup(PEMUDA_PARK).r[0]);
  const roads=all.filter(r=>r.k==='r' && !r.y && !r.tn && r.p.some((v,i)=>!(i%2)&&Math.abs(v*q-PEMUDA.pool[0])<90&&Math.abs(r.p[i+1]*q-PEMUDA.pool[1])<90))
    .map(r=>({r:{...r},pl:{p:pts2(r.p)}}));
  let bus=0;for(const {r,pl} of roads){const copy=r.p.slice();if(fitPemudaBusway(r)){bus++;assert.equal(r.o,1);assert.equal(r.ln,1);assert.equal(r.w,3.6);assert.deepEqual(r.p,copy);assert.ok(pl.p.some(([x,z])=>openPemudaBusway(r.id,x,z)));}
    else assert.ok(!openPemudaBusway(r.id,...PEMUDA.pool));}
  assert.equal(bus,2);
  const edge=fitPemudaVerge(island,roads,pts2),minClear=rs=>Math.min(...sample(rs).map(p=>Math.min(...roads.map(r=>edgeDistance(p,r)))));
  assert.ok(minClear(island)<-.3,'fixture should reproduce old curb intrusion');
  const m=minClear(edge);assert.ok(m>.45,'fitted carriageway margin '+m);
  assert.ok(PARTERRE.every(p=>ctx.inRing(...p,edge)&&!ctx.inRing(...p,pool)),'tip planting outside lawn');
  assert.ok(sample(pool).every(p=>ctx.inRing(...p,edge)));
  assert.ok(blocksPemudaTree(island,...PEMUDA.statue,2));assert.ok(!blocksPemudaTree(island,-3153,5045,4));
  const art=all.find(r=>r.k==='art').d.filter(([x,z,n])=>ownsPemudaArt(n,x*q,z*q));assert.equal(art.length,1);
  assert.ok(!ownsPemudaArt('Patung Pemuda Membangun',0,0));
  const jets=pemudaJets();for(const {a,b} of jets){assert.ok(ctx.inRing(...a,pool)&&ctx.inRing(...b,pool));for(let i=0;i<=10;i++){
    const x=a[0]+(b[0]-a[0])*i/10,z=a[1]+(b[1]-a[1])*i/10;
    assert.ok(Math.hypot(x-PEMUDA.statue[0],z-PEMUDA.statue[1])>PEMUDA.baseR+1.1);}}
  const code=addFountainBasin(ctx,[pool],PEMUDA_WATER_Y,{id:PEMUDA_POOL});
  const stream=createPemudaStreams(ctx);assert.equal(stream.geometry.instanceCount,jets.length);
  assert.equal(stream.material.uniforms.uBasinCode.value,code);
  setDryBasins(ctx,[0]);assert.ok(stream.material.uniforms.uDryBasins.value[0]&1);
  let maxY=-Infinity,parts=0;let minBowlX=Infinity,maxBowlX=-Infinity;const mat=new THREE.MeshBasicMaterial();
  ctx.LMK={put(m,g){
    assert.ok(m&&g.attributes.position.array.every(Number.isFinite));parts++;
    const pos=g.attributes.position;
    for(let j=0;j<pos.count;j++){maxY=Math.max(maxY,pos.getY(j));if(pos.getY(j)>22.1 && pos.getY(j)<22.32){
      minBowlX=Math.min(minBowlX,pos.getX(j));maxBowlX=Math.max(maxBowlX,pos.getX(j));}}
  }};
  buildPatungPemuda(ctx,42,{dark:mat,pale:mat,plinth:mat});assert.ok(parts>80);
  assert.ok(Math.abs(maxY-PEMUDA.top)<.075,'monument tip '+maxY);
  assert.ok(maxBowlX-minBowlX>6.4,'dish reads at street scale');
  console.log(mode||'expanded','min kerb clearance',m.toFixed(3),'m; old',minClear(island).toFixed(3),'m;',parts,'parts,',jets.length,'streams');
});

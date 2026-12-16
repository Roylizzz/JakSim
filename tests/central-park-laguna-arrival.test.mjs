import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { createLateShrubIntake } from '../src/world/vegetation/late-shrub-intake.js';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { aplFront, arrivalMaterials, emitAplEntrance, emitLagunaArrival, emitLagunaCrest, lagunaOrigin, pylonMount } from '../src/world/landmarks/laguna-arrival.js';

const ctx = { REC:{ b:[] }, patch: m => m, state: { EXTRA_TREES:[] } };
initMath(ctx);
await initLandmarkToolkit(ctx);
Object.assign(ctx,ctx.LK);
const f = aplFront(ctx.LK.frame), colors = arrivalMaterials(ctx);
for (const name of ['matDarkCharc','matWhiteClean','matCoolGrey','matAndesite','matCyanGlass','spbuRed','spbuYel','stoneLM','w1Pool'])
  ctx[name] = new MeshBasicMaterial({name});
const gg = {};
for (const name of ['matPedGranite','matGraniteCurb','matSoilMulch']) gg[name] = new MeshBasicMaterial({name});
gg.matPavingBlock = new MeshBasicMaterial({name:'pavers'});
gg.mats = gg;
const objects=[], shrubs=[], owners=[];
const intake=createLateShrubIntake({cells:[],cellSize:840,cfgs:['shrub','shrubGrass','shrubPalm','shrubBloom'].map(key=>({key}))});
ctx.streetStreamer={enqueueShrubs(owner,rows){
  owners.push(owner);
  shrubs.push(...rows);
  return intake.enqueue(owner,rows);
}};
ctx.LMK = {put(mat,g,id) {
  assert.ok(mat && (id===1 || id===2));
  assert.ok(g.attributes.position.array.every(Number.isFinite));
  const mesh = new Mesh(g,mat);
  mesh.userData.owner=id;
  objects.push(mesh);
}};
emitLagunaCrest(ctx,1,colors);
emitLagunaArrival(ctx,1,gg,colors, (r,R,y,h,a,span,n) => {
    const arc = rr=>Array.from({length:n+1},(_,i) => [lagunaOrigin[0]+rr*Math.cos(a+i*span/n),lagunaOrigin[1]+rr*Math.sin(a+i*span/n)]);
    return ctx.ext([[...arc(R),...arc(r).reverse()]],y,h);
  });
emitAplEntrance(ctx,2,f,gg);

test('Late street planting: both owners fit independent native budgets; no post-boot orphan queue',()=>{
  assert.deepEqual(owners,['laguna-margin','apl-drive']);
  assert.equal(shrubs.length,intake.stats().curatedShrubs);
  assert.ok(shrubs.length>120);
  assert.ok(ctx.state.EXTRA_TREES.length>=8);
});
const hit = (from,dir,far=10) => new Raycaster(new Vector3(...from),new Vector3(...dir),0,far).intersectObjects(objects,false)[0];
test('The P is physically in front of the sloped cladding, with a true open counter and shared night-only lighting',()=>{
  const front = (y,u) => {
    const a = -1.036-u/19, x = Math.cos(a), z = Math.sin(a);
    return hit([lagunaOrigin[0]+24*x,y,lagunaOrigin[1]+24*z],[-x,0,-z]);
  };
  const face = front(38.8,0.2);
  assert.equal(face?.object.material,colors.mint);
  assert.equal(front(40.98,1.05),undefined);
  assert.ok(24-face.distance>19.34);
  for (const mat of Object.values(colors)) {
    assert.equal(mat.userData.uni.uChGlow.value.x,0);
    assert.ok(mat.userData.uni.uChGlow.value.y>0);
  }
});

test('APL: recessed still water in stone surround; 3D blue sign and sheltered drive',()=>{
  const water=hit(f.P3(0,15.87,4),[0,-1,0]);
  const rim=hit(f.P3(0,18.63,4),[0,-1,0]);
  assert.equal(water?.object.material.color.getHex(),0x326c74);
  assert.equal(water.object.material.emissive.getHex(),0);
  assert.equal(rim?.object.material,ctx.stoneLM);
  assert.ok(water.point.y<rim.point.y);
  const sign=objects.filter(o=>o.userData.owner===2 && o.material.color.getHex()===0x0139ae);
  assert.ok(sign.length>=11);
  assert.ok(hit(f.P3(0,8,1),[0,1,0]).distance>4);
});

function distance([x,z], [ax,az,bx,bz]) {
  const dx=bx-ax,dz=bz-az;
  const t=Math.min(1,Math.max(0,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(x-(ax+t*dx),z-(az+t*dz));
}
for(const base of ['jakpus','jakpus-canonical']) {
  test(base+': all planted islands, canopy piers and sign footings clear the arrival drives', t=>{
    const raw=JSON.parse(gunzipSync(readFileSync(new URL('../public/data/'+base+'.json.gz',import.meta.url))));
    const q=raw[0].q, roads=[];
    const ring=raw.find(r=>r.id==='w277665612').r[0];
    for(const u of [-1,1]) {
      const [x,z]=f.P(u*0.5*Math.hypot(38,33.5),0);
      assert.ok(ring.some((a,i)=>!(i%2)&&Math.hypot(a*q-x,ring[i+1]*q-z)<0.01));
    }
    for (const r of raw) {
      if(r.k!=='r'|| !r.p || r.y || /footway|steps|path/.test(r.c)) continue;
      for (let i=0; i<r.p.length-2; i+=2) {
        const p=r.p.slice(i,i+4).map(n=>n*q);
        if(Math.max(p[0],p[2]) < -4060 || Math.min(p[0],p[2]) > -3860 || Math.max(p[1],p[3]) < -937 || Math.min(p[1],p[3]) > -710) continue;
        const width=Math.max(r.w||3,['w453251089','w800662227'].includes(r.id)?4.6:0);
        roads.push({p,hw:width/2,id:r.id});
      }
    }
    assert.ok(roads.some(r=>r.id==='w328302966') && roads.some(r=>r.id==='w467572366'));
    let min=Infinity, worst=null, n=0;
    const inspect=(p,pad,kind)=>{
      n++;
      for(const r of roads){
        const d=distance(p,r.p)-r.hw-pad;
        if(d<min){ min=d; worst=[p,kind,r.id]; }
      }
    };
    // Sample entire edges, not just the hardscape centre. Skip horizontal
    // walk surfaces and the parts of the roof projecting over the road.
    for(const {geometry:g,material:m} of objects) {
      g.computeBoundingBox();
      if(g.boundingBox.min.y>2 || g.boundingBox.max.y<0.44) continue;
      const a=g.attributes.position;
      for(let i=0;i<a.count;i++){
        const j=(i+1)%3===0?i-2:i+1;
        if(!g.index && a.getY(i)<2 && a.getY(j)<2) {
          const dx=a.getX(j)-a.getX(i),dz=a.getZ(j)-a.getZ(i);
          const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/0.32));
          for(let k=1;k<steps;k++)inspect([a.getX(i)+k*dx/steps,a.getZ(i)+k*dz/steps],0,m.name);
        }
        if(a.getY(i)<2)inspect([a.getX(i),a.getZ(i)],0,m.name);
      }
    }
    for(const [x,z] of ctx.state.EXTRA_TREES)inspect([x,z],0.75,'trunk');
    for(const [x,,z,,s] of shrubs)inspect([x,z],s*0.5,'shrub');
    inspect(f.P(...pylonMount),0.75,'directory');
    t.diagnostic(JSON.stringify({n, min, worst,trees:ctx.state.EXTRA_TREES.length, shrubs:shrubs.length}));
    assert.ok(min>=0.4);
  });
}


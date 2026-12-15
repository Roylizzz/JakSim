import test from 'node:test';
import assert from 'node:assert/strict';
import { createLateShrubIntake } from '../src/world/vegetation/late-shrub-intake.js';
import { THAMRIN_CFD_SHOWCASE_CURATION as meta } from '../src/world/landmarks/thamrin-cfd-showcase.js';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pointInRing, distToRingBoundary } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { buildExecutiveBase, buildExecutiveTower } from '../src/world/landmarks/thamrin-executive.js';
const palette = Object.fromEntries('white paving grey stone dark aqua glass wood ochre aluminium water lawn soil magenta warm asphalt'.split(' ').map(k=>[k,k]));
const load=async (atlas,tiny=false)=>{
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const xy=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const near=pts=>pts.some(([x,z])=>x>-1310&&x<-1150&&z>1280&&z<1470);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&near(xy(r.p)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,xy(r.p),tiny))}));
  const intel=createRoadCorridorIndex(roads);
  ctx.roadIntel=intel;
  const gap=(x,z)=>intel.minGroundEdgeClearance(x,z,{maxDist:8});
  const ringFor=id=>ctx.orient(data.find(r=>r.id===id).r.map(xy))[0];
  const podium=ringFor('w849812136'), tower=ringFor('w849812135');
  const meshes=[], shrubs=[];
  ctx.streetStreamer={enqueueShrubs(k,a){shrubs.push(...a);}};
  ctx.LMK={put(mat,g,fid){meshes.push({mat,g,fid});}};
  buildExecutiveBase(ctx,{fid:10,ring:podium},palette);
  buildExecutiveTower(ctx,{fid:11,ring:tower},palette);
  return {ctx,podium,tower,meshes,shrubs,gap};
};

for (const atlas of ['world','world-canonical']) test('Thamrin Executive: '+atlas, async t=>{
  const {ctx,podium,tower,meshes,shrubs,gap} = await load(atlas);
  const f=ctx.LK.frame(-1241.5,1360,ctx.LK.dominantWallAngle(podium));
  const p=f.P;
  let minY=Infinity,maxY=-Infinity,closest=Infinity,tris=0;
  const surfaces=[],hits=new Set();
  for (const {mat,g,fid} of meshes) {
    assert.ok(mat && [10,11].includes(fid));
    const a=g.attributes.position,index=i=>g.index?g.index.getX(i):i;
    const count=g.index?.count??a.count;
    assert.ok(a.array.every(Number.isFinite));
    tris+=count/3;
    for (let i=0;i<a.count;i++) {
      const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
      minY=Math.min(minY,y);maxY=Math.max(maxY,y);
      if (y<8) closest=Math.min(closest,gap(x,z));
      if (y>31.5) {
        const host = fid===10?podium:tower;
        if (!pointInRing(x,z,host) && distToRingBoundary(x,z,host)>.18)
          hits.add('overhang '+[x,y,z]);
      }
    }
    for (let i=0;i<count;i+=3) {
      const tri=[index(i),index(i+1),index(i+2)];
      const y=a.getY(tri[0]);
      if (!tri.every(j=>Math.abs(a.getY(j)-y)<.001)) continue;
      const xz=tri.map(j=>[a.getX(j),a.getZ(j)]);
      const [[ax,az],[bx,bz],[cx,cz]]=xz;
      if (Math.abs((ax-bx)*(az-cz)-(ax-cx)*(az-bz))<.00001) continue;
      surfaces.push({xz,y,fid,mat,g});
    }
    g.computeBoundingBox();
  }
  const supported=(name,x,z,y)=>assert.ok(surfaces.some(s=>s.mat===name&&
    Math.abs(s.y-y)<.005&&pointInRing(x,z,s.xz)),'no '+[name,x,y,z]);
  const clear=(x,z,y1,y2)=>assert.ok(!surfaces.some(({g,xz})=>{
    const {min,max}=g.boundingBox;
    return x>min.x && x<max.x && z>min.z && z<max.z && max.y>y1 && min.y<y2
      && pointInRing(x,z,xz);
  }),'obstruction at '+[x,y1,z]);
  await t.test('L-shaped slab retains the pool court and lower west return',()=>{
    assert.deepEqual([...hits],[]);
    assert.ok(meta.w849812136.own && meta.w849812135.own);
    assert.ok(Math.abs(maxY-meta.w849812135.h)<.01 && Math.abs(minY+.15)<.01);
    assert.ok(tris<15000);
    for (const [u,v] of [[7,10],[6.5,15],[7,21],[13,7]]) {
      const [x,z]=p(u,v);
      supported('water',x,z,31.81);
      assert.ok(!pointInRing(x,z,tower));
      assert.ok(!surfaces.some(s=>s.y>32&&pointInRing(x,z,s.xz)));
    }
    supported('wood',...p(13.41,18.2),31.69);
    supported('water',...p(25,50),32.30);
    for(const [u,v,y] of [[25,12,176.88],[8,33,161.36]])
      supported('stone',...p(u,v),y);
    assert.ok(!surfaces.some(s=>s.fid===11 && s.y>168 && pointInRing(...p(9,35),s.xz)));
  });
  await t.test('shared-lane thresholds, actual open parking tiers and west-facing pylon',()=>{
    assert.ok(closest>=-.002,'mesh enters service lane '+closest);
    for(let u=-6.45;u<-.21;u+=.32) {
      supported('paving',...p(u,32.29),.20);
      clear(...p(u,32.29),.33,2.6);
    }
    for(let v=-3.95;v<7.7;v+=.3) {
      supported('asphalt',...p(18.3,v),v<.29?.16:.185);
      clear(...p(18.3,v),.46,3.22);
    }
    const mast=meshes.find(({mat})=>mat==='magenta').g.boundingBox;
    assert.ok(mast.max.x < -1245 && mast.min.z > 1379 && mast.min.y>1);
    assert.ok(ctx.WORLD_ANCHORS.parkedVehicles.length>=12);
    for(const car of ctx.WORLD_ANCHORS.parkedVehicles) {
      const center=ctx.LK.frame(car.x,car.z,-car.yaw);
      for (const [x,z] of ctx.LK.rect(center,-2.35,2.35,-1,1)) {
        supported('white',x,z,car.y);
        clear(x,z,car.y+.05,car.y+1.66);
      }
    }
  });
  await t.test('native planters are supported above grade; ground planting stays off streets',()=>{
    const cfgs=['shrub','shrubPucuk'].map(key=>({key}));
    const intake=createLateShrubIntake({cells:[],cfgs,cellSize:280,
      allow:([x,,z])=>gap(x,z)>.72&&!pointInRing(x,z,podium)});
    assert.equal(intake.enqueue('thamrin-executive',shrubs),shrubs.length);
    assert.ok(shrubs.length>74);
    for (const [x,y,z] of shrubs) supported('soil',x,z,y);
    for (const [x,z,sp,,,mode,y] of ctx.state.EXTRA_TREES) {
      if (y<1) assert.ok(gap(x,z)>2 && !pointInRing(x,z,podium));
      if (y>40) { assert.equal(sp,'semak_tropis');supported('stone',x,z,y); }
      else supported(y<.3?'lawn':'soil',x,z,y);
      assert.equal(mode,3);
    }
  });
  t.diagnostic([tris+' triangles',closest.toFixed(3)+' m street gap',ctx.state.EXTRA_TREES.length+' native canopy/understory',shrubs.length+' street shrubs',ctx.WORLD_ANCHORS.parkedVehicles.length+' garage cars'].join(', '));
  for (const {g} of meshes) g.dispose();
});

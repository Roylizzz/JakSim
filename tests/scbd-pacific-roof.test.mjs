import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { intersection } from 'martinez-polygon-clipping';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pointInRing, distToRingBoundary } from '../src/world/arch/tectonic-kernel.js';
import { pacificPlaceKit } from '../src/world/landmarks/scbd-pacific-place.js';
import { PP_SOIL, pacificPlanting, pacificRoofPerimeter } from '../src/world/landmarks/scbd-pacific-roof.js';

const closed=ring=>[ring.concat([ring[0]])];
for (const suffix of ['','-canonical']) test('Pacific Place: shared roof has one outside rim and clear planted returns '+suffix,async()=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const get=id=>data.find(r=>r.id===id);
  const ring=id=>{
    const rec=get(id), p=rec.r?.[0]||rec.p;
    return Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  };
  const ctx={REC:{b:[]},state:{},WORLD_ANCHORS:{},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const palette=Object.fromEntries('cream metal bronze gold wood warm clear shadow glass stone white court field green water heli roof'.split(' ').map(m=>[m,m]));
  const mall=ring('w125583159'),north=ring('w1039442041');
  const outer=pacificRoofPerimeter(mall,north);
  const area=r=>Math.abs(ctx.areaR(r));
  assert.ok(Math.abs(area(outer)-area(mall)-area(north))<1e-5);
  const beds=[],soil=[],machines=[],slabs=[];
  let rims=0,triangles=0,phase='podium';
  const ext=ctx.LK.ext;
  ctx.LK.ext=(rings,a,b)=>{
    const g=ext(rings,a,b);
    g.userData.outline=rings[0];
    return g;
  };
  ctx.LMK={put(m,g,fid){
    const pos=g.attributes.position;
    assert.ok(m&&[5,6].includes(fid)&&pos.array.every(Number.isFinite));
    triangles+=(g.index?.count??pos.count)/3;
    g.computeBoundingBox();
    const {min,max}=g.boundingBox;
    if(phase==='podium'){
      if(m==='gold') {
        rims++;
        for(let i=0;i<pos.count;i++)
          assert.ok(distToRingBoundary(pos.getX(i),pos.getZ(i),outer)<.32,'parapet crossed the shared courtyard');
      } else slabs.push(fid);
    } else {
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),z=pos.getZ(i);
        assert.ok(pointInRing(x,z,outer)&&distToRingBoundary(x,z,outer)>1.8,'outside supported roof '+[x,z]);
      }
      if(phase==='garden') {
        if(m==='stone'&&max.y>PP_SOIL) beds.push(g.userData.outline);
        if(m==='green'&&Math.abs(max.y-PP_SOIL)<.001) soil.push(g.userData.outline);
      }
      if(phase==='east'&&max.z<4530) machines.push([[min.x,min.z],[max.x,min.z],[max.x,max.z],[min.x,max.z]]);
    }
    g.dispose();
  }};
  const pp=pacificPlaceKit(ctx,palette);
  pp.podium({fid:5,ring:mall},{fid:6,ring:north});
  assert.equal(rims,1);
  assert.deepEqual(slabs,[5,6]);
  phase='garden';
  pp.parterre(5);
  phase='east';
  pp.roofEast({fid:5});
  assert.ok(triangles<6500&&beds.length>=10&&machines.length>0);
  const conflicts=[...machines,pp.site.pool.outline,...['w1505237984','w1505237986','w1244589747','w1244589748'].map(ring)];
  for(const bed of beds) {
    for(const r of conflicts) {
      const overlap=intersection(closed(bed),closed(r));
      assert.ok(!overlap?.some(([p])=>area(p)>.0001),'bed intrudes on court, tower, service plant or another bed');
    }
    conflicts.push(bed);
  }
  const {trees,shrubs}=pacificPlanting();
  assert.ok(trees.length>0&&shrubs.length>0);
  for(const [x,z] of [...trees,...shrubs])
    assert.ok(soil.some(r=>pointInRing(x,z,r)&&distToRingBoundary(x,z,r)>.75),'root has no soil '+[x,z]);
  // Check planting exclusion, not path elevation. Some projected axes
  // actually terminate inside the atrium and must not be drawn across it.
  for(let k=0;k<20;k++){
    const id='w'+(1505324299+k), path=ring(id), halfWidth=get(id).w/2;
    assert.equal(get(id).c,'footway');
    for(let i=1;i<path.length;i++){
      const [x,z]=path[i-1],dx=path[i][0]-x,dz=path[i][1]-z;
      const n=Math.ceil(Math.hypot(dx,dz)*4);
      for(let j=0;j<=n;j++){
        const u=x+dx*j/n,v=z+dz*j/n;
        for(const bed of beds)
          assert.ok(!pointInRing(u,v,bed)&&distToRingBoundary(u,v,bed)>halfWidth+.125,'blocked return '+id);
      }
    }
  }
});

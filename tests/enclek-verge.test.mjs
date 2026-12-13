import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { pointInRing, distToRingBoundary } from '../src/world/arch/tectonic-kernel.js';
import { repairPetojoRoadSeams, filletGroundRoad } from '../src/world/roads.js';
import { initEnclekVerge, enclekVergePlan } from '../src/world/landmarks/enclek-verge.js';
import { GROUND } from '../src/world/landmarks/paspampres-site-plan.js';

const materials = Object.fromEntries('white black paver stone steel asphalt turf rfBrown'.split(' ').map(m=>[m,m]));
const hit = (x,z) => Math.hypot(x+1112,z+1103)<110;
const distance = (x,z,rings) => Math.min(...rings.map(r => pointInRing(x,z,r) ? -1 : distToRingBoundary(x,z,r)));
const close = (a,b,eps=.001) => assert.ok(Math.abs(a-b)<eps, a+' != '+b);

test('No freestanding frontage without the actual Enclek XIV surface', () => {
  assert.deepEqual(initEnclekVerge({ROADS:[]}),[]);
  const r={id:'w28934604',w:3};
  for (const bad of [{y:1},{underpass:true},{tn:true}]) {
    assert.deepEqual(initEnclekVerge({ROADS:[{r:{...r,...bad}}]}),[]);
  }
  assert.deepEqual(initEnclekVerge({ROADS:[{r,pl:{p:[[0,0],[38,0]]}}]}),[]);
});

for(const variant of ['world','world-canonical']) {
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+variant+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const pts2=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const near=r=>pts2(r).some(([x,z])=>hit(x,z));
  const b=data.filter(r=>r.k==='b' && near(r.r[0]));
  const lots=b.map(r=>pts2(r.r[0]));
  const roads=data.filter(r=>r.k==='r' && !r.y && near(r.p));
  repairPetojoRoadSeams(roads,q);
  for(const lite of [false,true]) test(variant+(lite?' lite':' desktop')+' · kerb follows asphalt; drain, mural toe and graded planting fit the same bend',async()=>{
    const ctx={patch:m=>m,Qd:q,pts2,state:{},REC:{b},CFG:{mobileLite:lite}};
    initMath(ctx); await initLandmarkToolkit(ctx);
    const y=.34+(28934604%17)/17*.014;
    ctx.ROADS=roads.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),lite)),y0:y}));
    const before=JSON.stringify(ctx.ROADS);
    const intel=ctx.roadIntel=createRoadCorridorIndex(ctx.ROADS);
    const id='w28934604', self={includeIds:new Set([id]),maxDist:16};
    const others={excludeIds:new Set([id]),maxDist:16,driveOnly:false};
    const clearance=(x,z,r)=>intel.minGroundEdgeClearance(x,z,r);
    assert.ok(b.some(r=>r.id==='ov_2aca308100'));
    for(const target of [id,'w1108814694','w496643310']) assert.ok(roads.some(r=>r.id===target));
    const {at,stations}=enclekVergePlan(ctx);
    const shrubs=[], kerb=[], vertices=[];
    ctx.streetStreamer={enqueueShrubs(owner,rows){
      assert.equal(owner,'enclek-xiv-verge'); shrubs.push(...rows);
    }};
    ctx.LMK={put(m,g,fid){
      assert.equal(fid,71); assert.ok(materials[m]);
      const p=g.attributes.position;
      assert.ok(p.count && p.array.every(Number.isFinite));
      for(let j=0;j<p.count;j++) {
        const x=p.getX(j),h=p.getY(j),z=p.getZ(j);
        assert.ok(clearance(x,z,self)>=-.0002,'road overlap '+[x,z]);
        assert.ok(clearance(x,z,others)>2,'junction '+[x,z]);
        assert.ok(distance(x,z,lots)>.1,'footprint '+[x,z]);
        vertices.push([x,h,z]);
        if ((m==='white'||m==='black') && Math.abs(clearance(x,z,self)-.05)<.005 && h>y) kerb.push([x,h,z]);
      }
      g.dispose();
    }};
    const wall=initEnclekVerge(ctx,71,materials);
    assert.equal(JSON.stringify(ctx.ROADS),before);
    assert.ok(wall.length>=3 && wall.length<=5);
    assert.ok(vertices.length<6500);
    assert.ok(lite ? kerb.length>100 : kerb.length===0,'do not duplicate desktop kerb');
    assert.ok(kerb.every(([,h])=>Math.abs(h-y-.075)<.001));
    const path = new ctx.PL(wall);
    assert.ok(path.L>32.5 && path.L<33.5);
    for(let s=0;s<path.L;s+=.2) {
      const [x,z]=path.at(s);
      close(clearance(x,z,self),1.83,.005);
      assert.ok(clearance(x,z,others)>3.5);
    }
    for(const s of stations) {
      const section=at(s);
      for(const [d,h] of [[.27,.275],[.87,.269],[1.34,.265],[1.59,.265],[1.83,.265],[3.07,.29]]) {
        const [x,,z]=section(d,h);
        // The distance index has round joints. The renderer uses a miter,
        // so compare it separately to the real ribbon to sub-mm precision.
        close(clearance(x,z,self),d,.005);
        const road=ctx.ROADS.find(it=>it.r.id===id);
        const rail=road.pl.offset(-(road.r.w/2+d));
        const j=road.pl.c.findIndex(c=>c>=s);
        const u=(s-road.pl.c[j-1])/(road.pl.c[j]-road.pl.c[j-1]);
        const [rx,rz]=rail.at(rail.c[j-1]+u*(rail.c[j]-rail.c[j-1]));
        close(Math.hypot(x-rx,z-rz),0,.0001);
        assert.ok(vertices.some(([vx,vh,vz])=>Math.hypot(vx-x,vh-h,vz-z)<.001),'unjoined edge '+[s,d,h]);
      }
    }
    const back=vertices.filter(([,h])=>Math.abs(h-.15)<.001);
    assert.ok(back.some(([x,,z])=>distToRingBoundary(x,z,GROUND)<.001));
    assert.ok(back.some(([x,,z])=>distToRingBoundary(x,z,GROUND)>1));
    assert.equal(shrubs.filter(([,h])=>h>.5).length,7);
    assert.ok(shrubs.length>25 && shrubs.length<60);
    for(const row of shrubs) {
      const [x,h,z,,w]=row;
      assert.ok(row[10].startsWith('shrub') && row.slice(0,10).every(Number.isFinite));
      assert.ok(distance(x,z,lots)>w);
      const d=clearance(x,z,self);
      assert.ok(d-w>1.30 && Math.abs(d-1.83)>w+.16);
      if(h>.5) { close(d,1.47); close(h,.575); }
    }
    const trees=ctx.state.EXTRA_TREES;
    assert.ok(trees.length>=2);
    for(const [x,z,sp,scale] of trees) {
      assert.ok(scale>0 && sp==='glodokan');
      assert.ok(distance(x,z,lots)>1.9 && clearance(x,z,self)>4);
    }
  });
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { buildPlazaGardens, buildThamrinVerge, PI_BEDS, PI_HARDSTAND } from '../src/world/landmarks/plaza-indonesia-gardens.js';
import { HYATT_APPROACH } from '../src/world/landmarks/grand-hyatt-arrival.js';
import { inPoly, distToRing } from '../src/world/landmarks/club-olympus-plan.js';
import { rectIndex } from '../src/world/vegetation/rect-index.js';
import { computeTreeInstanceScale, effectiveCrownRadius, WALL_CLEARANCE_M } from '../src/world/vegetation/tree-clearance.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { mrtPortalPlan, mrtBuildingBlocker } from '../src/world/streetscape/mrt-portals-plan.js';

const trees=[], shrubs=[], solids=[], posts=[];
const ctx={ REC:{b:[]},patch:m=>m,state:{EXTRA_TREES:trees} };
initMath(ctx);
await initLandmarkToolkit(ctx);
const mat = name=>new MeshBasicMaterial({name});
const gg = Object.fromEntries(['matGraniteCurb','matSoilMulch','matPedGranite','matDrainGrate'].map(k=>[k,mat(k)]));
gg.emitBollard=(x,z)=>posts.push([x,z]);
ctx.LMK={put(m,g,id){
  assert.ok(m && id===218);
  assert.ok(g.attributes.position.array.every(Number.isFinite));
  solids.push(new Mesh(g,m));
}};
const prev=globalThis.window;
try {
  globalThis.window={__EXTRA_SHRUBS:shrubs};
  buildPlazaGardens(ctx,gg,218);
} finally {
  if(prev===undefined)delete globalThis.window;
  else globalThis.window=prev;
}
const soil=solids.filter(m=>m.material===gg.matSoilMulch);
const ramp=[...HYATT_APPROACH.map(p=>p.slice(0,2)),...HYATT_APPROACH.map(p=>p.slice(2,4)).reverse()];
test('PI: raised trees still have a visible root after the district exclusion pass',()=>{
  const excludes=rectIndex(PI_HARDSTAND);
  assert.ok(excludes(-583,1183) && excludes(-525,1130),'keep the pond and ramp protected');
  for (const [x,z] of ramp) assert.ok(excludes(x,z),'ramp must exclude incidental trees');
  assert.ok(excludes(-531.1,1142)&&excludes(-521.5,1142),'keep the inner and outer ramp walls clear');
  assert.ok(trees.filter(([x,z,s])=>s===3&&x>-569&&z>1154).length>=6,'palms at both ends of the LED');
  for (const [x,z,sp,sc,,,y] of trees) {
    assert.equal(excludes(x,z),false,'later flush would zero '+x+', '+z);
    assert.ok(!inPoly(x,z,ramp));
    const ray=new Raycaster(new Vector3(x,y+.1,z),new Vector3(0,-1,0),0,.11);
    assert.equal(ray.intersectObjects(soil,false).length,1,'one bearing soil surface');
    assert.ok(Number.isFinite(computeTreeInstanceScale(0,ctx.hj(x,z),sc)));
  }
  for(const [x,y,z] of shrubs) {
    assert.ok(new Raycaster(new Vector3(x,y+.1,z),new Vector3(0,-1,0),0,.11).intersectObjects(soil,false).length,'unsupported hedge');
  }
});

for(const atlas of ['world','world-canonical']) test('PI: gardens, driveways, MRT A and BRT landing stay separate: '+atlas,t=>{
  const db=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const pts=p=>Array.from({length:p.length/2},(_,i)=>[db[0].q*p[2*i],db[0].q*p[2*i+1]]);
  const near=([x,z])=>x>-770&&x<-400&&z>750&&z<1290;
  const local=db.filter(r=>r.k==='r'&&!r.y&&r.p&&pts(r.p).some(near));
  const rs=local.map(r=>({...r,pts:filletGroundRoad(r,pts(r.p),false)}));
  const roads=createRoadCorridorIndex(rs);
  const bs=db.filter(b=>b.k==='b'&&b.r?.length&&pts(b.r[0]).some(near));
  const walls=bs.map(b=>pts(b.r[0]));
  const portal=mrtPortalPlan(roads,{blocked:mrtBuildingBlocker(bs,pts),stations:['bundaranHI']});
  assert.ok(portal.active.some(n=>n.ref==='A'));
  let min=Infinity;
  for(const [name,[x,z],[X,Z],width] of PI_BEDS) {
    const frame=ctx.LK.frame(x,z,Math.atan2(Z-z,X-x));
    for(let i=0;i<=80;i++)for(const v of [-.5,0,.5]){
      const [a,b]=frame.P(i/80*Math.hypot(X-x,Z-z),v*width);
      const d=roads.minGroundEdgeClearance(a,b,{driveOnly:false,maxDist:22});
      min=Math.min(min,d);
      assert.ok(d>.5,name+' road/footway '+d);
      assert.ok(!portal.reserved(a,b,.18)&&!inPoly(a,b,ramp),name+' intersects a portal/ramp');
      assert.ok(!walls.some(w=>inPoly(a,b,w)),name+' spills into building');
    }
  }
  for (const [x,z,sp,sc] of trees) {
    const clearance=effectiveCrownRadius(sp,computeTreeInstanceScale(0,ctx.hj(x,z),sc))+WALL_CLEARANCE_M;
    assert.ok(walls.every(w=>distToRing(x,z,w)>=clearance),'crown at '+x+', '+z);
  }
  const r=rs.find(r=>r.id==='w453439715');
  ctx.ROADS=[{r,pl:{p:r.pts},y0:.49}];
  const m={bike:mat('bike'),light:mat('dash'),tactile:mat('tactile')};
  posts.length=0;
  const start=solids.length;
  buildThamrinVerge(ctx,gg,m,218);
  const verge=solids.slice(start);
  const bike=verge.filter(o=>o.material===m.bike);
  assert.equal(bike.length,4);
  for(const o of bike){
    const p=o.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i);
      assert.ok(roads.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:5})<0,'paint must lie on asphalt');
      assert.ok([1007,1057.5,1122.5].every(cut=>Math.abs(z-cut)>2.9));
    }
  }
  assert.ok(posts.length>=6);
  for(const [x,z] of posts) assert.ok(roads.minGroundEdgeClearance(x,z,{driveOnly:false,maxDist:5})>.4&&!portal.reserved(x,z,.25),'blocked approach');
  const path=verge.filter(o=>o.material===m.tactile);
  assert.equal(path.length,2);
  assert.ok(path.every(o=>o.geometry.attributes.normal.getY(0)>.98));
  t.diagnostic(trees.length+' native trees, '+shrubs.length+' shrub anchors; nearest mapped walk/road '+min.toFixed(2)+' m');
});


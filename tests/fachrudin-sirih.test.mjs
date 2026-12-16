import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readWorld} from '../scripts/compile-sites.mjs';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {filletGroundRoad} from '../src/world/roads.js';
import {buildMillennium,buildBoulevard,buildPlazaSimas} from '../src/world/landmarks/fachrudin-sirih.js';

const sites=['w497105904','w497105903','w491571682'];
const mats=Object.fromEntries('glass sand ivory white dark gold metal roof terracotta green leaf paving stone timber pool bronze teal blue red solar'.split(' ').map(k=>[k,k]));
const visible=([x,z])=> x>-1450 && x<-1060 && z>-222 && z<96;
for(const suffix of ['', '-canonical'])for(const mobileLite of [false,true])
test('Fachrudin: hotel elbow, roof silhouettes, arrival clearances '+(suffix||'legacy')+(mobileLite?' lite':''),async t=>{
  const atlas=readWorld(suffix),q=atlas[0].q;
  const pts2=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const buildings=atlas.filter(r=>r.k==='b'&&sites.includes(r.id));
  const ctx={Qd:q,pts2,CFG:{mobileLite},REC:{b:buildings},WORLD_ANCHORS:{},state:{EXTRA_TREES:[]},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const ribbons=atlas.filter(r=>r.k==='r'&&!r.underpass&&!r.y&&pts2(r.p).some(visible))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),mobileLite))}));
  const roads=createRoadCorridorIndex(ribbons);
  const near=(x,z)=>roads.minGroundEdgeClearance(x,z,{maxDist:50,driveOnly:true});
  const parts=[],shrubs=[];
  const basic=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  ctx.streetStreamer={enqueueShrubs:(_,rows)=>shrubs.push(...rows)};
  ctx.FT=[{},{},{}];
  let triangles=0,active;
  ctx.LMK={put:(mat,g,fid,meta={})=>{
    const pos=g.attributes.position;
    assert.ok(mat&&pos.array.every(Number.isFinite));
    assert.equal(active,fid);
    triangles+=(g.index?.count||pos.count)/3;
    g.computeBoundingBox();
    const mesh=new THREE.Mesh(g,basic);
    mesh.name=meta.role;mesh.bounds=g.boundingBox;mesh.fid=fid;parts.push(mesh);
  }};
  for(const [fid,fn] of [buildMillennium,buildBoulevard,buildPlazaSimas].entries()){
    const r=buildings.find(b=>b.id===sites[fid]);
    active=fid;
    fn(ctx,{r,fid,ring:ctx.orient(r.r.map(pts2))[0]},mats);
    const h=Math.max(...parts.filter(p=>p.fid===fid).map(p=>p.bounds.max.y));
    assert.ok(Math.abs(ctx.FT[fid].top-h)<.01,'picking height '+[sites[fid],h,ctx.FT[fid].top]);
  }
  const named=(fid,name)=>parts.filter(p=>p.fid===fid&&p.name===name);
  const hit=(x,z,items,top=120)=>new THREE.Raycaster(new THREE.Vector3(x,top,z),new THREE.Vector3(0,-1,0)).intersectObjects(items,false)[0];
  assert.equal(named(0,'room-band').length,12);
  assert.equal(named(0,'pool').length,2);
  // No high wing, canopy or MEP above either piece of open water.
  for(const pool of named(0,'pool')){
    const {x,z}=pool.bounds.getCenter(new THREE.Vector3());
    assert.equal(hit(x,z,parts).object,pool);
    assert.ok(hit(x,z,named(0,'podium')).point.y>13);
  }
  assert.equal(named(1,'dome').length,5);
  assert.equal(named(1,'pool').length,0);
  assert.equal(named(1,'pitch').length,1);
  assert.equal(named(2,'collector').length,60);
  const gaps={};
  function check(label,x,z,d=0){
    const gap=near(x,z)-d;
    if(gap<0&&(!(label in gaps)||gap<gaps[label][0]))gaps[label]=[gap,x,z];
  }
  for(const p of parts){
    if(p.bounds.min.y>=3.6||p.bounds.max.y<=.26)continue;
    const pos=p.geometry.attributes.position;
    for(let i=0;i<pos.count;i++)check(p.fid+' '+p.name,pos.getX(i),pos.getZ(i));
  }
  // A long wall could straddle a driveway while its two ends are clear.
  // Sample the three forecourt loops as the simulation fillets them, not
  // just the unfilleted vertices, under a 3.6 m tall vehicle envelope.
  const driveways=new Set(['w760160310','w760160312','w760160315','w1133030765',
    'w1133030766','w1133030767','w1133030768','w1133030769','w1133030770',
    'w556959595','w674369969','w1034978361','w1487269109','w1034971074',
    'w1034971075','w1034971076','w1034971077','w1034971078','w1035892936']);
  const obstacles=parts.filter(p=>p.bounds.min.y<3.9&&p.bounds.max.y>.45);
  for(const {r,pl} of ribbons){
    if(!driveways.delete(r.id))continue;
    for(let s=0;s<pl.L;s+=.44){
      const [x,z,tx,tz]=pl.at(s);
      for(const d of [-1.16,0,1.16]){
        const u=x+tz*d,v=z-tx*d;
        const blocker=obstacles.find(p=>u>=p.bounds.min.x&&u<=p.bounds.max.x&&
          v>=p.bounds.min.z&&v<=p.bounds.max.z&&hit(u,v,[p]));
        assert.ok(!blocker,'blocked access '+[r.id,u,v,blocker?.name]);
      }
    }
  }
  assert.equal(driveways.size,0,'missing OSM access '+[...driveways]);
  const paved=parts.filter(p=>p.name==='paving');
  const cars=ctx.WORLD_ANCHORS.parkedVehicles;
  for(const c of cars){
    for(const i of [-1,1])for(const j of [-1,1]){
      const x=c.x+2.5*i*Math.cos(c.yaw)+j*1.12*Math.sin(c.yaw);
      const z=c.z-2.5*i*Math.sin(c.yaw)+j*1.12*Math.cos(c.yaw);
      check('stall',x,z);
      assert.ok(Math.abs((hit(x,z,paved,1)?.point.y??-1)-c.y)<.002,'unsupported tyre '+[x,z]);
    }
  }
  for(const [x,z] of ctx.state.EXTRA_TREES)check('root',x,z,1.16);
  for(const [x,,z] of shrubs)check('shrub',x,z,.47);
  const excluded=new Set([...sites,'ov_a52383b74c','ov_a52d967e9a','ov_1cbff644dd']);
  const neighbors=atlas.filter(r=>r.k==='b'&&!excluded.has(r.id)&&pts2(r.r[0]).some(visible)).map(r=>[r.id,pts2(r.r[0])]);
  const anchors=[...ctx.state.EXTRA_TREES,...shrubs.map(([x,,z])=>[x,z]),...cars.map(({x,z})=>[x,z])];
  for(const [x,z] of anchors){
    const conflict=neighbors.find(([,ring])=>ctx.inRing(x,z,ring));
    assert.ok(!conflict,'anchor inside '+[conflict?.[0],x,z]);
  }
  t.diagnostic(JSON.stringify({triangles,cars:cars.length,trees:ctx.state.EXTRA_TREES.length,shrubs:shrubs.length,gaps}));
  assert.deepEqual(gaps,{});
});


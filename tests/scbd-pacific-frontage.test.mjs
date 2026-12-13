import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {filletGroundRoad} from '../src/world/roads.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {buildPacificFrontage} from '../src/world/landmarks/scbd-pacific-frontage.js';
import * as THREE from 'three';
import {createJakartaUrbanProps} from '../src/world/landmarks/jakarta-urban-props.js';
import {pacificPlaceKit} from '../src/world/landmarks/scbd-pacific-place.js';
import {preparePacificRoadEdges} from '../src/world/streetscape/pacific-road-edges.js';
import {scbdPlantingMask} from '../src/world/vegetation/scbd-planting-mask.js';
import {computeTreeInstanceScale,effectiveCrownRadius,resolveTreeSpeciesIndex} from '../src/world/vegetation/tree-clearance.js';
import {PP_SOUTH_ENTRY,PP_SIDE_LANDINGS,pacificPedestrianClear} from '../src/world/streetscape/pacific-frontage-plan.js';

for(const suffix of ['', '-canonical']) test('Pacific Place exterior walk joins the three lobby approaches '+suffix, async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const points=r=>Array.from({length:r.length/2},(_,i)=>[r[i*2]*q,r[i*2+1]*q]);
  const ctx={REC:{b:[]},state:{},WORLD_ANCHORS:{},patch:m=>m};
  initMath(ctx);await initLandmarkToolkit(ctx);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&points(r.p).some(([x,z])=>x>-2100&&x<-1850&&z>4350&&z<4690))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,points(r.p),false))}));
  const streets=createRoadCorridorIndex(roads);
  const mats=Object.fromEntries('stone cream wood soil bronze gold navy white'.split(' ').map(m=>[m,m]));
  let tri=0,regions=new Set();
  const meshes=[], planted=[], material=new THREE.MeshBasicMaterial();
  ctx.roadIntel=streets;
  // Match the road render pass service stagger; retain both atlases' fillets.
  for(const rd of roads) if(rd.r.c==='service') rd.y0=.302+(Number(rd.r.id.slice(1))%17)/17*.014;
  ctx.pacificRoadEdges=preparePacificRoadEdges(q,roads);
  const mask=scbdPlantingMask(ctx);
  ctx.streetStreamer={enqueueShrubs(key,plants){
    assert.equal(plants.every(p=>p.length===11&&!pacificPedestrianClear(p[0],p[2],.5)),true,key);
    planted.push(...plants);
  }};
  ctx.LMK={put(m,g,fid) {
    assert.equal(fid,34);assert.ok(m);
    const p=g.getAttribute('position');tri+=(g.index?.count??p.count)/3;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      assert.ok([x,y,z].every(Number.isFinite));
      if(y<2.6) {
        const gap=streets.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:12});
        assert.ok(gap>-.025,'parcel enters carriageway: '+JSON.stringify({m,x,y,z,gap}));
      }
      regions.add(z>4620?'south':x<-1955?'west':'east');
    }
    meshes.push(new THREE.Mesh(g,material));
  }};
  buildPacificFrontage(ctx,34,mats);
  assert.deepEqual(regions,new Set(['south','east','west']));
  assert.ok(tri<5000&&planted.length>=18);
  const {origin:[x],curb:[,z]}=PP_SOUTH_ENTRY;
  for(let d=4633;d<=z;d+=.45) assert.ok(pacificPedestrianClear(x,d,.12));
  assert.ok(!pacificPedestrianClear(x,4652.75));
  // Use the actual shelter, lobby structures and one-way lanes together.
  ctx.LMK.put=(_,g)=>meshes.push(new THREE.Mesh(g,material));
  const [sx,sz]=PP_SOUTH_ENTRY.shelter;
  const props=createJakartaUrbanProps({...ctx,archSolidPBR:m=>m});
  props.putHalteFeeder(...PP_SOUTH_ENTRY.shelter,34);
  const pp=pacificPlaceKit(ctx,mats);
  pp.south({fid:34});
  for(const id of ['w1505405302','w1506002548']) {
    const ring=ctx.orient([points(data.find(r=>r.id===id).r[0])])[0];
    pp.lobby(id,{fid:34,ring});
  }
  const ray=new THREE.Raycaster(), down=new THREE.Vector3(0,-1,0),up=new THREE.Vector3(0,1,0);
  function surface(px,pz,h,dir=down){
    ray.set(new THREE.Vector3(px,h,pz),dir);
    return ray.intersectObjects(meshes,false)[0]?.point.y;
  }
  for(const [px,py,pz] of planted) assert.ok(Math.abs(surface(px,pz,1.5)-py)<.002,'floating shrub '+[px,pz]);
  assert.equal(ctx.state.EXTRA_TREES.length,2);
  for(const [px,pz,species,sc,,,y] of ctx.state.EXTRA_TREES){
    const radius=effectiveCrownRadius(resolveTreeSpeciesIndex(species),computeTreeInstanceScale(0,ctx.hj(px,pz),sc));
    assert.ok(Math.abs(surface(px,pz,2)-y)<.002,'ungrounded palm');
    assert.ok(!pacificPedestrianClear(px,pz,radius));
    assert.ok(Math.hypot(Math.max(0,Math.abs(sx-px)-3.1),Math.max(0,Math.abs(sz-pz)-1.26))>radius+.42,'tree inside shelter');
    assert.ok(streets.minGroundEdgeClearance(px,pz)>radius+.42);
  }
  for(let u=-3.1;u<=3.1;u+=.31) for(let v=-1.2;v<=1.26;v+=.2) {
    assert.ok(mask.owns(sx+u,sz+v),'shelter exposed to scatter');
    assert.ok(!pacificPedestrianClear(sx+u,sz+v-.1),'shelter blocks path');
  }
  let samples=0;
  function check(px,pz) {
    const y=surface(px,pz,2);
    assert.ok(y>.20&&y<.39,'missing floor or obstruction '+[px,pz,y]);
    assert.ok((surface(px,pz,.42,up)??Infinity)>2.5,'insufficient headroom '+[px,pz]);
    assert.ok(mask.owns(px,pz),'exposed route '+[px,pz]);
    samples++;
    return y;
  }
  for(const du of [-2,0,2]) for(let d=4633;d<4650.56;d+=.16) check(x+du,d);
  for(let a=sx;a<=x;a+=.15) check(a,4647.65);
  for(let d=sz+.36;d<=4650.81;d+=.084) check(sx,d);
  for(let a=PP_SOUTH_ENTRY.arcade[0]+.9;a<PP_SOUTH_ENTRY.arcade[1]-.9;a+=.23) check(a,4637.55);
  const S=PP_SIDE_LANDINGS;
  for(const [base,side] of [[-1900.78,1],[-2010.5,-1]]) for(const d of [-S.offset,S.offset]) {
    for(const du of [-1.55,0,1.55]){
      const at=v=>check(base+side*v,S.z+d+du);
      for(let v=1.45;v<9.52;v+=.095) at(v);
      for(const v of [7.65,8.49]) assert.ok(Math.abs(at(v-.01)-at(v+.01))<.003,'ramp lip');
    }
  }
  t.diagnostic(JSON.stringify({tri,samples,shrubs:planted.length,trees:ctx.state.EXTRA_TREES.length}));
  for(const mesh of meshes)mesh.geometry.dispose();
  material.dispose();
});

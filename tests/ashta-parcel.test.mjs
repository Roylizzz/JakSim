import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { pointInRing, safeInset, offR } from '../src/world/arch/tectonic-kernel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { buildAshtaDistrict8, ASHTA_PLAN } from '../src/world/landmarks/ashta-district8.js';
import { ashtaOverlaps } from '../src/world/landmarks/ashta-podium-plan.js';
import { buildDistrict8EastWalk } from '../src/world/landmarks/district8-east.js';
import { D8_OUTDOOR_DECKS, SCBD_GROUND_PADS } from '../src/world/landmarks/scbd-outer-district-plan.js';
import { buildLanghamArrival, buildLanghamCourt } from '../src/world/landmarks/langham-court.js';

const read = path => readFileSync(new URL('../'+path, import.meta.url));
const hotel='w498714775', langham='w513330871';
const conflicts=['ov_141572984a','ov_62a76863b4','ov_93b169b7d1'];
test('ASHTA overlap guard is upstream of generic rendering and honours the active host',()=>{
  const src=read('src/world/buildings/osm-buildings.js').toString();
  assert.match(src,/ashtaOverlaps\(REC.b, pts2\)/);
  assert.match(src,/if \(ashtaDuplicate\(r\)\) \{ r\._skipOverlap = true; continue; \}/);
  assert.match(read('src/world/landmarks/scbd-district-env.js').toString(),/addDet\('w498714775', \(b\) => \{\s*buildAshtaDistrict8/);
});

for (const suffix of ['', '-canonical']) test('D8 door axes, gallery continuity, owner separation '+(suffix||'default'),async t=>{
  const ctx={REC:{b:[],p:[]},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m,state:{},WORLD_ANCHORS:{},BID:new Map()};
  initMath(ctx); await initLandmarkToolkit(ctx);
  const raw=JSON.parse(gunzipSync(read('public/compiled/world'+suffix+'.json.gz')));
  const q=raw[0].q;
  const decode=flat=>Array.from({length:flat.length/2},(_,i)=>[flat[2*i]*q,flat[2*i+1]*q]);
  const near=pts=>pts.some(([x,z])=>x>-2420&&x<-2170&&z>4740&&z<5160);
  const roads=raw.filter(r=>r.k==='r'&&!r.y&&near(decode(r.p)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  const intel=createRoadCorridorIndex(roads);
  const atlas=raw.filter(r=>r.k==='b'&&near(decode(r.r[0])));
  const skip=ashtaOverlaps(atlas,decode);
  assert.deepEqual(atlas.filter(skip).map(b=>b.id).sort(),conflicts);
  assert.equal(atlas.filter(ashtaOverlaps(atlas.filter(b=>b.id!==hotel),decode)).length,0);
  const sample=atlas.find(b=>b.id===conflicts[0]);
  assert.ok(!skip({...sample,n:'Named shop'}));
  assert.ok(!skip({...sample,r:[[...sample.r[0],0,0]]}));
  const walls=new Map(atlas.filter(r=>!skip(r)).map(r=>[r.id,decode(r.r[0])]));
  assert.ok(walls.has(hotel)&&walls.has(langham));
  const signs=[],shrubs=[],hits=new Set(),routes=[],baths=[];
  const marker=(f,u,v,y,dir,name)=>signs.push({f,u,v,y,dir,name});
  let triangles=0,drive=Infinity;
  const {cx,cz,ang}=ASHTA_PLAN.northFrame;
  const nf=ctx.LK.frame(cx,cz,ang);
  ctx.streetStreamer={enqueueShrubs:(key,rows)=>shrubs.push(...rows)};
  ctx.LMK.put=(mat,g,fid)=>{
    assert.ok(mat && [hotel,langham].includes(fid));
    const p=g.attributes.position;
    assert.ok(p.count && p.array.every(Number.isFinite));
    triangles+=(g.index?.count??p.count)/3;
    const pts=[];
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
      const d=intel.minGroundEdgeClearance(x,z,{maxDist:4});
      drive=Math.min(drive,d);
      for (const [id,rg] of walls) if(id!==fid && id!==ASHTA_PLAN.eternity.id && pointInRing(x,z,rg)) hits.add(id);
      if(mat==='pool' || mat==='matWaterRef') pts.push([x,y,z]);
    }
    if(pts.length) baths.push([fid,pts]);
    if(fid===hotel && p.count<=96) {
      const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
      routes.push(m);
    }
    g.dispose();
  };
  const materials=new Proxy({}, {get:(t,k)=>k});
  buildLanghamArrival(ctx,langham,walls.get(langham),materials,marker);
  buildLanghamCourt(ctx,langham,D8_OUTDOOR_DECKS[1],{...Object.fromEntries(
    ['stone','light','teak','glass','bronze','glow'].map(k=>[k,k])),water:'pool'});
  const langSign=signs.find(s=>s.name==='THE LANGHAM');
  assert.ok(langSign.dir===-1 && langSign.f.v[1]>.98);
  assert.equal(baths.length,1);
  const span=Math.max(...baths[0][1].map(([x,,z])=>x*Math.cos(D8_OUTDOOR_DECKS[1].ang)+z*Math.sin(D8_OUTDOOR_DECKS[1].ang)))
    -Math.min(...baths[0][1].map(([x,,z])=>x*Math.cos(D8_OUTDOOR_DECKS[1].ang)+z*Math.sin(D8_OUTDOOR_DECKS[1].ang)));
  assert.ok(Math.abs(span-20.2)<.01);
  // Keep the landmark toolkit geometry real; stub only the surrounding
  // tower shell, sign helper, PBR patching and visibility-dependent gates.
  const deps=new Proxy({
    rectFrameOf:()=>Object.assign(ctx.LK.frame(-2294.13,5077.27,.20),{hW:22.49,hL:16.48}),
    insetRing:safeInset,outsetRing:offR,hollowRimMiter:ctx.LK.hollowParapet,recessedShell:()=>{},
    putFrame3DText:marker,pushWindTree:()=>{},hitsScbdRoad:()=>false,
    extShapeOnFrame:(s,f,a,b)=>new THREE.ExtrudeGeometry(s,{depth:b-a,bevelEnabled:false})
      .rotateX(-Math.PI*.5).rotateY(f.ry).translate(f.cx,a,f.cz),
  },{get:(obj,k)=>obj[k]??k});
  Object.assign(ctx,{box:ctx.LK.box,cyl:ctx.LK.cyl,ext:ctx.LK.ext,matAndesite:'stone'});
  ctx.LMSKIP=new Set(); ctx.Qd=q;
  buildAshtaDistrict8(ctx,deps,{fid:hotel,ring:walls.get(hotel)});
  assert.ok(signs.some(s=>s.name==='SCBD LOBBY'&&s.dir===-1));
  assert.ok(baths.some(([id,pts])=>id===hotel&&pts.every(p=>p[1]>24)));
  assert.ok(shrubs.length>90);
  t.diagnostic(JSON.stringify({triangles,drive,hits:[...hits]}));
  assert.deepEqual([...hits],[]);
  assert.ok(drive>0,'road clearance '+drive);
  // Three independent longitudinal rays across 3m of pedestrian width.
  // No missing slab, high kerb, railing, table, or pergola bench on route.
  const down=new THREE.Vector3(0,-1,0);
  for(const u of [-1.5,0,1.5]) for(let v=.07;v<63.16;v+=.23) {
    const [x,z]=nf.P(u,v);
    const ray=new THREE.Raycaster(new THREE.Vector3(x,22.51,z),down,0,3.0);
    const hit=ray.intersectObjects(routes,false)[0];
    const expected=20.16+Math.max(0,v-56.65)*.34/6.48;
    assert.ok(hit && Math.abs(hit.point.y-expected)<.03,'walk '+[u,v,hit?.point.y]);
  }
  // The real glass and steel meshes (not just entrance labels) must
  // leave the centre clear into the recessed lobby and its sides glazed.
  const into=new THREE.Vector3(nf.v[0],0,nf.v[1]);
  for(const u of [-1.6,0,1.6,3.12]) for(const y of [.52,1.5,2.7]) {
    const ray=new THREE.Raycaster(new THREE.Vector3(...nf.P3(u,-22,y)),into,0,10.8);
    const hit=ray.intersectObjects(routes,false)[0];
    if (u===3.12) assert.ok(hit && hit.distance>6.5&&hit.distance<7.1,'sidelight');
    else assert.ok(!hit,'blocked portal '+[u,y,hit?.distance]);
  }
  // Check both approaches around the fountain, then the graded threshold.
  for(const u of [-5.6,5.6,-1.55,0,1.55]) {
    const shoulder=Math.abs(u)>5;
    for(let v=shoulder?-29.8:-22.0;v<(shoulder?-17.5:-11.0);v+=.19) {
      const ray=new THREE.Raycaster(new THREE.Vector3(...nf.P3(u,v,3.1)),down,0,3);
      const hit=ray.intersectObjects(routes,false)[0];
      const expected=.33+.08*Math.min(1,Math.max(0,(v+17.2)/2.2));
      assert.ok(hit&&Math.abs(hit.point.y-expected)<.006,'apron '+[u,v,hit?.point.y]);
    }
  }
  for(const [id,w,v0,v1] of [['syn_ashta_north',45.6,-15,15],['syn_ashta_conn',20.4,13.32,63.05]]) {
    const matches=ctx.REC.p.filter(r=>r.id===id);
    assert.equal(matches.length,1);
    assert.ok(ctx.LMSKIP.has(id));
    const ring=decode(matches[0].r[0]);
    for (const u of [-w/2,w/2]) for (const v of [v0,v1]) {
      const [x,z]=nf.P(u,v);
      assert.ok(ring.some(([px,pz])=>Math.max(Math.abs(px-x),Math.abs(pz-z))<=q*.5),id);
    }
  }
  // Pool 9 is a long water surface with an adjacent, unobstructed walk.
  // Exclude the separate narrow waterfall and ground-level water wall.
  const pf=ctx.LK.frame(-2305.5,5052,.2);
  const spanOn=(pts,axis)=>{
    const values=pts.map(([x,,z])=>axis[0]*x+axis[1]*z);
    return Math.max(...values)-Math.min(...values);
  };
  const surfaces=baths.filter(([id,pts])=>id===hotel && pts.every(p=>p[1]>24)
    && spanOn(pts,pf.u)>1);
  assert.equal(surfaces.length,1);
  const water=surfaces[0][1];
  assert.ok(spanOn(water,pf.v)>2.6*spanOn(water,pf.u));
  for(const u of [33.76,34.6,35.5]) for(let v=7;v<25.8;v+=.17) {
    const ray=new THREE.Raycaster(new THREE.Vector3(...pf.P3(u,v,27.2)),down,0,3.2);
    const hit=ray.intersectObjects(routes,false)[0];
    assert.ok(hit&&Math.abs(hit.point.y-24.14)<.005,'pool walk '+[u,v,hit?.point.y]);
  }
  for(const m of routes) m.material.dispose();

  // Overture buildings are missing from the raw OSM-only check. Exercise
  // both compiled variants, including the actual walk and wall geometry.
  const pad=SCBD_GROUND_PADS.find(p=>p.id==='D8_Service_East');
  const f=ctx.LK.frame(pad.cx,pad.cz,pad.ang);
  const along=raw.find(r=>r.id==='w761196191');
  const [[x0,z0],[x1,z1]]=decode(along.p);
  const cross=([x,z])=>((x-x0)*(z0-z1)+(z-z0)*(x1-x0))/Math.hypot(x1-x0,z1-z0);
  assert.ok(Math.abs(cross(f.P(-pad.L/2,0))-along.w/2-.15)<.001);
  const localWalls=[...walls.entries()].filter(([,rg])=>rg.some(([x,z])=>x>-2260&&x<-2170&&z>4990&&z<5150));
  for(const id of ['ov_059ca4039a','ov_1c365de81f','ov_068aecb4d5']) assert.ok(walls.has(id));
  const east=[],canopy=ctx.state.EXTRA_TREES=[],plantStart=shrubs.length;
  let gap=Infinity;
  const verify=(x,z)=>{
    gap=Math.min(gap,intel.minGroundEdgeClearance(x,z,{maxDist:15}));
    assert.ok(cross([x,z])<=9.101 && cross([x,z])>=1.899);
    for(const [id,rg] of localWalls) assert.ok(!pointInRing(x,z,rg),'east parcel '+id);
  };
  ctx.LMK.put=(m,g)=>{
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++) verify(p.getX(i),p.getZ(i));
    east.push(new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:THREE.DoubleSide})));
  };
  buildDistrict8EastWalk(ctx,pad,materials);
  assert.ok(canopy.length>=7 && shrubs.length-plantStart>=50);
  for(const [x,z,,,,mode] of canopy) {
    verify(x,z);
    assert.equal(mode,2,'protected over repeated vegetation flushes');
    assert.ok(!ctx.CUSTOM_NO_TREE_RECTS.some(([a,b,c,d])=>x>=a && x<=b && z>=c && z<=d));
  }
  for(const [x,,z] of shrubs.slice(plantStart)) verify(x,z);
  assert.ok(gap>.14, 'service lane '+gap);
  for(const u of [-2.5,-1.5,-.5]) for(let v=-53.9;v<54;v+=.31) {
    const ray=new THREE.Raycaster(new THREE.Vector3(...f.P3(u,v,3.3)),down,0,3.2);
    const hit=ray.intersectObjects(east,false)[0];
    const expected=.45-Math.max(0,Math.abs(v)-51)*.05;
    assert.ok(hit && Math.abs(hit.point.y-expected)<.004,'east walk '+[u,v,hit?.point.y]);
  }
  t.diagnostic(JSON.stringify({gap,trees:canopy.length,shrubs:shrubs.length-plantStart}));
  for(const m of east) {m.geometry.dispose();m.material.dispose();}
});

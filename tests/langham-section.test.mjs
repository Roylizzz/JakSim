import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { D8_OUTDOOR_DECKS } from '../src/world/landmarks/scbd-outer-district-plan.js';
import { SCBD_SEMANGGI_CURATION } from '../src/world/landmarks/scbd-semanggi.js';
import { buildLanghamTower, LANGHAM_SECTION, northLanghamFrame } from '../src/world/landmarks/langham-tower.js';
import { buildLanghamArrival, buildLanghamCourt } from '../src/world/landmarks/langham-court.js';
import { put3DText } from '../src/world/landmarks/text-3d.js';

const host='w513330871';
const read=path=>readFileSync(new URL('../'+path,import.meta.url));
for(const suffix of ['','-canonical']) test('Langham: north blade, loggias, door and east-west infinity pool '+(suffix||'default'),async t=>{
  const ctx={REC:{b:[],p:[]},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m,state:{},WORLD_ANCHORS:{},BID:new Map()};
  initMath(ctx); await initLandmarkToolkit(ctx);
  const raw=JSON.parse(gunzipSync(read('public/compiled/world'+suffix+'.json.gz'))), q=raw[0].q;
  const decode=flat=>Array.from({length:flat.length/2},(_,i)=>[flat[2*i]*q,flat[2*i+1]*q]);
  const near=pts=>pts.some(([x,z])=>x>-2430&&x<-2160&&z>4740&&z<4950);
  const roads=raw.filter(r=>r.k==='r'&&!r.y&&near(decode(r.p))).map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  const intel=createRoadCorridorIndex(roads);
  const walls=new Map(raw.filter(r=>r.k==='b'&&near(decode(r.r[0]))).map(r=>[r.id,decode(r.r[0])]));
  const ring=walls.get(host), f=northLanghamFrame(ctx,ring);
  assert.ok(walls.has('w513330872')&&walls.has('w513330873')&&roads.some(x=>x.r.id==='w1034685719'));
  assert.ok(SCBD_SEMANGGI_CURATION[host].own);
  const d=D8_OUTDOOR_DECKS[1], g=ctx.LK.frame(d.cx,d.cz,d.ang);
  assert.ok(g.u[0]>.98 && g.v[1]>.98 && f.u[0]>.98);
  const mat=new Proxy({}, {get:(_,k)=>k});
  const bush=[],signs=[],water=[],accent=[],hits=new Set(),objects=[];
  const dummy=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  const fid=612, y=d.yBase;
  let max=-Infinity,drive=Infinity,triangles=0;
  ctx.streetStreamer={enqueueShrubs:(key,rows)=>bush.push(...rows)};
  ctx.LMK.put=(m,geo,id)=>{
    assert.ok(m);assert.equal(id,fid);
    const p=geo.attributes.position;
    assert.ok(p.count && p.array.every(Number.isFinite));
    triangles+=(geo.index?.count??p.count)/3;
    const pts=[];
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),z=p.getZ(i),h=p.getY(i);
      max=Math.max(max,h);
      drive=Math.min(drive,intel.minGroundEdgeClearance(x,z,{maxDist:5}));
      for(const [other,poly] of walls) if(other!==host && pointInRing(x,z,poly)) hits.add(other);
      if(m==='water'||m==='letter') pts.push([x,h,z]);
    }
    if(m==='water') water.push(pts);
    if(m==='letter') accent.push(...pts);
    objects.push(new THREE.Mesh(geo,dummy));
  };
  buildLanghamTower(ctx,fid,ring,d,mat);
  buildLanghamArrival(ctx,fid,ring,mat,(fr,u,v,h,dir,name,size,dep,m,id,opt)=>{
    signs.push([name,dir]);
    const [x,z]=fr.P(u,v);
    put3DText(ctx.LMK,m,name,x,h,z,dir*fr.v[0],dir*fr.v[1],size,dep,id,opt.track,opt.embed,opt);
  });
  buildLanghamCourt(ctx,fid,d,{...Object.fromEntries(['stone','light','teak','glass','bronze','glow','pink','lawn','water'].map(k=>[k,k]))});
  t.diagnostic(JSON.stringify({triangles,max,drive,hits:[...hits],shrubs:bush.length,trees:ctx.state.EXTRA_TREES.length}));
  assert.ok(triangles<9500);
  assert.ok(drive>0,'ground drive');
  assert.deepEqual([...hits],[]);
  assert.deepEqual(signs,[['THE LANGHAM',-1]]);
  assert.ok(Math.abs(max-SCBD_SEMANGGI_CURATION[host].h)<.01);
  assert.ok(accent.length>40 && accent.every(([x,h,z])=>x<f.cx-6 && h>max-11 && z<f.cz));
  assert.equal(water.filter(a=>a[0][1]>3).length,1);
  const pool=water.find(a=>a[0][1]>3);
  const project=([x,,z])=>(x-g.cx)*g.u[0]+(z-g.cz)*g.u[1];
  assert.ok(Math.abs(Math.max(...pool.map(project))-Math.min(...pool.map(project))-20.2)<.005);
  assert.ok(pool.every(([,h,z])=>h>=y && h<y+.25 && z<g.cz-3));
  assert.ok(bush.some(r=>r[1]>LANGHAM_SECTION.garden));
  assert.equal(ctx.state.EXTRA_TREES.filter(t=>t[6]>y&&t[6]<y+1).length,8);
  const down=(fr,u,v,h,far)=>{
    const [x,z]=fr.P(u,v);
    const ray=new THREE.Raycaster(new THREE.Vector3(x,h,z),new THREE.Vector3(0,-1,0),0,far);
    return ray.intersectObjects(objects,false)[0]?.point.y;
  };
  // A 1.8 m-wide clear path through the gallery, past the broken parapet,
  // joins the west deck walk. No solid pane, false gap or abrupt step.
  for(const v of [-.9,0,.9]) for(let u=-21.53;u<-11.5;u+=.17) {
    const top=down(g,u,v,y+2.3,2.5);
    assert.ok(Math.abs(top-y)<.042,'gallery '+[u,v,top]);
  }
  // 19 real walkable voids. A guard strip adhered to a solid glass
  // box would not have this headroom or return a terrace floor here.
  for(let i=0;i<19;i++) {
    const q=y+(LANGHAM_SECTION.transfer-y)*i/19;
    assert.ok(Math.abs(down(f,.34,2.53,q+3.18,3.34)-q-.29)<.005);
  }
  for(const u of [-8.1,5.65]) for(let v=-1.2;v>=-7.6;v-=.23)
    assert.ok(down(f,u,v,2.45,2.5)<.55,'door '+[u,v]);
  objects.forEach(o=>o.geometry.dispose());dummy.dispose();
});

test('curation-only Langham height is a compiler-safe literal and matches the geometry datum',()=>{
  const row=readFileSync(new URL('../src/world/landmarks/scbd-semanggi.js',import.meta.url),'utf8')
    .match(/w513330871:\s*\{[^\n]+?h:\s*([0-9.]+),/);
  assert.ok(row);
  assert.equal(Number(row[1]),LANGHAM_SECTION.crest);
});

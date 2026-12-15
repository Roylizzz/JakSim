import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Ray, Vector3 } from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { initThamrinCfdShowcase, THAMRIN_CFD_SHOWCASE_CURATION } from '../src/world/landmarks/thamrin-cfd-showcase.js';
import { pointInRing, distToRingBoundary } from '../src/world/arch/tectonic-kernel.js';

const assets=['w498751669','w849812138','w849812139','w849812140','w849812141','w849812142'];
const courts=['w849812167','w498751664'];

for(const atlas of ['world','world-canonical']) test('Thamrin Residences podium to crown / '+atlas, async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const xy=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*data[0].q,a[2*i+1]*data[0].q]);
  const ctx={state:{},REC:{b:data.filter(r=>assets.includes(r.id)),p:[],a:[]},patch:m=>m, WORLD_ANCHORS:{}};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const rings=new Map(ctx.REC.b.map(r=>[r.id,ctx.orient(r.r.map(xy))[0]]));
  const original=structuredClone(rings);
  const towerRings=assets.slice(1).map(id=>rings.get(id));
  const owners=[],shrubs=[],pieces=[];
  let triangles=0;
  const material=(_,name)=>name;
  Object.assign(ctx,ctx.LK,{
    matAndesite:'andesite',w1Pool:'pool',archSolidPBR:material,archGlassPBR:material,
    streetStreamer:{enqueueShrubs:(key,rows)=>shrubs.push(...rows)},
    addDet(id,fn) {
      const r=ctx.REC.b.find(r=>r.id===id);
      if (!r) return;
      assert.ok(THAMRIN_CFD_SHOWCASE_CURATION[id].own && !owners.includes(id));
      const ring=rings.get(id),[cx,cz]=ctx.centroid(ring);
      owners.push(id);
      fn({r,ring,cx,cz,fid:id});
    },
    LMK:{put(m,g,fid,meta){
      if(!assets.includes(fid)) return;
      assert.ok(m);
      const p=g.attributes.position;
      assert.ok(p.array.every(Number.isFinite));
      triangles+=(g.index?.count??p.count)/3;
      if(fid!==assets[0] && !meta?.role) return;
      g.computeBoundingBox();
      const {min,max}=g.boundingBox;
      pieces.push({g,m,fid,role:meta?.role,min,max});
    }},
    // Stop at the first unscoped street pass: the tests compile only
    // the six owned records, not the unrelated showcase public terrain.
    addFeat(){ throw DONE; },
  });
  const DONE=new Error('end of landmark owners');
  try { initThamrinCfdShowcase(ctx); } catch(e) { if(e!==DONE) throw e; }
  assert.deepEqual(rings,original);
  assert.deepEqual(owners.sort(),assets);
  const role=label=>pieces.filter(o=>o.role===label);
  const position=(pt)=>[pt.x,pt.z];
  function eachVertex(g,check) {
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++)check(p.getX(i),p.getZ(i));
  }
  await t.test('mapped courts, lagoon branches and native beds clear tower feet',()=>{
    const boundary=rings.get(assets[0]);
    assert.equal(role('lagoon').length,2);
    assert.equal(role('canopy').length,2);
    assert.equal(role('teak-crossing').length,2);
    const floor=pieces.filter(o=>o.fid===assets[0]&&o.m==='tcCrtG'&&!o.role);
    assert.equal(floor.length,2);
    for(const [i,{g}] of floor.entries()){
      const polygon=xy(data.find(r=>r.id===courts[i]).r[0]);
      eachVertex(g,(x,z)=>assert.ok(pointInRing(x,z,polygon),'court clipped '+[x,z]));
      const pool=role('stone-basin')[0];
      assert.ok(pool.max.x<g.boundingBox.min.x,'reflecting basin reaches the court');
    }
    for(const {role:name,g,min} of pieces) if(min.y>=24.45&&
      ['lagoon-coping','planter','canopy','pool-pavilion','paving','sunshade','garden-louvre','stone-basin'].includes(name)){
      eachVertex(g,(x,z)=>{
        assert.ok(pointInRing(x,z,boundary),name+' beyond roof '+[x,z]);
        for(const tower of towerRings) assert.ok(!pointInRing(x,z,tower),name+' clips tower '+[x,z]);
      });
    }
    const copings=role('lagoon-coping').map(({g})=>g.parameters.shapes.getPoints().map(p=>[p.x,-p.y]));
    for(const {g,min} of role('planter')) if(min.y>24) eachVertex(g,(x,z)=>{
      for(const pool of copings) assert.ok(!pointInRing(x,z,pool),'planter intersects pool '+[x,z]);
    });
    const trees=ctx.state.EXTRA_TREES;
    assert.ok(trees.length>=28&&shrubs.length>100);
    for(const [x,z,sp,,,,y] of trees){
      assert.ok(['palem','ketapang_tier'].includes(sp));
      if(y>1) for(const tower of towerRings)
        assert.ok(!pointInRing(x,z,tower)&&distToRingBoundary(x,z,tower)>1.5,'tree clearance '+[x,z]);
      assert.ok(role('soil').some(({min,max})=>min.x<x&&max.x>x&&min.z<z&&max.z>z&&Math.abs(max.y-y)<.005));
    }
  });
  await t.test('green penthouses and contained flat service roofs',()=>{
    for(const tag of ['penthouse','plant-well','plant-screen','coping','overrun-cap']) {
      assert.equal(role(tag).length,5,tag);
      if(tag==='plant-screen'||tag==='overrun-cap') for(const {fid,g} of role(tag)){
        eachVertex(g,(x,z)=>{
          const ring=rings.get(fid);
          assert.ok(pointInRing(x,z,ring)&&distToRingBoundary(x,z,ring)>=1.8,'roof clearance '+[fid,x,z]);
        });
      }
    }
  });
  await t.test('free west alley, open east court and joined landings',()=>{
    const ray=(x,y,z,dx,dz,distance)=>{
      const r=new Ray(new Vector3(x,y,z),new Vector3(dx,0,dz));
      const hit=new Vector3();
      for(const {g,role:name,min,max} of pieces) if(min.y<y&&max.y>y&&r.intersectBox(g.boundingBox,hit)){
        const pos=g.attributes.position;
        const vertex=i=>new Vector3().fromBufferAttribute(pos,g.index?g.index.getX(i):i);
        for(let i=0;i<(g.index?.count??pos.count);i+=3) if(r.intersectTriangle(vertex(i),vertex(i+1),vertex(i+2),false,hit)){
          const d=hit.distanceTo(r.origin);
          assert.ok(d>=distance,name+' blocks '+[x,y,z]+' at '+[...position(hit),d]);
        }
      }
    };
    for(const [z,width] of [[1503,7],[1514.5,3],[1526,7]]) {
      const landing=pieces.find(({min,max})=>Math.abs(max.x+1102.5)<.02&&Math.abs(max.y-.46)<.02&&min.z<=z-width*.5&&max.z>=z+width*.5);
      assert.ok(landing,'missing public contact '+z);
      for(const dy of [1.1,2.3]) for(const offset of [-.28,0,.28]) ray(-1102.5,dy,z+offset*width,-1,0,z===1514.5?20.9:12.5);
    }
    ray(-1115.2,2.5,1503,0,1,23);
    ray(-1232,1.6,1498.25,1,0,5.86);
    for(const {min} of role('planter')) if(min.y<1) assert.ok(min.y<=-.149,'floating ground bed');
    const west=role('west-crossing')[0];
    assert.ok(Math.abs(west.min.x+1232)<.01&&Math.abs(west.max.y-.438)<.002);
    assert.ok(Math.abs(west.max.x-role('west-threshold')[0].min.x)<.02);
    const alley=xy(data.find(r=>r.id==='w1064237922').p);
    for(let i=1;i<alley.length;i++){
      const [x,z]=alley[i-1],[xx,zz]=alley[i];
      for(let step=0;step<=20;step++){
        const a=x+(xx-x)*step/20, b=z+(zz-z)*step/20;
        ray(a,1.3,b,1,0,1.5);
      }
    }
  });
  t.diagnostic(triangles+' triangles, '+ctx.state.EXTRA_TREES.length+' native tree and '+shrubs.length+' shrub requests');
});

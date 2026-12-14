import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { SCBD_ENV_CURATION } from '../src/world/landmarks/scbd-district-env.js';
import { plazaAsia, officePark, sudirmanMansion } from '../src/world/landmarks/scbd-kav59.js';
import { signedDistToPolygonWithHoles, effectiveCrownRadius, computeTreeInstanceScale } from '../src/world/vegetation/tree-clearance.js';
import { scbdPlantingMask } from '../src/world/vegetation/scbd-planting-mask.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';

const sites = { w119744573:plazaAsia, w122160070:officePark, w122160054:sudirmanMansion };
const palette = Object.fromEntries('glass smoke cream stone dark silver roof letter brown light pave'.split(' ').map(s=>[s,s]));

for (const flavour of ['', '-canonical']) test('Kav. 59: separate through-drives, low lettering & open crown '+flavour,async()=>{
  const ctx={REC:{b:[]},state:{},WORLD_ANCHORS:{},patch:m=>m,archSolidPBR:(_,k)=>k};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const raw = new URL('../public/compiled/world'+flavour+'.json.gz',import.meta.url);
  const data=JSON.parse(gunzipSync(readFileSync(raw))), q=data[0].q;
  const pts=r=>Array.from({length:r.length/2},(_,i)=>[r[i*2]*q,r[i*2+1]*q]);
  const nearby=p=>p.some(([x,z])=>x>-2570 && x< -2310 && z>4500 && z<4790);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&nearby(pts(r.p)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts(r.p),false))}));
  const publicWays=createRoadCorridorIndex(roads);
  const buildings=new Map(data.filter(r=>r.k==='b'&&nearby(pts(r.r[0]))).map(r=>[r.id,pts(r.r[0])]));
  const mask=scbdPlantingMask(ctx), plants=new Map();
  ctx.streetStreamer={enqueueShrubs:(key,rows)=>plants.set(key,rows)};
  ctx.LMK={};
  let triangles=0;
  for(const [id,build] of Object.entries(sites)){
    const ring=ctx.orient([buildings.get(id)])[0], others=[...buildings].filter(([other])=>other!==id);
    let clearance=Infinity, top=-1,letters=0,louvres=0,rails=0,low=Infinity,at,violations=new Set();
    ctx.LMK.put=(m,g,fid)=>{
      assert.equal(id,fid);
      assert.equal(palette[m],m);
      const p=g.attributes.position;
      triangles+=(g.index?.count??p.count)/3;
      g.computeBoundingBox();
      const {min,max}=g.boundingBox;
      top=Math.max(top,max.y);
      low=Math.min(low,min.y);
      if(m==='letter'){
        assert.ok(max.y<1.75 && min.y>.48);
        letters++;
      }
      if(id==='w119744573' && min.y>=77.8 && m==='cream'){
        assert.ok(max.y-min.y<.23,'thin louvre, not a glass solid');
        louvres++;
      }
      if(id==='w122160054' && m==='dark' && min.y>20 && max.y-min.y<.13)rails++;
      const index=k=>g.index?g.index.getX(k):k;
      for(let k=0;k<(g.index?.count??p.count);k++){
        const i=index(k);
        const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
        assert.ok(Number.isFinite(x+y+z));
        for(const [other,r] of others)if(pointInRing(x,z,r))violations.add(other);
        if(y>=5)continue; // only a lintel and cantilever over the driveway
        const j=index(k%3===2 ? k-2 : k+1);
        const dx=p.getX(j)-x,dz=p.getZ(j)-z;
        const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.6));
        for(let sample=0;sample<n;sample++){
          const sx=x+dx*sample/n,sz=z+dz*sample/n;
          const d=publicWays.minGroundEdgeClearance(sx,sz,{maxDist:6});
          if(d<clearance){clearance=d;at=[sx,y,sz,m];}
        }
      }
      g.dispose();
    };
    build(ctx,{fid:id,ring},palette);
    assert.ok(clearance>.21,id+' '+clearance+' at '+at);
    assert.deepEqual([...violations],[]);
    assert.ok(Math.abs(low+.15)<.002 && Math.abs(top-SCBD_ENV_CURATION[id].h)<.1);
    if(id==='w119744573'){ assert.equal(louvres,100);assert.ok(letters>=9); }
    if(id==='w122160054'){ assert.equal(rails,120);assert.ok(letters>=15); }
    if(id==='w122160070')assert.equal(letters,0);
  }
  assert.equal(ctx.state.EXTRA_TREES.length,3);
  for(const [x,z,s,scale] of ctx.state.EXTRA_TREES){
    assert.equal(s,'ketapang_tier');
    assert.ok(mask.owns(x,z));
    const r=effectiveCrownRadius(11,computeTreeInstanceScale(0,ctx.hj(x,z),scale));
    for(const ring of buildings.values())assert.ok(signedDistToPolygonWithHoles(x,z,ring).sd>r+.42);
    assert.ok(publicWays.minGroundEdgeClearance(x,z,{maxDist:6})>1.4);
  }
  assert.equal(plants.size,3);
  assert.equal(ctx.CUSTOM_STERILE_RECTS.length,5);
  let total=0;
  for(const [key,rows] of plants)for(const [x,y,z,,,,,,,,species] of rows){
    total++;
    assert.equal(species,'shrubPucuk');
    assert.ok(mask.owns(x,z) && y>.5,key);
    assert.ok(publicWays.minGroundEdgeClearance(x,z,{maxDist:6})>.55,key);
    for(const r of buildings.values())assert.ok(!pointInRing(x,z,r),key);
  }
  assert.ok(total>80 && triangles<19000);
});

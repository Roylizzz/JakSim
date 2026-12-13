import assert from 'node:assert/strict';
import test from 'node:test';
import { readWorld } from '../scripts/compile-sites.mjs';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { jayaPub, skylineCorner, theaterEntrance } from '../src/world/landmarks/wahid-hasyim.js';

for(const suffix of ['','-canonical']) test(`Wahid Hasyim frontage solids and service clearance ${suffix}`,async t=>{
  const world=readWorld(suffix), q=world[0].q;
  const points=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{EXTRA_TREES:[]},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  Object.assign(ctx,{box:ctx.LK.box,cyl:ctx.LK.cyl,ext:ctx.LK.ext});
  const roads=createRoadCorridorIndex(world.filter(r=>r.k==='r' && !r.y && !r.underpass &&
    points(r.p).some(([x,z])=>x> -670 && x< -240 && z>245 && z<414))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,points(r.p),false))})));
  const palette=Object.fromEntries('green gold white orange red metal stone blue wood glass dark leaf light'.split(' ').map(k=>[k,k]));
  for(const [id,build] of [['w118394238',theaterEntrance],['w658653977',skylineCorner],['w481717515',jayaPub]]) {
    let tris=0,clearance=Infinity,letters=0,titleEnd=-Infinity,logoStart=Infinity;
    ctx.LMK={put(mat,g,owner){
      assert.ok(mat);
      assert.equal(owner,id);
      const p=g.attributes.position;
      if(id==='w118394238' && mat==='gold') {
        g.computeBoundingBox();
        const {min,max}=g.boundingBox;
        if(min.y>14) {
          if(max.x-min.x>4) logoStart=Math.min(logoStart,min.x);
          else titleEnd=Math.max(titleEnd,max.x);
        }
      }
      tris+=(g.index?.count??p.count)/3;
      if(g.type==='ExtrudeGeometry' && g.parameters.options.depth>=.07) letters++;
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
        assert.ok(Number.isFinite(x+z+y));
        if(y>4.5) continue;
        const gap=roads.minGroundEdgeClearance(x,z,{maxDist:60,driveOnly:true});
        assert.ok(gap>.1,`${id} ${mat} at ${x},${z}: ${gap}`);
        clearance=Math.min(clearance,gap);
      }
      g.dispose();
    }};
    const ring=points(world.find(r=>r.k==='b'&&r.id===id).r[0]);
    build(ctx,{ring,fid:id},palette);
    if(id==='w118394238') {
      const gap=logoStart-titleEnd;
      t.diagnostic(`marquee clear gap ${gap.toFixed(2)} m`);
      assert.ok(gap>=1.5 && gap<2.1,`marquee gap ${gap}`);
    }
    t.diagnostic(`${id}: ${tris} triangles, ${clearance.toFixed(2)} m to road, ${letters} extrusions`);
    assert.ok(letters>=8 && clearance<60 && tris<25000);
  }
});

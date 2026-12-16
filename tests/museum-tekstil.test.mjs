import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing, distToRingBoundary } from '../src/world/arch/tectonic-kernel.js';
import { buildBatikGallery, buildTextileMuseum, TEXTILE_ID, TEXTILE_DRIVE, BATIK_GALLERY_ID, textileFrame } from '../src/world/landmarks/museum-tekstil.js';

const m=Object.fromEntries('white lime grey stone tile dark teal lawn'.split(' ').map(k=>[k,k]));
for(const atlas of ['world','world-canonical'])test(atlas+' Museum Tekstil: actual footprints, separate roofs, connected forecourt, road clearance',async t=>{
  const a=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const q=a[0].q, pts2=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const zone=([x,z])=>x>-2065&&x<-1910&&z>416&&z<605;
  const REC={b:[],r:a.filter(r=>r.k==='r' && !r.y && pts2(r.p).some(zone))};
  const shrubs=[],ctx={REC,pts2, WORLD_ANCHORS:{}, patch:m=>m,state:{EXTRA_TREES:[]},streetStreamer:{enqueueShrubs:(_k,rows)=>shrubs.push(...rows)}};
  initMath(ctx);await initLandmarkToolkit(ctx);Object.assign(ctx,ctx.LK);
  const roads=REC.r.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),false))}));
  const idx=createRoadCorridorIndex(roads);
  const sites=[TEXTILE_ID,BATIK_GALLERY_ID].map(id=>ctx.orient([pts2(a.find(r=>r.id===id).r[0])])[0]);
  const [house,gallery]=sites;
  const road=REC.r.find(r=>r.id===TEXTILE_DRIVE);
  assert.ok(road && REC.r.some(r=>r.id==='w765487298') && REC.r.some(r=>r.id==='w765487299'));
  let high=0, lowest=50, nearest, worstRoof=0, whereRoof, labels=0, roofTris=0, paths=0, geom=0;
  for (const [i,fn] of [buildTextileMuseum,buildBatikGallery].entries()) {
    const site=sites[i], other=sites[1-i], f=textileFrame(ctx.LK,site);
    ctx.LMK={put(mat,g,fid){
      assert.equal(fid,i);assert.ok(mat);
      g.computeBoundingBox();
      const p=g.attributes.position,n=g.index?.count??p.count;
      geom++;
      assert.ok(p.array.every(Number.isFinite));
      if(mat==='tile') roofTris+=n/3;
      if(mat==='dark'&&g.type==='ExtrudeGeometry'&&g.boundingBox.max.y-g.boundingBox.min.y<.7) labels++;
      if(mat==='stone'&&g.boundingBox.min.y>.11&&g.boundingBox.max.y<.19)paths++;
      for(let k=0;k<p.count;k++){
        const x=p.getX(k),y=p.getY(k),z=p.getZ(k);
        high=Math.max(high,y);
        if(y>2.7)assert.ok(!pointInRing(x,z,other),'one roof passes through the other host '+[x,y,z]);
        if(mat==='tile'&&!pointInRing(x,z,site)){
          const d=distToRingBoundary(x,z,site);if(d>worstRoof){worstRoof=d;whereRoof=[i,x,y,z];}
        }
        if(y<2.6){
          const d=idx.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:25});
          if(d<lowest){lowest=d;nearest=[i,mat,x,y,z];}
        }
      }
      g.dispose();
    }};
    ctx.FT[i]={};
    fn(ctx,{fid:i,ring:site},m);
    assert.ok(f.u[1]>.97,'the front door faces the public street');
  }
  t.diagnostic(JSON.stringify({high,roofTris,lowest,nearest,worstRoof,whereRoof,geom,paths,labels,shrubs:shrubs.length,trees:ctx.state.EXTRA_TREES.length}));
  assert.ok(lowest>.11,'court paving or stair over live road '+nearest);
  assert.ok(worstRoof<.24,'roof extends beyond host '+whereRoof);
  assert.ok(paths>20&&labels>15&&roofTris>=40&&shrubs.length>=14);
  assert.ok(Math.abs(ctx.FT[0].top-high)<.04);
  assert.equal(ctx.FT[1].top,6.68);
  assert.ok(ctx.state.EXTRA_TREES.every(([x,z])=>!pointInRing(x,z,house)&&!pointInRing(x,z,gallery)&&
    idx.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:30})>1.3));
});

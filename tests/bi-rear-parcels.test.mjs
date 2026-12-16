import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {distToRingBoundary,pointInRing} from '../src/world/arch/tectonic-kernel.js';
import {buildBiRearParcels,BI_REAR_EDGE,BI_REAR_CENTRE,BI_REAR_VEGETATED_RECT} from '../src/world/landmarks/bi-rear-parcels.js';
import {THAMRIN_PRECINCT_NO_TREE_RECTS} from '../src/world/landmarks/thamrin-precinct-plan.js';

const m=Object.fromEntries('pave edge soil mulch lightEarth'.split(' ').map(k=>[k,k]));
for(const atlas of ['world','world-canonical']) test(atlas+': BI rear surface interfaces do not replace any streets or cross the canal',async t=>{
  const a=JSON.parse(gunzipSync(readFileSync('public/compiled/'+atlas+'.json.gz')));
  const q=a[0].q, pts2=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const zone=([x,z])=>x>-1170&&x<-924&&z>-437&&z<-135;
  const obs=a.filter(r=>r.r?.[0]&&pts2(r.r[0]).some(zone)&&(r.k==='b'||r.t==='river'||r.t==='water'))
    .map(r=>({id:r.id,ring:pts2(r.r[0])}));
  const R=a.filter(r=>r.k==='r'&&!r.y&&pts2(r.p).some(zone)).map(r=>({...r,pts:pts2(r.p)}));
  const roads=createRoadCorridorIndex(R);
  assert.ok(R.some(r=>r.id==='w917321446')&&R.some(r=>r.id==='w594852447'));
  assert.ok(THAMRIN_PRECINCT_NO_TREE_RECTS.includes(BI_REAR_VEGETATED_RECT));
  const REC={b:[],r:[]},geom=[],shrubs=[],ctx={REC,pts2, WORLD_ANCHORS:{}, patch:m=>m,state:{EXTRA_TREES:[]},
    streetStreamer:{enqueueShrubs:(id,rows)=>{assert.equal(id,'bi-rear-cideng-belt');shrubs.push(...rows);}},
    LMK:{put(mat,g,fid){assert.equal(fid,-1);geom.push({mat,g,p:g.attributes.position});}}};
  const lmk=ctx.LMK;initMath(ctx);await initLandmarkToolkit(ctx);ctx.LMK=lmk;
  buildBiRearParcels(ctx,m);

  const obstruction=(x,z)=>obs.find(({ring})=>pointInRing(x,z,ring));
  let min=Infinity,nearest;
  for(const {mat,g,p} of geom){
    assert.ok(p.array.every(Number.isFinite));
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i), y=p.getY(i);
      assert.ok(y<.21,'not a yard-height surface');
      assert.ok(!obstruction(x,z),[x,z,mat,obstruction(x,z)?.id]+' intrudes into a building/water');
      const rd=roads.minGroundEdgeClearance(x,z,{driveOnly:false,maxDist:25});
      if(rd<min){min=rd;nearest=[x,z,mat];}
    }
    g.dispose();
  }
  assert.ok(min>.45,JSON.stringify({min,nearest}));
  assert.equal(geom.filter(g=>g.mat==='mulch'||g.mat==='lightEarth').length,12);
  assert.ok(shrubs.length>=57);
  for(const [x,,z,,,,,,,,kind] of shrubs) {
    assert.ok(['shrub','shrubPucuk','shrubGrass'].includes(kind),'not a native shrub kind '+kind);
    assert.ok(!obstruction(x,z)&&roads.minGroundEdgeClearance(x,z,{driveOnly:false,maxDist:25})>1.15);
  }
  assert.equal(ctx.state.EXTRA_TREES.length,5);
  for(const [x,z] of ctx.state.EXTRA_TREES){
    const nearestBuilding=obs.find(({ring})=>pointInRing(x,z,ring)||distToRingBoundary(x,z,ring)<1.10);
    assert.ok(!nearestBuilding && roads.minGroundEdgeClearance(x,z,{driveOnly:false,maxDist:25})>1.56,[x,z,nearestBuilding?.id]+' tree intrusion');
  }
  assert.ok(BI_REAR_EDGE.every(([x,z])=>Math.hypot(x-BI_REAR_CENTRE[0],z-BI_REAR_CENTRE[1])>21));
  t.diagnostic(JSON.stringify({min,nearest,shrubs:shrubs.length,trees:ctx.state.EXTRA_TREES.length,parts:geom.length}));
});


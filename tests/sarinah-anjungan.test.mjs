import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import test from 'node:test';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { buildSarinahAnjungan, SARINAH_ANJUNGAN, sarinahSignature } from '../src/world/landmarks/sarinah-anjungan.js';

for(const mode of ['', '-canonical']) test('Sarinah stairs and native plants leave public driving lanes open '+mode, async t=>{
  const world=JSON.parse(gunzipSync(fs.readFileSync('public/compiled/world'+mode+'.json.gz')));
  const q=world[0].q;
  const ctx={REC:{b:[]},state:{},WORLD_ANCHORS:{},patch:m=>m};
  initMath(ctx);await initLandmarkToolkit(ctx);
  const rows=[];
  ctx.streetStreamer={enqueueShrubs:(_,a)=>rows.push(...a)};
  const points=r=>Array.from({length:r.p.length/2},(_,i)=>[r.p[2*i]*q,r.p[2*i+1]*q]);
  const road=createRoadCorridorIndex(world.filter(r=>r.k==='r'&&!r.y&&r.p&&points(r).some(([x,z])=>x>-620&&x<-350&&z>260&&z<610)).map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,points(r),false))})));
  let min=1e9, verts=0;
  ctx.LMK={put(_m,g,fid,meta){
    assert.equal(fid,25);assert.equal(meta.owner,'sarinah_anjungan');
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
      assert.ok(Number.isFinite(x+y+z)&&y>=-.17&&y<4.3);
      min=Math.min(min,road.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:60})); verts++;
      assert.ok(x >= SARINAH_ANJUNGAN.west-.002 && x <= SARINAH_ANJUNGAN.east+.002);
    }
    g.dispose();
  }};
  const mats=Object.fromEntries('paver stone wood rail soil red'.split(' ').map(k=>[k,k]));
  buildSarinahAnjungan(ctx,25,mats);
  assert.ok(min>=1.3,'road clearance: '+min);assert.ok(verts>1500&&verts<9500);assert.equal(rows.length,15);
  t.diagnostic(JSON.stringify({min,verts}));
});

test('true Sarinah script has native extrusion and more than one contour',()=>{
  const g=sarinahSignature(-462.3,1.62,435.7,6.45,.16);
  g.computeBoundingBox();
  const {min,max}=g.boundingBox;
  assert.ok(max.x-min.x>.15&&max.x-min.x<.17);
  assert.ok(max.y-min.y>1.20&&max.y-min.y<1.32);
  assert.ok(max.z-min.z>6.40&&max.z-min.z<6.47);
  g.dispose();
});

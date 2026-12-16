import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { createTerrainEngine } from '../src/world/terrain-engine.js';
import { distToRingBoundary, pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { distToPolyline } from '../src/world/landmarks/monas-park-plan.js';
import { dressHarmoniRearParcels, rearOverlaps } from '../src/world/landmarks/harmoni-rear-parcels.js';

for(const suffix of ['', '-canonical'])test('Krukut rear parcels: grounded canopies, connected verge and no new travel obstructions '+(suffix||'expanded'),async()=>{
  const ctx={patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m,REC:{b:[]},state:{EXTRA_TREES:[]}};
  initMath(ctx);await initLandmarkToolkit(ctx);
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=ctx.Qd=data[0].q,decode=ctx.pts2=a=>Array.from({length:a.length/2},(_,i)=>[a[i*2]*q,a[i*2+1]*q]);
  const isLocal=([x,z])=>x>-980&&x<-715&&z>-1750&&z<-1400;
  ctx.REC={
    r:data.filter(r=>r.k==='r'&&r.p?.length&&decode(r.p).some(isLocal)),
    b:data.filter(r=>r.k==='b'&&r.r?.length&&decode(r.r[0]).some(isLocal)),
    w:data.filter(r=>r.k==='w'&&r.p?.length&&decode(r.p).some(isLocal)),
  };
  const rs=ctx.REC.r.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  ctx.roadIntel=createRoadCorridorIndex(rs);
  const roots=ctx.REC.b.map(r=>decode(r.r[0]));
  const waters=ctx.REC.w.filter(r=>['w31295276','w562357832','w562357833'].includes(r.id))
    .map(r=>[decode(r.p),r.wd??r.w]);
  const terrain=createTerrainEngine({slab:[-1000,-1760,-690,-1370],mode:'diorama'});
  ctx.getGroundY=terrain.getGroundY;
  ctx.isInOpenWater=(x,z,pad=0)=>waters.some(([p,w])=>distToPolyline(x,z,p)<w*.5+pad);
  const outside=(x,z,th=.22)=>{
    assert.ok(!ctx.isInOpenWater(x,z,th+.12),[x,z,'water'].join(' '));
    assert.ok(ctx.roadIntel.minGroundEdgeClearance(x,z,{maxDist:18})>th,[x,z,'road'].join(' '));
    assert.ok(!roots.some(r=>pointInRing(x,z,r)||distToRingBoundary(x,z,r)<th),[x,z,'building'].join(' '));
  };
  const snapshots=ctx.REC.r.map(r=>r.p.slice());
  let vertices=0; const seen=new Set;
  ctx.LMK={put:(m,g,fid,opts)=>{
    assert.ok(!seen.has(opts.role));seen.add(opts.role);
    assert.equal(fid,-1);
    const p=g.attributes.position,n=g.attributes.normal;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),h=p.getY(i);
      outside(x,z);assert.ok(n.getY(i)>.80, 'upwards topface');
      assert.ok(h-ctx.getGroundY(x,z)>.104&&h-ctx.getGroundY(x,z)<.205);
    }
    vertices+=p.count;g.dispose();
  }};
  const p=dressHarmoniRearParcels(ctx);
  console.log('rear surfaces, trees, roles, vertices',Object.fromEntries([...new Set(p.surfaces.map(s=>s.mat))].map(m=>[m,p.surfaces.filter(s=>s.mat===m).length])),p.trees.length,vertices);
  for(let i=1;i<p.surfaces.length;i++)for(let j=0;j<i;j++)assert.ok(!rearOverlaps(p.surfaces[i].ring,p.surfaces[j].ring));
  assert.deepEqual(ctx.REC.r.map(r=>r.p),snapshots,'street topology unchanged');
  assert.ok(vertices>80&&vertices<1000,'bounded visible geometry');
  assert.ok(p.surfaces.length>18);
  assert.ok(p.trees.length>=10&&p.trees.length<=32);
  assert.ok(p.surfaces.some(p=>p.mat==='understory'));
  assert.ok(p.surfaces.some(p=>p.mat==='paver'));
  assert.ok(p.surfaces.filter(p=>p.mat==='yard').length>=3);
  for(const [x,z,s,k,,,y] of ctx.state.EXTRA_TREES){
    outside(x,z,.70);
    assert.ok(s&&k>.5&&k<1.3);
    assert.equal(y,ctx.getGroundY(x,z)+.105);
  }
});
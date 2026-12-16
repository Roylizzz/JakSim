import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pointInRing,distToRingBoundary } from '../src/world/arch/tectonic-kernel.js';
import { createTerrainEngine } from '../src/world/terrain-engine.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { ACSET_HOST,KOFFIE_HOST,MAJAPAHIT_ROWS,MAJAPAHIT_FRAME_CURATION as claims,planAcset,initMajapahitFrame } from '../src/world/landmarks/harmoni-majapahit-frame.js';

for(const suffix of ['', '-canonical'])test('Majapahit: ACSET and actual adjoining shop footprints '+(suffix||'expanded'),async()=>{
  const ctx={REC:{b:[]},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx);await initLandmarkToolkit(ctx);
  const d=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=d[0].q, decode=a=>Array.from({length:a.length/2},(_,i)=>[a[i*2]*q,a[i*2+1]*q]);
  const hosts=new Map(d.filter(r=>r.k==='b'&&claims[r.id]).map(r=>[r.id,ctx.orient([decode(r.r[0])])[0]]));
  const mapped=d.filter(r=>r.k==='r' && !r.y&&decode(r.p).some(([x,z])=>x>-905&&x<-657&&z>-1640&&z<-1390));
  ctx.roadIntel=createRoadCorridorIndex(mapped.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))})));
  ctx.Qd=q;ctx.pts2=decode;
  const terrain=createTerrainEngine({slab:[-1010,-1710,-645,-1290],mode:'diorama'});
  ctx.getGroundY=terrain.getGroundY;
  assert.equal(ctx.groundAt,undefined,'Screen picking does not expose a world-height lookup here');
  ctx.state={EXTRA_TREES:[]};
  ctx.REC.b=d.filter(r=>r.k==='b'&&r.r?.length&&decode(r.r[0]).some(([x,z])=>x>-940&&x<-690&&z>-1650&&z<-1380));
  const river=decode(d.find(r=>r.id==='w562357833').p);
  ctx.isInOpenWater=(x,z,pad=0)=>river.some((a,i)=>{
    if(i===0)return false;
    const b=river[i-1],dx=a[0]-b[0],dz=a[1]-b[1],t=Math.max(0,Math.min(1,((x-b[0])*dx+(z-b[1])*dz)/(dx*dx+dz*dz)));
    return Math.hypot(x-b[0]-t*dx,z-b[1]-t*dz)<7+pad;
  });
  let plantedGround=0;
  const native=(m,g,fid)=>{
    assert.equal(fid,-1);
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),z=p.getZ(i);
      assert.ok(!ctx.isInOpenWater(x,z,.72));
      assert.ok(ctx.roadIntel.minGroundEdgeClearance(x,z,{maxDist:6})>.30);
      plantedGround++;
    }
    g.dispose();
  };
  ctx.LMK={put:native};const seen=new Set(), caps={};let tris=0;
  ctx.addDet=(id,build)=>{
    const ring=hosts.get(id);
    assert.ok(!seen.has(id)&&ring,id);seen.add(id);
    const tops=new Set();let ymin=Infinity,ymax=-Infinity;
    ctx.LMK.put=(mat,g,fid)=>{
      assert.equal(fid,id);assert.ok(mat);
      const p=g.attributes.position;
      assert.ok(p?.array?.length&&p.array.every(Number.isFinite),id+' non-finite');
      tris+=(g.index?.count??p.count)/3;
      g.computeBoundingBox();
      const {min,max}=g.boundingBox;
      ymin=Math.min(ymin,min.y);ymax=Math.max(ymax,max.y);
      if(max.y>=10.8&&max.x-min.x>6&&max.z-min.z>5)tops.add(+max.y.toFixed(1));
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
        assert.ok(pointInRing(x,z,ring)||distToRingBoundary(x,z,ring)<1.2,id+' off site '+[x,z,y]);
        if(!pointInRing(x,z,ring)&&y<.31)
          assert.ok(ctx.roadIntel.minGroundEdgeClearance(x,z,{maxDist:6})>.25,id+' has low geometry in traffic');
      }
      g.dispose();
    };
    build({ring,fid:id});ctx.LMK.put=native;
    assert.ok(ymin<.2&&ymax>2.5&&ymax<claims[id].h+.015,id+' vertical envelope '+[ymin,ymax]);
    caps[id]=tops.size;
  };
  initMajapahitFrame(ctx);
  assert.deepEqual(seen,new Set(Object.keys(claims)));
  assert.ok(plantedGround>=90,'Habitat support must be measured on dry ground');
  assert.equal(ctx.state.EXTRA_TREES.length,5,'Preserve the three drive/footway conflicts as rejected candidates');
  for (const [x,z,s,k,,,rootY] of ctx.state.EXTRA_TREES) {
    assert.equal(s,'trembesi');assert.ok(k>.48&&k<.80);
    assert.equal(rootY,terrain.getGroundY(x,z)+.25);
    assert.ok(!ctx.isInOpenWater(x,z,.8));
    assert.ok(ctx.roadIntel.minGroundEdgeClearance(x,z,{maxDist:6})>.32);
  }
  assert.ok(tris<31000,'Triangle ceiling for 36 owned objects '+tris);
  const ac=planAcset(hosts.get(ACSET_HOST));
  assert.ok(ac.hi-ac.lo>121&&ac.office.length>=4&&ac.warehouse.length>=5);
  assert.ok(caps[ACSET_HOST]>=5,'Several roof picks, no continuous box');
  assert.equal(claims[ACSET_HOST].n,'ACSET Building · Golden Centrum');
  assert.equal(claims[KOFFIE_HOST].n,'Inspiring Koffie Place');
  assert.ok(Object.values(MAJAPAHIT_ROWS).every(p=>!p.n));
});

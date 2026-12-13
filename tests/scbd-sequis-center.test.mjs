import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {filletGroundRoad} from '../src/world/roads.js';
import {buildSequisCenter} from '../src/world/landmarks/scbd-sequis-center.js';
import {put3DText} from '../src/world/landmarks/text-3d.js';
import {computeWallAlignedOBB,pointInRing,distToRingBoundary} from '../src/world/arch/tectonic-kernel.js';
import {scbdPlantingMask} from '../src/world/vegetation/scbd-planting-mask.js';
import {computeTreeInstanceScale,effectiveCrownRadius,resolveTreeSpeciesIndex} from '../src/world/vegetation/tree-clearance.js';

for(const atlas of ['world','world-canonical']) test('Sequis Center: folded facade, clear Sudirman island and service loop '+atlas, async t=>{
  const rows=JSON.parse(gunzipSync(readFileSync('public/compiled/'+atlas+'.json.gz')));
  const q=rows[0].q, decode=r=>Array.from({length:r.length/2},(_,i)=>[r[i*2]*q,r[i*2+1]*q]);
  const shrubs=[],signs=[],meshes=[];
  const ctx={REC:{b:[],a:[]},state:{},WORLD_ANCHORS:{},patch:m=>m,streetStreamer:{enqueueShrubs:(_,rs)=>shrubs.push(...rs)}};
  initMath(ctx); await initLandmarkToolkit(ctx);
  const near=([x,z])=>x>-2430&&x<-2200&&z>4425&&z<4650;
  const roads=rows.filter(r=>r.k==='r'&&!r.y&&decode(r.p).some(near));
  const intel=createRoadCorridorIndex(roads.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))})));
  const id='w122159930', ring=ctx.orient(rows.find(r=>r.id===id).r.map(decode))[0];
  const neighbors=rows.filter(r=>r.k==='b'&&r.id!==id&&decode(r.r[0]).some(near)).map(r=>decode(r.r[0]));
  const m=Object.fromEntries('silver char dark warm roof glass white cyan pave soil wood cream fin pewter accent'.split(' ').map(s=>[s,s]));
  const {a,boxCx,boxCz}=computeWallAlignedOBB(ring), f=ctx.LK.frame(boxCx,boxCz,a);
  const uv=(x,z)=>[f.u,f.v].map(([ux,uz])=>ux*(x-boxCx)+uz*(z-boxCz));
  const mask=scbdPlantingMask({...ctx,roadIntel:intel});
  let min=Infinity,tri=0,closest=null;
  const clearance=(x,z,y,mat)=>{
    const d=intel.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:12});
    if(d<min){min=d;closest=[mat,x,z,y,...uv(x,z)];}
  };
  ctx.LMK={put(mat,g,fid){
    assert.equal(fid,841); assert.ok(mat);
    const p=g.attributes.position; tri+=(g.index?.count??p.count)/3;
    g.computeBoundingBox(); const {min:lo,max:hi}=g.boundingBox;
    meshes.push({mat,lo,hi,n:p.count});
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      assert.ok(Number.isFinite(x+y+z));
      if(y<5) {
        clearance(x,z,y,mat);
        assert.ok(!neighbors.some(n=>pointInRing(x,z,n)),'foreign parcel '+[x,y,z]);
        const [u,v]=uv(x,z);
        assert.ok(!(y>.3&&y<3.8&&u>-3.63&&u<-.65&&v<-42),'covered walk obstructed '+[u,v]);
      }
      if(y>41.99)assert.ok(pointInRing(x,z,ring),'roof escaped '+[x,y,z]);
    }
    g.dispose();
  }};
  function label(fr,u,v,y,dir,text,h,d,mat,fid,options){
    assert.equal(dir,-1);
    const [x,z]=fr.P(u,v),[nx,nz]=fr.v.map(v=>-v);
    if (y>2) assert.ok(nx<-.93&&nz<0); else assert.ok(nz<-.78&&nx<0);
    signs.push({y,text,mat});
    put3DText(ctx.LMK,mat,text,x,y,z,nx,nz,h,d,fid,options.track,options.embed);
  }
  buildSequisCenter(ctx,{fid:841,ring},m,label);
  assert.equal(ctx.CUSTOM_STERILE_RECTS[0].tag,'sequis-center-arrival');
  assert.ok(meshes.some(g=>g.n>10000 && g.mat==='cream' && g.lo.y>5 && g.hi.y>40));
  assert.ok(meshes.some(g=>g.mat==='cream'&&g.lo.y>41&&g.hi.y>46));
  assert.equal(signs.filter(s=>s.text==='center').length,3);
  assert.equal(signs.filter(s=>s.mat==='accent'&&s.text==='q').length,2);
  assert.ok(shrubs.some(([,y])=>y>40));
  for(const [x,y,z] of shrubs) {
    if(y>40) assert.ok(pointInRing(x,z,ring));
    else {assert.ok(mask.owns(x,z));clearance(x,z,y,'shrub');}
  }
  assert.equal(ctx.state.EXTRA_TREES.length,2);
  for(const [x,z,sp,scale,,,y] of ctx.state.EXTRA_TREES) {
    const radius=effectiveCrownRadius(resolveTreeSpeciesIndex(sp),computeTreeInstanceScale(0,ctx.hj(x,z),scale));
    const [u,v]=uv(x,z);
    assert.ok(mask.owns(x,z)&&u+radius<-4.15&&v-radius>-58.3);
    assert.ok([ring,...neighbors].every(r=>!pointInRing(x,z,r)&&distToRingBoundary(x,z,r)>radius+.42));
    clearance(x,z,y,'tree');
  }
  t.diagnostic(JSON.stringify({min,closest,tri,meshes:meshes.length,shrubs:shrubs.length}));
  assert.ok(min>.26,'drive clearance '+min+' at '+closest);
  assert.ok(tri<21500,'triangle budget '+tri);
});

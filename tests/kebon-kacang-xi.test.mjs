import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import test from 'node:test';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { effectiveCrownRadius, WALL_CLEARANCE_M } from '../src/world/vegetation/tree-clearance.js';
import { clearance } from '../src/world/landmarks/grogol-campus-plan.js';
import { buildKacangXI } from '../src/world/landmarks/kebon-kacang-xi.js';
import { SABANG_CURATION, KACANG_PAIRS, KACANG_HALL, KACANG_PAVILION, KACANG_RIDGE, RUSUN } from '../src/world/landmarks/sabang-plan.js';

async function render(file, only) {
  const raw=JSON.parse(gunzipSync(readFileSync('public/'+file+'.json.gz')));
  const q=raw[0].q, pts2=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const blds=raw.filter(r=>r.k==='b').map(r=>pts2(r.r[0]));
  const roads=raw.filter(r=>r.k==='r').map(r=>({w:r.w||3,c:r.c,l:pts2(r.p)}));
  const area={x:[-680,-578],z:[424,642]};
  const K=clearance(roads,blds,area);
  const ctx={state:{EXTRA_TREES:[]},WORLD_ANCHORS:{},REC:{b:[]},pts2,patch:x=>x,FT:[{}]};
  initMath(ctx); await initLandmarkToolkit(ctx);
  for(const key of ['box','cyl','ext','edges'])ctx[key]=ctx.LK[key];
  const parts=[];
  ctx.LMK={put(mat,g,fid){
    assert.ok(mat,'material for '+fid);
    g.computeBoundingBox();
    const {min,max}=g.boundingBox;
    assert.ok([...min,...max].every(Number.isFinite),mat+' '+fid);
    parts.push({mat,fid,min,max});
    g.dispose();
  }};
  ctx.matAndesite='foot';ctx.stoneLM='steel';
  ctx.archGlassPBR=ctx.archSolidPBR=(m,key)=>key;
  const hosts=new Map(raw.filter(r=>r.k==='b'&&(!only||only===r.id)).map(r=>[r.id,r]));
  ctx.getB=id=>{
    const r=hosts.get(id);
    return r&&{r,fid:id,ring:ctx.orient([pts2(r.r[0])])[0]};
  };
  ctx.addDet=(id,fn)=>{const b=ctx.getB(id);if(b)fn(b);};
  const grounds=buildKacangXI(ctx,K);
  return {ctx,K,parts,grounds};
}

// Sample both long edges as well as the middle. In the first iteration an
// apparently clear north/south walkway actually cut a corner of a west wing.
function verifyGrounds({ctx,K,grounds}){
  const {walks,parked,trees}=grounds, anchors=ctx.WORLD_ANCHORS.parkedVehicles;
  const buffers=walks.map(([x,z,X,Z,w])=>{
    const length=Math.hypot(X-x,Z-z), f=ctx.LK.frame((x+X)/2,(z+Z)/2,Math.atan2(Z-z,X-x));
    const n=Math.ceil(length*5);
    for(let i=0;i<=n;i++)for(const j of [-1,0,1]){
      const [u,v]=f.P((i/n-.5)*length,j*w/2);
      assert.ok(K.road(u,v)>=0 && K.bld(u,v)>.10,'walk clips building or road '+[u,v]);
    }
    return {f,w,length};
  });
  assert.ok(buffers.length>=16);
  assert.equal(parked.length,anchors.length);
  assert.ok(anchors.some(p=>p.kind==='moto') && anchors.some(p=>p.kind==='car'));
  for(const p of anchors){
    const f=ctx.LK.frame(p.x,p.z,-p.yaw), bike=p.kind==='moto';
    for(const i of [-1,0,1])for(const j of [-1,0,1]){
      const [u,v]=f.P(i*(bike?1.07:2.64),j*(bike ? .48 : 1.195));
      assert.ok(K.road(u,v)>=.32 && K.bld(u,v)>=.36,'bay on road or building '+[u,v]);
      for(const {f:g,w,length} of buffers){
        const x=u-g.cx,z=v-g.cz;
        assert.ok(Math.abs(x*g.u[0]+z*g.u[1])>=length/2 || Math.abs(x*g.v[0]+z*g.v[1])>=w/2,
          'bay must leave the path clear '+[u,v]);
      }
    }
  }
  assert.equal(trees.length,ctx.state.EXTRA_TREES.length);
  assert.ok(trees.length>=12);
  for(const [x,z,sp,scale] of ctx.state.EXTRA_TREES){
    assert.ok(K.road(x,z)>=1 && K.bld(x,z)>=effectiveCrownRadius(sp,scale*1.28)+WALL_CLEARANCE_M);
  }
  for(const i of [-7,0,7])for(const j of [-3.75,0,3.75]){
    const x=-607.25+i,z=441.77+j;
    assert.ok(K.bld(x,z)>1&&K.road(x,z)>0,'SD courtyard stays clear of the hotel and street');
  }
}

for(const atlas of ['data/jakpus-expanded','data/jakpus-canonical','compiled/world']){
  test('Kebon Kacang XI: four-floor paired galleries, shared cores and clear paths '+atlas,async()=>{
    const scene=await render(atlas), {parts}=scene;
    const hosts=new Set([...RUSUN,KACANG_HALL,KACANG_PAVILION]);
    assert.equal(hosts.size,18);
    assert.deepEqual(new Set(parts.map(p=>p.fid).filter(id=>id!==-1)), hosts);
    for(const id of hosts){
      const profile=SABANG_CURATION[id], b=parts.filter(p=>p.fid===id);
      assert.ok(profile.own,id);
      assert.ok(Math.abs(Math.max(...b.map(p=>p.max.y))-profile.h)<.04,'ridge height '+id);
      if(RUSUN.includes(id)){
        assert.equal(profile.lv,4); assert.equal(profile.h,KACANG_RIDGE);
        assert.equal(b.filter(p=>p.mat.startsWith('kkRoof')).length,2);
        assert.equal(b.filter(p=>p.mat==='kkDoor').length,id==='w484874635'||id==='w484874636'?36:40);
      }
    }
    for(const pair of KACANG_PAIRS){
      const core=parts.filter(p=>pair.includes(p.fid) && p.mat==='kkLid');
      assert.equal(core.length,2,'shared stairhead '+pair);
      assert.ok(core.every(p=>p.max.y<KACANG_RIDGE));
    }
    verifyGrounds(scene);
  });
}
test('Kebon Kacang XI: an unloaded wing cannot leave its stair or courtyard behind',async()=>{
  const id=RUSUN[0], {grounds,parts}=await render('compiled/world',id);
  assert.equal(grounds,null);
  assert.ok(parts.every(p=>p.fid===id) && parts.some(p=>p.mat.startsWith('kkRoof')));
  assert.ok(!parts.some(p=>p.mat==='kkLid'));
});

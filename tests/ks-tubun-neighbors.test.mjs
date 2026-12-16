import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pointInRing, distToRingBoundary } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import * as sites from '../src/world/landmarks/ks-tubun-neighbors.js';

const mat=Object.fromEntries('body dark glass deck courtEdge courtRed courtBlue coral orange trim paver blueRoof panel mint metal roofTerra plinth'.split(' ').map(v=>[v,v]));
for(const atlas of ['world','world-canonical'])test(atlas+': Kota Bambu four stand-alone building and public-edge owners',async t=>{
  const rows=JSON.parse(gunzipSync(readFileSync('public/compiled/'+atlas+'.json.gz')));
  const near=([x,z])=>x>=-2180&&x<=-1900&&z>=224&&z<=575;
  const q=rows[0].q,pts2=a=>Array.from({length:a.length/2},(_,i)=>[a[i*2]*q,a[i*2+1]*q]);
  const ctx={state:{},WORLD_ANCHORS:{},REC:{b:[]},pts2,patch:m=>m};
  initMath(ctx);await initLandmarkToolkit(ctx);
  ctx.roadIntel=createRoadCorridorIndex(rows.filter(r=>r.k==='r'&&!r.y&&pts2(r.p).some(near))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),false))})));
  const hosts=rows.filter(r=>r.k==='b'&&r.id!==sites.RUSUN_STALE_GAPFILL&&r.r?.[0]&&pts2(r.r[0]).some(near))
    .map(r=>[r.id,pts2(r.r[0])]);
  const ids=[sites.RUSUN_ID,sites.KPP_ID,sites.ANNEX_ID,sites.SDN_ID];
  for(const [i,fn] of [sites.buildRusunKSTubun,sites.buildTubunTaxBlock,sites.buildTubunTaxBlock,sites.buildTubunSchool].entries()){
    const id=ids[i],r=rows.find(p=>p.id===id);
    const ring=ctx.orient([pts2(r.r[0])])[0],fid=i+20;
    const cx=ring.reduce((v,p)=>v+p[0],0)/ring.length,cz=ring.reduce((v,p)=>v+p[1],0)/ring.length;
    const tally=new Map();
    let min=Infinity,top=0,tri=0;
    ctx.LMK={put(material,g,owner,meta){
      assert.ok(material&&g&&owner===fid);
      const role=meta?.role;
      tally.set(role,(tally.get(role)??0)+1);
      const p=g.attributes.position;
      tri+=(g.index?.count??p.count)/3;
      for(let j=0;j<p.count;j++){
        const x=p.getX(j),y=p.getY(j),z=p.getZ(j);
        assert.ok(Number.isFinite(x+y+z));
        if(y<5.0)min=Math.min(min,ctx.roadIntel.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:45}));
        if(y>1&&y<16)for(const [n,b] of hosts)
          assert.ok(n===id||!pointInRing(x,z,b)||distToRingBoundary(x,z,b)<.122,'part crosses neighboring '+n);
        if(role==='roof-core'&&i===0)assert.ok(pointInRing(x,z,ring),'roof service block outside the roof');
        top=Math.max(top,y);
      }
      g.dispose();
    }};
    fn(ctx,{r,ring,cx,cz,fid},mat,i===2);
    assert.ok(min>.135,id+' sits across the lane');
    assert.ok(top>r.h&&top<61);
    assert.ok(tri<(i===0?32000:8100),id+' exceeds facade budget');
    if(i===0){
      assert.equal(r.lv,16);
      assert.equal(tally.get('roof-core'),3);
      assert.equal(tally.get('court-hoop-rim'),2);
      assert.equal(tally.get('court-hardscape'),1);
      assert.equal(tally.get('upper-punched-concrete'),12);
      assert.ok(tally.get('upper-attached-insets')>=30);
      sites.initRusunKSTubunParcel(ctx,ring);
      for(const [x,z] of ctx.state.EXTRA_TREES){
        assert.ok(!ctx.CUSTOM_NO_TREE_RECTS.some(([l,r,n,s])=>x>l&&x<r&&z>n&&z<s),'native tree would be culled');
        assert.ok(!ctx.roadIntel.isOnGroundCarriageway(x,z,1.04),'new tree in lane');
      }
    }else if(i===1){
      assert.equal(tally.get('roof-core'),2);
    }else if(i===2){
      assert.equal(tally.get('annex-metal-cap'),1);
    }else{
      assert.equal(tally.get('three-wing-tile'),3);
      assert.equal(tally.get('gate-pier'),2);
    }
    t.diagnostic(JSON.stringify({id,min,top,tri}));
  }
  assert.ok(ctx.state.EXTRA_TREES.length>=11);
  assert.ok(ctx.WORLD_ANCHORS.parkedVehicles.length>=2);
});

test('a single estimated synthetic building at the photographed Rusun sign garden is suppressed only with its actual host',()=>{
  const s=readFileSync('src/world/buildings/osm-buildings.js','utf8');
  assert.match(s,/r.id === 'ov_62cd3408a5'[\s\S]{1,110}missing_procedural_estimate'[\s\S]{1,115}b.id === 'w505444563'/);
  assert.doesNotMatch(s,/r.id === 'ov_39d3c849ff'/);
});

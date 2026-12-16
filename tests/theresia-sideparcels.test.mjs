import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { distToRingBoundary, pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { effectiveCrownRadius, computeTreeInstanceScale, resolveTreeSpeciesIndex, WALL_CLEARANCE_M } from '../src/world/vegetation/tree-clearance.js';
import { sideParcelPlan,buildTheresiaSideParcels,THERESIA_SIDEPARCELS_CURATION as sites } from '../src/world/landmarks/theresia-sideparcels.js';
import { planSabang, SABANG_CURATION } from '../src/world/landmarks/sabang-plan.js';

test('Theresia street rows have one owner and no obsolete sign',()=>{
  assert.equal(Object.keys(sites).length,26);
  for(const id of Object.keys(sites)) {
    assert.equal(sites[id].own,true);
    assert.equal(SABANG_CURATION[id],undefined,id);
  }
  assert.match(sites.w317753795.n,/ZAP.*MEN\/O\/LOGY/);
  assert.doesNotMatch(JSON.stringify(sites),/Pisa|Michelle/);
  assert.equal(sites.w483407241.t,'restaurant');
  assert.equal(sites.w481722157.lv,0);
});

for (const suffix of ['', '-canonical']) {
  const raw=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=raw[0].q;
  const points=p=>Array.from({length:p.length/2},(_,i)=>[p[i*2]*q,p[i*2+1]*q]);
  const near=([x,z])=>x>=-430&&x<=120&&z>340&&z<990;
  const roads=raw.filter(r=>r.k==='r'&&!r.y&&points(r.p).some(near));
  const records=raw.filter(r=>r.k==='b'&&points(r.r[0]).some(near));
  for(const lite of [false,true])test('Theresia street frontages: '+(suffix||'default')+' lite='+lite,async t=>{
    const shrubs=[],bounds=new Map(),hips=new Set(),seen=new Set();
    const ctx={REC:{b:[]},state:{},patch:m=>m,archGlassPBR:m=>m,archSolidPBR:m=>m,
      WORLD_ANCHORS:{},matAndesite:'andesite',matTerra:'terra',spbuRed:'red',
      streetStreamer:{enqueueShrubs:(_,rows)=>shrubs.push(...rows)}};
    initMath(ctx);
    await initLandmarkToolkit(ctx);
    Object.assign(ctx,ctx.LK);
    const nbr=records.map(r=>{
      const ring=ctx.orient(r.r.map(points))[0];
      const x=ring.map(p=>p[0]),z=ring.map(p=>p[1]);
      return [r.id,ring,[Math.min(...x),Math.min(...z),Math.max(...x),Math.max(...z)]];
    });
    const byId=new Map(nbr);
    const check=JSON.stringify([...byId]);
    ctx.roadIntel=createRoadCorridorIndex(roads.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,points(r.p),lite))})));
    ctx.inBld=(x,z)=>nbr.some(([,poly])=>pointInRing(x,z,poly));
    ctx.addDet=(id,fn)=>{
      assert.ok(byId.has(id)&&!seen.has(id),id);
      seen.add(id);
      fn({ring:byId.get(id),fid:id});
    };
    let min=Infinity,tris=0;
    ctx.LMK={put(m,g,id){
      assert.ok(m&&sites[id],id);
      const pos=g.attributes.position;
      const high=Math.max(...Array.from({length:pos.count},(_,i)=>pos.getY(i)));
      if(Math.abs(high-sites[id].h)<.015){
        const p=sideParcelPlan(ctx,id,byId.get(id));
        if(!['deck','open'].includes(p.roof)){
          // A roof may meet a gable wall, but its horizontal projection must
          // cover the host exactly once with four crisp, upward-facing slopes.
          const expected=Math.abs(ctx.areaR(ctx.LK.offR(p.ring,.095)));
          const normals=new Set();
          let area=0;
          assert.equal(g.index,null);
          for(let i=0;i<pos.count;i+=3){
            const a=ctx.areaR([i,i+1,i+2].map(k=>[pos.getX(k),pos.getZ(k)]));
            if(Math.abs(a)<.002)continue;
            assert.ok(a<0,id+' downward pitch');
            area-=a;
            const n=g.attributes.normal;
            normals.add([n.getX(i),n.getZ(i)].map(k=>Math.round(k*100)).join());
          }
          assert.ok(Math.abs(expected-area)<.03,id+' roof coverage: '+area+'/'+expected);
          assert.ok(normals.size>=4&&normals.size<=6,id+' unresolved roof creases');
          hips.add(id);
        }
      }
      tris+=(g.index?.count??pos.count)/3;
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),z=pos.getZ(i),y=pos.getY(i);
        assert.ok(Number.isFinite(x+z+y),id);
        min=Math.min(min,ctx.roadIntel.minGroundEdgeClearance(x,z));
        bounds.set(id,Math.max(y,bounds.get(id)??0));
        for(const [other,ring,b] of nbr){
          if(other===id||x<b[0]||x>b[2]||z<b[1]||z>b[3])continue;
          if(pointInRing(x,z,ring))assert.fail(id+' overlaps '+other+' at '+[x,y,z]);
        }
      }
      g.dispose();
    }};
    buildTheresiaSideParcels(ctx);
    assert.equal(JSON.stringify([...byId]),check);
    assert.ok(min>=2.099,'public walk '+min);
    assert.equal(bounds.size,26);
    assert.equal(hips.size,23);
    for(const [id,top] of bounds)assert.ok(Math.abs(sites[id].h-top)<.2,id+' top '+top);
    assert.equal(ctx.CUSTOM_STERILE_RECTS.length,26);
    assert.equal(ctx.theresiaSideEntrances.length,26);
    assert.equal(ctx.WORLD_ANCHORS.parkedVehicles.length,1);
    for(const {id,x,z,radius} of ctx.theresiaSideEntrances){
      const p=sideParcelPlan(ctx,id,byId.get(id));
      assert.ok(Math.abs(ctx.roadIntel.minGroundEdgeClearance(x,z)-2.1)<.01,id+' misses pavement');
      for(const point of p.paving.slice(2))assert.ok(Math.abs(ctx.roadIntel.minGroundEdgeClearance(...point)-2.1)<.01,id);
      assert.ok(radius>=1.2);
      // Two walls retreat from the original shared sliver; test the actual
      // threshold against its corrected wall and all other mapped shells.
      for(let i=p.slope*p.door+.06;i<p.d;i+=.35){
        const pt=p.f.P(p.door,i);
        assert.ok(!nbr.some(([key,poly])=>pointInRing(...pt,key===id?p.ring:poly)),id+' path obstructed');
      }
      for(const [u,,v] of shrubs){
        const along=(u-p.f.cx)*p.f.v[0]+(v-p.f.cz)*p.f.v[1];
        const across=(u-p.f.cx)*p.f.u[0]+(v-p.f.cz)*p.f.u[1];
        if(along>.08&&along<p.d)assert.ok(Math.abs(across-p.door)>radius,id+' planter across entrance');
      }
    }
    assert.ok(shrubs.length>100&&ctx.state.EXTRA_TREES.length>12);
    for(const [x,z,sp,scale,age,src] of ctx.state.EXTRA_TREES){
      const radius=effectiveCrownRadius(resolveTreeSpeciesIndex(sp),computeTreeInstanceScale(src,age,scale));
      const distance=Math.min(...nbr.map(([,ring])=>distToRingBoundary(x,z,ring)));
      assert.ok(distance>=radius+WALL_CLEARANCE_M,[x,z,sp,radius,distance].join());
    }
    const inputs=[roads.map(r=>({...r,l:points(r.p)})),nbr.map(v=>v[1]),[]];
    const crosses=plan=>Object.values(plan.streets).flat().filter(([x,z])=>
      ctx.theresiaSideAprons.some(r=>pointInRing(x,z,r))).length;
    const old=crosses(planSabang(...inputs));
    assert.ok(old>0);
    assert.equal(crosses(planSabang(...inputs,ctx.theresiaSideAprons)),0);
    t.diagnostic([tris+' triangles',min.toFixed(2)+' m footway',old+' previous apron conflicts'].join(', '));
  });
}

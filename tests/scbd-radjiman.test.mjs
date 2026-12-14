import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { buildRadjiman } from '../src/world/landmarks/scbd-radjiman.js';
import { SCBD_SEMANGGI_CURATION } from '../src/world/landmarks/scbd-semanggi.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing, distToRingBoundary } from '../src/world/arch/tectonic-kernel.js';
import { scbdPlantingMask } from '../src/world/vegetation/scbd-planting-mask.js';
import { computeTreeInstanceScale, effectiveCrownRadius } from '../src/world/vegetation/tree-clearance.js';

for(const atlas of ['world','world-canonical'])test('Radjiman: no escaped lobes or parked-up door on '+atlas,async t=>{
  const rows=JSON.parse(gunzipSync(readFileSync('public/compiled/'+atlas+'.json.gz')));
  const q=rows[0].q,decode=r=>Array.from({length:r.length/2},(_,i)=>[r[i*2]*q,r[i*2+1]*q]);
  const near=([x,z])=>x>-2390&&x<-2190&&z>4400&&z<4625;
  const shrubs=[],ctx={REC:{b:[],a:[]},state:{},WORLD_ANCHORS:{},patch:m=>m,
    streetStreamer:{enqueueShrubs:(_,s)=>shrubs.push(...s)}};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const roads=rows.filter(r=>r.k==='r'&&!r.y&&decode(r.p).some(near));
  for(const id of ['w1109105150','w1109105151','w1481292144','w998288836','w1263520690'])assert.ok(roads.some(r=>r.id===id));
  const intel=createRoadCorridorIndex(roads.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))})));
  const mask=scbdPlantingMask({...ctx,roadIntel:intel});
  const parts={w656621437:'tower',w656621438:'lobby',w656621439:'rear'};
  const neighbors=rows.filter(b=>b.k==='b'&&!parts[b.id]&&decode(b.r[0]).some(near)).map(b=>decode(b.r[0]));
  const mat=Object.fromEntries('stone dark silver cream glass clear roof gold soil eave'.split(' ').map(s=>[s,s]));
  const f=ctx.LK.frame(-2303.75,4481.25,Math.atan2(-21.5,33.5));
  const uv=(x,z)=>[f.u,f.v].map(([a,b])=>(x-f.cx)*a+(z-f.cz)*b);
  let min=Infinity,closest,tri=0,glyphs=0,lights=0,door=0,plant=0,escaped=0;
  const check=(x,z,kind)=>{
    const d=intel.minGroundEdgeClearance(x,z,{driveOnly:false,maxDist:20});
    if(d<min){min=d;closest=[kind,x,z,...uv(x,z)];}
    assert.ok(!neighbors.some(p=>pointInRing(x,z,p)),'neighbor '+[kind,x,z]);
  };
  for(const [fid,part] of Object.entries(parts)){
    assert.ok(SCBD_SEMANGGI_CURATION[fid].own);
    if(part!=='tower')assert.equal(SCBD_SEMANGGI_CURATION[fid].n,'');
    const ring=ctx.orient(rows.find(r=>r.id===fid).r.map(decode))[0];
    if(part==='tower'){
      const [cx,cz]=[0,1].map(i=>ring.reduce((s,p)=>s+p[i],0)/ring.length);
      for(const [x,z] of ring)if(!pointInRing(cx+(x-cx)*.93,cz+(z-cz)*.93,ring))escaped++;
    }
    ctx.LMK={put(m,g,id){
      assert.equal(fid,id);assert.ok(m);
      const p=g.attributes.position; tri+=(g.index?.count??p.count)/3;
      if(m==='gold')glyphs++;
      if(m==='eave')lights++;
      if(m==='clear')door++;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        assert.ok(Number.isFinite(x+y+z));
        const [u,v]=uv(x,z);
        if(part!=='lobby'||v>0.01){
          assert.ok(pointInRing(x,z,ring),'escaped '+[part,m,x,y,z,u,v]);
          if(m==='glass')assert.ok(distToRingBoundary(x,z,ring)>.65,'shallow glass '+[part,m,x,y,z,u,v]);
        }
        if(y<4.4){
          check(x,z,m);
          assert.ok(!(y>.29&&y<3.6&&v<1.58&&v>-.8&&u>-8.24&&u<-2.15),'drop-off door obstruction '+[m,u,v,y]);
          assert.ok(!(y>.29&&y<3.6&&v<1.36&&v>-19&&u>11.19&&u<14.2),'sidewalk entrance obstruction '+[m,u,v,y]);
        }
        if(m==='gold')assert.ok(Math.abs(u+5.2)<5.43&&v<-15.7&&v>-16&&y<2.17&&y>.54);
        if(part==='tower'&&y>80){
          assert.ok(distToRingBoundary(x,z,ring)>1.8);
          plant++;
        }
      }
      if(part==='lobby'&&m==='stone'){
        // Clip the whole approach, not just its vertices: the inner
        // corners of a filleted one-lane turn are the pinch points.
        for(let j=0;j<(g.index?.count??p.count);j+=3){
          for(let k=0;k<3;k++){
            const a=g.index?.getX(j+k)??(j+k), b=g.index?.getX(j+(k+1)%3)??(j+(k+1)%3);
            const dx=p.getX(b)-p.getX(a),dz=p.getZ(b)-p.getZ(a);
            const steps=Math.ceil(Math.hypot(dx,dz)/.22);
            for(let step=1;step<steps;step++){
              const x=p.getX(a)+dx*step/steps,z=p.getZ(a)+dz*step/steps;
              check(x,z,'threshold');
            }
          }
        }
      }
      g.dispose();
    }};
    buildRadjiman(ctx,{fid,ring},mat,part);
  }
  for(const [x,,z] of shrubs){check(x,z,'shrub');assert.ok(mask.owns(x,z),'scatter '+[x,z]);}
  for(const [x,z,s,scale] of ctx.state.EXTRA_TREES){
    const radius=effectiveCrownRadius(s,computeTreeInstanceScale(0,ctx.hj(x,z),scale));
    assert.ok(mask.owns(x,z));
    assert.ok(intel.minGroundEdgeClearance(x,z,{driveOnly:false,maxDist:20})>radius+.4);
    check(x,z,s);
  }
  assert.equal(ctx.state.EXTRA_TREES.length,2);
  assert.equal(ctx.CUSTOM_STERILE_RECTS.length,2);
  assert.ok(shrubs.length>=28 && glyphs>48 && door>0 && lights===6);
  assert.ok(escaped>=5&&plant>0);
  t.diagnostic(JSON.stringify({tri,min,closest,escaped,shrubs:shrubs.length,glyphs}));
  assert.ok(min>.21,'lane intrusion '+[min,...closest]);
  assert.ok(tri<16000,'three-host budget '+tri);
});

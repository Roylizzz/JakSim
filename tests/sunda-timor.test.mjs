import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import test from 'node:test';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { buildFrenchScreen, buildInstitute, buildSundaTower, buildGeha } from '../src/world/landmarks/sunda-timor.js';
import { THAMRIN_CORRIDOR_CURATION as hosts } from '../src/world/landmarks/thamrin-corridor.js';
import { MIDRISE } from '../src/world/landmarks/sabang-plan.js';
import { pointInRing, distToRingBoundary } from '../src/world/arch/tectonic-kernel.js';
const clearance=(poly,x,z)=>(pointInRing(x,z,poly)?-1:1)*distToRingBoundary(x,z,poly);
import { createGeoAuditSession, runGeoAudit } from '../src/world/arch/geo-audit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';

const builders = {
  w658653978:buildSundaTower, w120691346:buildGeha,
  w122140863:buildFrenchScreen, w481722154:buildInstitute,
};
const palette = Object.fromEntries('roof ivory trim stone soil glass dark salmon paving tactile'.split(' ').map(k=>[k,k]));

test('Sunda tower belongs to one builder, independently of 5-storey Wisma Geha',()=>{
  for(const id in builders) {
    assert.equal(hosts[id].own,true);
    assert.equal(MIDRISE[id],undefined);
  }
  assert.doesNotMatch(hosts.w658653978.n,/Geha/);
  assert.match(hosts.w120691346.n,/Geha/);
});

for(const path of ['compiled/world','compiled/world-canonical']) test(path+': Sunda, Timor and the Thamrin return',async t=>{
  const data=JSON.parse(gunzipSync(readFileSync('public/'+path+'.json.gz')));
  const q=data[0].q;
  const pts=a=>Array.from({length:a.length/2},(_,i)=>[a[i*2]*q,a[i*2+1]*q]);
  const near=([x,z])=>x>=-510 && x<=-345 && z>=500 && z<=656;
  const roads=data.filter(r=>r.k==='r'&&!r.y&&pts(r.p).some(near));
  const shapes=data.filter(r=>r.k==='b'&&pts(r.r[0]).some(near)).map(r=>[r.id,pts(r.r[0])]);
  const plants=[], shapes3=[], audit=createGeoAuditSession();
  const ctx={REC:{b:[]}, state:{}, FT:{}, WORLD_ANCHORS:{},patch:m=>m,
    streetStreamer:{enqueueShrubs:(_,rows)=>plants.push(...rows)}};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const index=createRoadCorridorIndex(roads.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts(r.p),false))})));
  const drive=(x,z)=>index.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:100});
  let min=Infinity,tris=0;
  for(const [id,build] of Object.entries(builders)) {
    const ring=shapes.find(([k])=>k===id)[1];
    ctx.FT[id]={};
    let top=0;
    ctx.LMK={put(mat,geo,fid){
      assert.ok(mat); assert.equal(fid,id);
      audit.record(geo,{fid:Number(id.slice(1)),matKey:mat});
      const p=geo.attributes.position;
      tris+=(geo.index?.count??p.count)/3;
      geo.computeBoundingBox();
      const {min:lo,max:hi}=geo.boundingBox;
      shapes3.push({lo,hi,mat,id});
      top=Math.max(top,hi.y);
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        assert.ok(Number.isFinite(x+y+z));
        min=Math.min(min,drive(x,z));
        for(const [k,poly] of shapes) if(k!==id && clearance(poly,x,z)<-.025)
          assert.fail(id+' '+mat+' overlaps '+k+' at '+[x,y,z]);
      }
      geo.dispose();
    }};
    build(ctx,{ring,fid:id},palette);
    assert.ok(Math.abs(ctx.FT[id].top-top)<.07,id+' top '+top);
    const group=shapes3.filter(s=>s.id===id);
    if(id==='w658653978') {
      const bands=group.filter(s=>s.mat==='dark'&&s.hi.x-s.lo.x>31&&s.hi.y-s.lo.y<.7&&s.lo.y>5.91);
      assert.ok(bands.length>=18);
    }
    if(id==='w122140863') {
      assert.match(ctx.FT[id].hTxt,/5 plantas/);
      assert.ok(group.filter(s=>s.mat==='ivory' && s.lo.y>7 && s.hi.y>21).length>84);
    }
  }
  const trees=ctx.state.EXTRA_TREES;
  for(const [x,y,z] of [...plants,...trees.map(([x,z,,,,,y])=>[x,y,z])]){
    assert.ok(shapes3.some(s=>s.mat==='soil'&&x>s.lo.x&&x<s.hi.x&&z>s.lo.z&&z<s.hi.z&&Math.abs(s.hi.y-y)<.002));
    assert.ok(drive(x,z)>1.5);
    for(const [k,ring] of shapes) assert.ok(clearance(ring,x,z)>.43,k+' foliage '+[x,z]);
  }
  assert.ok(trees.length>=16&&plants.length>100);
  assert.ok(min>.25,'road clearance '+min);
  assert.ok(tris<18000,'triangles '+tris);
  const issues=runGeoAudit(audit);
  t.diagnostic(JSON.stringify({tris,min,trees:trees.length,shrubs:plants.length,defects:issues.byCode}));
  assert.deepEqual(issues.byCode,{},issues.defects[0]?.message);
});

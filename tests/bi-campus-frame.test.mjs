import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import test from 'node:test';
import assert from 'node:assert/strict';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { runGeoAudit, createGeoAuditSession } from '../src/world/arch/geo-audit.js';
import { pointInRing, distToRingBoundary } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { buildBiNorthWing, buildBiStrips, buildBiCrownTower, buildBaitulIhsan } from '../src/world/landmarks/bi-campus-frame.js';

const builders = {
  w492941902: [buildBiNorthWing, false],
  w655649074: [buildBiNorthWing, true],
  w655649062: [buildBiStrips, 'arsek'],
  w28715606: [buildBiStrips, 'tipikal'],
  w497570565: [buildBiStrips, 'garden'],
  w655649064: [buildBiCrownTower, 104, true],
  w655649067: [buildBiCrownTower, 112, false],
  w497570484: [buildBaitulIhsan],
};
const materials = Object.fromEntries('pedestal stone glass trim roof greenRoof dark dome blue'.split(' ').map(s => [s,s]));

for (const atlas of ['world', 'world-canonical']) test(`${atlas}: BI exterior crowns, lanes and touching hosts agree`, async () => {
  const raw = JSON.parse(gunzipSync(readFileSync(`public/compiled/${atlas}.json.gz`)));
  const q = raw[0].q, pts2 = a => Array.from({ length: a.length/2 }, (_,i) => [a[2*i]*q, a[2*i+1]*q]);
  const ctx = { state:{}, FT:[{},{}], Qd:q, pts2, patch:m=>m, WORLD_ANCHORS:{}, REC:{ b:raw.filter(r=>r.k==='b') } };
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  ctx.FT[1]={};
  const near = ([x,z]) => x>-1010 && x<-620 && z>-425 && z<-68;
  const drive = createRoadCorridorIndex(raw.filter(r=>r.k==='r'&&!r.y&&pts2(r.p).some(near))
    .map(r=>({ r, pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),false)) })));
  const hosts = ctx.REC.b.filter(r=>builders[r.id]).map(r=>[r.id,pts2(r.r[0])]);
  assert.equal(hosts.length, Object.keys(builders).length);
  let tri=0;
  const records = {};
  for (const [id,ring] of hosts) {
    const session=createGeoAuditSession(), meshes=[];
    const [build,...args]=builders[id];
    let peak=-Infinity, clearance=Infinity, mats={};
    ctx.LMK={put(mat,g,fid){
      assert.ok(materials[mat] && fid===1);
      session.record(g,{fid,matKey:mat});
      meshes.push(g);
      mats[mat]=(mats[mat]??0)+1;
      const p=g.attributes.position;
      tri+=(g.index?.count??p.count)/3;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        assert.ok(Number.isFinite(x+y+z),id+' has non-finite geometry');
        peak=Math.max(peak,y);
        if(y<4.25)clearance=Math.min(clearance,drive.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:60}));
        if(y>10){
          assert.ok(pointInRing(x,z,ring)||distToRingBoundary(x,z,ring)<=.08,id+' roof spills beyond host');
          for (const [k,r] of hosts)
            assert.ok(k===id||!pointInRing(x,z,r)||distToRingBoundary(x,z,r)<=.07,id+' overlaps '+k);
        }
      }
    }};
    build(ctx,{fid:1,ring},materials,...args);
    assert.ok(clearance>.08,id+' crosses a mapped drivable strip: '+clearance);
    assert.ok(Math.abs(peak-ctx.FT[1].top)<.075,id+' picking height differs: '+peak+'/'+ctx.FT[1].top);
    assert.deepEqual(runGeoAudit(session).byCode,{},id+' overlaps or malformed surfaces');
    for(const mesh of meshes)mesh.dispose();
    records[id]={peak,mats};
  }
  assert.ok(tri < 31000,'district façade budget');
  assert.equal(records.w492941902.mats.roof,1);
  assert.equal(records.w655649074.mats.roof,1);
  assert.notEqual(records.w492941902.mats.trim,records.w655649074.mats.trim,'C and D are not cloned');
  assert.equal(records.w497570484.mats.blue,9,'patterned main dome + minaret cap');
  assert.equal(records.w497570484.mats.dome,26,'cream wedges + two small domes');
  assert.ok(records.w655649067.peak>records.w655649064.peak);
});

test('BI catalog has eight independent builders and keeps the heritage group',()=>{
  const s=readFileSync('src/world/landmarks/monas-park-bi.js','utf8');
  for(const id of Object.keys(builders))
    assert.equal(s.split(`addDet('${id}'`).length,2,id+' must have a single exterior owner');
  assert.ok(s.includes("addDet('w499205077'"));
});

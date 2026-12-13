import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {scbdPlantingMask} from '../src/world/vegetation/scbd-planting-mask.js';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {pointInRing} from '../src/world/arch/tectonic-kernel.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {filletGroundRoad} from '../src/world/roads.js';
import {createScbdSuites,SUITES_ID,SUITES_HEIGHT} from '../src/world/landmarks/scbd-suites.js';
import {SCBD_ENV_CURATION} from '../src/world/landmarks/scbd-district-env.js';
for(const a of ['world','world-canonical']) test('Suites has 103m top, private north pool and clear public/service lanes '+a,async t=>{
  const rows=JSON.parse(gunzipSync(readFileSync('public/compiled/'+a+'.json.gz')));
  const scale=rows[0].q, ring=p=>Array.from({length:p.length/2},(_,i)=>[p[i*2]*scale,p[i*2+1]*scale]);
  const ctx={REC:{b:[]},state:{},WORLD_ANCHORS:{},patch:m=>m};
  initMath(ctx);await initLandmarkToolkit(ctx);
  const nearby=([x,z])=>x>=-1770&&x<=-1680&&z>=4575&&z<=4680;
  const way=rows.filter(r=>r.k==='r'&&!r.y&&ring(r.p).some(nearby)).map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,ring(r.p),false))}));
  const street=createRoadCorridorIndex(way);
  const own=ctx.orient(rows.find(r=>r.id===SUITES_ID).r.map(ring))[0];
  const other=rows.filter(b=>b.k==='b'&&b.id!==SUITES_ID&&ring(b.r[0]).some(nearby)).map(b=>[b.id,ring(b.r[0])]);
  const shrubs=[];
  ctx.streetStreamer={enqueueShrubs:(key,data)=>{assert.equal(key,'scbd-suites-court');shrubs.push(...data);}};
  const m=Object.fromEntries('trim metal glass shadow stone roof water soil'.split(' ').map(x=>[x,x]));
  let max=-Infinity,min=Infinity,closest=Infinity,triangles=0,water=0,rails=0;
  assert.ok(SCBD_ENV_CURATION[SUITES_ID].own);
  assert.equal(SCBD_ENV_CURATION[SUITES_ID].h,SUITES_HEIGHT);
  ctx.LMK={put(mat,g,fid){
    assert.equal(fid,1);assert.ok(mat);
    const p=g.attributes.position;
    g.computeBoundingBox(); const bb=g.boundingBox;
    triangles+=(g.index?.count??p.count)/3;
    if (mat==='water') water++;
    if (mat==='metal'&&Math.abs(bb.max.y-bb.min.y-.078)<.003) rails++;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      assert.ok(Number.isFinite(x+y+z));
      max=Math.max(max,y);min=Math.min(min,y);
      if (y<6) closest=Math.min(closest,street.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:8}));
      if (mat==='water') assert.ok(z<4615&&!pointInRing(x,z,own));
      if(y>94) assert.ok(pointInRing(x,z,own),'crown overhang '+[x,y,z]);
      if(y<6) for(const [id,r] of other) assert.ok(!pointInRing(x,z,r),id+' collision '+[x,z]);
    }
    g.dispose();
  }};
  createScbdSuites(ctx,m)({fid:1,ring:own});
  assert.ok(Math.abs(max-SUITES_HEIGHT)<.01&&Math.abs(min+.15)<.01);
  assert.ok(closest>.3,'road clearance '+closest);
  assert.ok(triangles<22000 && rails>70 && water===1 && shrubs.length===3);
  t.diagnostic('triangles '+triangles+', nearest public/service lane gap '+closest.toFixed(2)+' m');
});

test('renderer-wide scatter does not insert trunks into the verified Suites water court',()=>{
 const {owns}=scbdPlantingMask({REC:{a:[]}});
 for (const [x,z] of [[-1718.7,4607],[-1727,4603],[-1710,4613]])assert.ok(owns(x,z));
 for (const [x,z] of [[-1732,4606],[-1705.5,4607],[-1718.7,4595]])assert.ok(!owns(x,z));
});

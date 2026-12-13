import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createScbdParkShells } from '../src/world/landmarks/scbd-park-shells.js';

test('Lot 6: ALVA faces west, MGP south; both streets and the walk have real threshold landings', async () => {
  const ctx = { REC:{b:[]}, state:{}, WORLD_ANCHORS:{}, patch:m=>m, archSolidPBR:(_,k)=>k };
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const data = JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world-canonical.json.gz',import.meta.url))));
  const id='w228375703', r=data.find(b=>b.id===id).r[0], q=data[0].q;
  const ring=ctx.orient([Array.from({length:r.length/2},(_,i)=>[r[i*2]*q,r[i*2+1]*q])])[0];
  const palette=Object.fromEntries('glass stone silver cream roof charcoal black timber tile redBrick letter light yellow water cool'.split(' ').map(s=>[s,s]));
  const parts=[];
  let triangles=0;
  ctx.LMK={put:(material,g,fid)=>{
    assert.equal(fid,id);
    triangles+=(g.index?.count??g.attributes.position.count)/3;
    g.computeBoundingBox();
    const {min,max}=g.boundingBox;
    parts.push({material,x:(min.x+max.x)/2,z:(min.z+max.z)/2,min,max});
    g.dispose();
  }};
  createScbdParkShells(ctx,palette)(id,{fid:id,ring},10);
  const signs=parts.filter(p=>p.material==='letter');
  assert.ok(signs.filter(p=>p.x<-2022 && p.z<4785).length>=5);
  assert.ok(signs.filter(p=>p.x>-1990 && p.z>4806).length>=5);
  assert.ok(!signs.some(p=>p.x>-1980),'do not duplicate the ALVA or MGP logo on the park walk');
  for(const [x,z] of [[-2023.29,4779.5],[-1976.93,4783],[-1992,4807.41]])
    assert.ok(parts.some(p=>p.material==='stone'&&Math.hypot(x-p.x,z-p.z)<.05&&Math.abs(p.max.y-.23)<.001), 'missing stepped link at '+[x,z]);
  assert.ok(parts.some(p=>p.material==='stone' && Math.abs(p.min.x+2025.325)<.05 && Math.abs(p.z-4794.49)<.05 && Math.abs(p.max.y-.41)<.001));
  assert.ok(parts.some(p=>p.material==='cream' && p.max.z-p.min.z>46 && p.max.x-p.min.x<11 && p.max.y>8.8));
  assert.ok(parts.some(p=>p.material==='roof' && p.max.y>9.95 && p.max.x-p.min.x>30));
  assert.ok(triangles<2700);
});

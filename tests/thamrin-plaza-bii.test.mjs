import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { THAMRIN_CORRIDOR_CURATION as sites } from '../src/world/landmarks/thamrin-corridor.js';
import { MIDRISE } from '../src/world/landmarks/sabang-plan.js';
import { buildPlazaBII, buildBawaslu, buildBawasluNeighbour } from '../src/world/landmarks/thamrin-plaza-bii.js';

const m = Object.fromEntries('glass dark granite cream stone white metal red green charcoal gold deck orange zinc'.split(' ').map(k=>[k,k]));
const towers = {w120691249:2, w120691311:1, w120691355:3, w120691287:0, w380531355:-1};
for (const suffix of ['', '-canonical']) test('Plaza BII / Bawaslu: distinct street fronts and roof ownership '+suffix, async t => {
  const a = JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz', import.meta.url))));
  const q = a[0].q;
  const points = r => Array.from({ length:r.length/2 }, (_,i) => [r[i*2]*q,r[i*2+1]*q]);
  const ctx = { REC:{b:[]}, state:{}, WORLD_ANCHORS:{}, patch:m=>m };
  initMath(ctx); await initLandmarkToolkit(ctx);
  Object.assign(ctx, ctx.LK);
  const roads = a.filter(r=>r.k==='r' && !r.y && points(r.p).some(([x,z])=> x > -625 && x < -325 && z > 330 && z < 850))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,points(r.p),false))}));
  const index = createRoadCorridorIndex(roads);
  assert.ok(roads.some(({r})=>r.c==='service'));
  for (const [id,tower] of Object.entries(towers)) {
    assert.ok(sites[id]?.own);
    const ring = ctx.orient([points(a.find(r=>r.id===id).r[0])])[0];
    let high = 0, tris = 0, margin = 99, least, pad = 0, roofLetters = 0, rows = 0;
    const outside = [], orange = [], roof = [], grc = [];
    if (tower===0) assert.equal(sites[id].lv,5);
    if (tower===-1) assert.equal(MIDRISE[id], undefined, 'no duplicate street kit');

    const check = (x,z) => {
      const d = index.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:16});
      if (d < margin) { margin = d; least = [x,z]; }
    };
    ctx.LMK = { put(mat,g,fid) {
      assert.ok(mat); assert.equal(fid,853);
      g.computeBoundingBox();
      const { min, max } = g.boundingBox;
      high = Math.max(high,max.y);
      const p = g.attributes.position;
      const n = g.index?.count ?? p.count;
      tris += n/3;
      assert.ok(p.array.every(Number.isFinite));
      if (tower===0) {
        if (mat==='orange') orange.push(min.y);
        if (mat==='zinc') roof.push([min,max]);
        if (mat==='cream' && max.z-min.z>63 && min.y>3 && max.y<17 && max.y-min.y<.15) grc.push(min.y);
        if (mat==='metal' && min.y<.7 && max.y>1.7 && max.x>-525)
          assert.ok(min.z>433 || max.z<425,'obstructed Bawaslu approach');
      }
      if (mat === 'green') {
        ++pad;
        assert.ok(min.y > 159 && max.y < 160.31 && min.x > -437 && max.x < -401);
      }
      if (tower===2 && mat === 'red') {
        assert.ok(min.y > 150 && max.y < 155.25 && max.x < -431);
        ++roofLetters;
      }
      if (g.type === 'ExtrudeGeometry' && mat===(tower===1 ? 'cream':'granite') &&
          min.y>5 && max.y-min.y>.95 && max.y-min.y<1.86 && max.z-min.z>23) rows++;
      // Check each real vertex, not just a plan box or the building centre.
      for (let i=0;i<p.count;i++) {
        const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
        if (!pointInRing(x,z,ring) && outside.length < 4) outside.push([mat,x,y,z]);
        if (tower===2 && y>8) assert.ok(x > -447, 'west arrival extruded into the shaft');
        if (tower===0 && mat==='red') assert.ok(y>11 && y<15 && x>-526, 'ballot box faces east');
        if (y<5.25) check(x,z);
      }
      // A diagonal driveway may bisect a long edge even when both ends clear it.
      if (min.y<5.25) for (let i=0;i<n;i+=3) for (let j=0;j<3;j++) {
        const at = k=>g.index ? g.index.getX(k) : k;
        const a=at(i+j), b=at(i+(j+1)%3);
        if (Math.min(p.getY(a),p.getY(b))>5.25) continue;
        const x=p.getX(a),z=p.getZ(a),dx=p.getX(b)-x,dz=p.getZ(b)-z;
        const steps=Math.ceil(Math.hypot(dx,dz)*2);
        for(let k=1;k<steps;k++) check(x+dx*k/steps,z+dz*k/steps);
      }
      g.dispose();
    }};
    const b = { fid:853, ring };
    if (tower>0) buildPlazaBII(ctx,b,m,tower);
    else if(tower===0) buildBawaslu(ctx,b,m);
    else buildBawasluNeighbour(ctx,b,m);
    t.diagnostic(JSON.stringify({id,high,margin,least,tris,pad,rows,outside}));
    assert.ok(Math.abs(high-sites[id].h) < .01, id+' crown mismatch');
    assert.equal(pad,tower===2 ? 1 : 0);
    if (tower===2) assert.ok(roofLetters >= 8);
    if (tower>0) assert.equal(rows,tower===2 ? 38 : 11);
    if (tower===0) {
      assert.deepEqual(orange.map(y=>+y.toFixed(2)), [3.83,7.53,11.23,14.93,18.76]);
      assert.equal(grc.length,78,'paired cross courses of the open GRC screen');
      assert.ok(Math.max(...grc)<17, 'fifth level is only partially screened');
      assert.ok(roof.some(([lo,hi])=>hi.y-lo.y>2.5 && hi.z-lo.z>64),'long hip, not a flat penthouse');
    }
    assert.deepEqual(outside,[]);
    assert.ok(margin>.1, id+' driveway encroachment '+margin);
  }
});

test('No independent CFD advertising or pad floats at the former 137 m height', () => {
  const overlay = readFileSync(new URL('../src/world/landmarks/thamrin-cfd-showcase.js', import.meta.url),'utf8');
  assert.doesNotMatch(overlay, /['"]w120691249['"]|['"]SINAR MAS['"]/);
});

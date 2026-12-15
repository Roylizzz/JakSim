import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { MeshStandardMaterial, Raycaster, Mesh, Vector3, DoubleSide } from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { offR, distToRingBoundary } from '../src/world/arch/tectonic-kernel.js';
import { wingRoof } from '../src/world/landmarks/wing-roof.js';
import { veteranBeds, veteranFrontage } from '../src/world/landmarks/veteran-frontage.js';

for (const suffix of ['', '-canonical']) {
  const rows = JSON.parse(gunzipSync(readFileSync('public/compiled/world' + suffix + '.json.gz')));
  const q = rows[0].q;
  const pts2 = a => Array.from({length:a.length / 2}, (_,i) => [a[2*i]*q,a[2*i+1]*q]);
  const byId = new Map(rows.filter(r => r.k === 'b').map(r => [r.id, r]));
  const roads = createRoadCorridorIndex(rows.filter(r => r.k === 'r' && !r.y && !r.underpass)
    .map(r => ({...r, pts:pts2(r.p)})));
  const ctx = { REC:{b:[]}, patch:m=>m, state:{EXTRA_TREES:[]}, roadIntel:roads, pts2 };
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const dataset = suffix || 'default';
  test('Roof surface conforms to whole wing, no unsupported rectangular ridge: ' + dataset, t => {
    const [ring] = ctx.orient(byId.get('w28706580').r.map(pts2));
    const geometry = wingRoof([ring], 7, 4.4);
    const p = geometry.attributes.position;
    const rim = offR(ring, 0.32);
    let area = 0, high = 0;
    for (let i=0;i<p.count;i+=3) {
      const tri = [i,i+1,i+2].map(j=>[p.getX(j), p.getZ(j)]);
      if ([i,i+1,i+2].some(j=>p.getY(j)<7)) continue;
      const signed = ctx.areaR(tri);
      assert.ok(signed < 0, 'upward, non-degenerate triangle');
      area -= signed;
      for (let k=0;k<3;k++) {
        if (p.getY(i+k)<=7.32) continue;
        high++;
        assert.ok(ctx.inRing(...tri[k],ring), 'a high ridge cannot bridge a void');
      }
      const c = ctx.centroid(tri);
      assert.ok(ctx.inRing(...c,rim) || distToRingBoundary(...c,rim)<0.001);
    }
    assert.ok(high>0 && p.count/3<4000);
    assert.ok(Math.abs(area - ctx.areaR(rim)) < 0.04, 'projected area matches the eaves');
    t.diagnostic(high+' elevated triangle vertices checked');
  });
  test('Veteran street shells, sky-open court and unobstructed streets: ' + dataset, t => {
    const mat = new MeshStandardMaterial({side:DoubleSide});
    const mats = new Proxy({}, {get:()=>mat});
    let nBeds=0, shrubs=0, pieces=0;
    ctx.streetStreamer = {enqueueShrubs:(_,s)=>{shrubs+=s.length;}};
    for(const [id,type] of [['w122152127','tower'],['w493608148','low'],['w493608112','krida'],['r7247047','court']]) {
      const r = byId.get(id), [ring, hole] = ctx.orient(r.r.map(pts2));
      const ray = hole ? new Raycaster(new Vector3(...[ctx.centroid(hole)[0],40,ctx.centroid(hole)[1]]), new Vector3(0,-1,0)) : null;
      const prior = pieces;
      ctx.LMK = {put:(m,g,fid)=>{
        assert.equal(fid, 77);
        assert.ok(m && g.attributes.position.array.every(Number.isFinite));
        if (ray) assert.equal(ray.intersectObject(new Mesh(g,mat)).length,0,'courtyard is free all the way to the ground');
        pieces++;
      }};
      veteranFrontage(ctx,{fid:77,r},mats,type);
      assert.ok(pieces>prior+10);
      if(!hole) for(const b of veteranBeds(ring,roads)) {
        assert.equal(roads.findGroundRoadAtFootprint(b.x,b.z,b.tx,b.tz,b.half,b.depth,0.45,true),null);
        nBeds++;
      }
    }
    assert.ok(nBeds >= 8 && shrubs>0 && ctx.state.EXTRA_TREES.length>0);
    const porch = ctx.CUSTOM_STERILE_RECTS.find(r=>r.tag==='krida-porch');
    assert.ok(porch, 'signed Krida porch actually emits');
    assert.equal(roads.findGroundRoadAtFootprint(porch.cx,porch.cz,Math.cos(porch.ang),Math.sin(porch.ang),porch.hx,porch.hz,0.35,true),null);
    t.diagnostic(nBeds+' street beds, '+shrubs+' shrubs; '+ctx.state.EXTRA_TREES.length+' trees requested');
  });
}

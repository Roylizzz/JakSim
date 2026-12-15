import test from 'node:test';
import assert from 'node:assert/strict';
import { Raycaster, Scene, ShaderLib, Vector3 } from 'three';
import { initMath } from '../src/core/math.js';
import { createResourceRegistry } from '../src/core/resource-registry.js';
import { createTerrainEngine } from '../src/world/terrain-engine.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { createTerrain } from '../src/disaster/terrain.js';
import { installCraterShader, MAX_CRATERS } from '../src/disaster/crater-shader.js';
import { PROFILES } from '../src/disaster/meteor.js';
import { rng } from '../src/disaster/random.js';

const small = { ...PROFILES.kecil, id: 1, x: -2, y: 93, z: 40, seed: 345, time: 0 };
const near = (a, b, eps = 1e-5) => assert.ok(Math.abs(a - b) <= eps, `${a} vs ${b}`);
function fixture(t, options, waterSurfaces) {
  const terrain = createTerrainEngine(options);
  const ctx = { terrain, getGroundY: terrain.getGroundY, scene: new Scene(), waterSurfaces,
    resources: createResourceRegistry() };
  initMath(ctx);
  const sim = { time: 0, ledger: { craters: [] } };
  const api = createTerrain(ctx, sim);
  t.after(() => api.dispose());
  return { ctx, sim, api, terrain };
}

test('craters deform captured height functions, normals and flat-mode picking, independently of roof contact height', t => {
  for (const mode of ['flat', 'diorama', 'dem']) {
    const { ctx, terrain, api } = fixture(t, { mode });
    const { x, z } = small, { getGroundY } = ctx;
    const before = getGroundY(x, z);
    api.impact(small);
    near(getGroundY(x, z), before - small.depth);
    assert.ok(terrain.getNormal(x + 9, z)[0] < -.2);
    assert.ok(getGroundY(x - 18, z) > before);
    assert.equal(api.blocked(x, z), true);
    assert.equal(api.blocked(x + 23, z), false);
    assert.equal(api.blocked(x + 23, z, 7), true);
    near(terrain.raycastHeight(x, 100, z, 0, -1, 0)[1], before - small.depth);
    assert.equal(getGroundY(x + 65.5, z), terrain.getBaseY(x + 65.5, z));
    api.reset();
    assert.equal(getGroundY(x, z), before);
    assert.equal(api.blocked(x, z), false);
  }
});

test('merged overlapping craters: oblique and sub-grade picks agree with actual triangles across negative tile boundaries', t => {
  const { api, terrain, ctx } = fixture(t);
  api.impact(small);
  api.impact({ ...small, id: 2, x: 13.55, z: 35.74, seed: 63 });
  assert.equal(ctx.getGroundY(small.x, small.z), -small.depth);
  const rand = rng(379);
  const ray = new Raycaster(), out = new Vector3();
  for (let i = 0; i < 80; i++) {
    const origin = new Vector3(rand() * 55 - 23, 18 + 17 * rand(), 20 + rand() * 46);
    const dir = new Vector3(rand() * 19 - 5, -2, 37 + rand() * 6).sub(origin).normalize();
    ray.set(origin, dir);
    const hit = ray.intersectObject(ctx.scene, true)[0];
    assert.ok(hit);
    assert.equal(terrain.raycastHeight(...origin, ...dir, out), out);
    near(hit.point.distanceTo(out), 0);
    near(ctx.getGroundY(out.x, out.z), out.y);
  }
  const side = terrain.raycastHeight(small.x, -2, small.z, -1, 0, 0);
  near(side[1], -2);
});

test('deterministic raised ejecta, road-specific fractures and bounded sparse geometry lifecycle', t => {
  const { ctx, sim, api } = fixture(t);
  const road = createRoadCorridorIndex([{ id: 'r', pts: [[-60,40],[60,40]], w: 9, c: 'primary' }]);
  const stamp = () => {
    api.impact(small);
    const colors = [];
    ctx.scene.traverse(o => {
      if (!o.isMesh) return;
      assert.equal(o.userData.dyn, true);
      colors.push(o.geometry.getAttribute('color').array);
    });
    return colors;
  };
  const base = stamp();
  const stats = api.stats();
  // The ejecta blanket reaches 2 R, so the sparse lattice covers about 4x the bowl.
  assert.ok(stats.triangles > 6000 && stats.triangles < 12000);
  api.reset();
  ctx.roadIntel = road;
  const asphalt = stamp();
  assert.notDeepEqual(asphalt, base);
  api.reset();
  assert.deepEqual(stamp(), asphalt);
  for (let n = 0; n < MAX_CRATERS + 3; n++) api.impact({ ...small, id: n + 3 });
  assert.equal(sim.ledger.craters.length, MAX_CRATERS);
  assert.equal(api.stats().tiles, stats.tiles);
  assert.equal(ctx.resources.getSummary().totals.geometries, stats.tiles);
  api.reset();
  assert.equal(ctx.resources.getSummary().totals.geometries, 0);
  assert.equal(ctx.scene.children.length, 0);
  api.dispose();
  assert.equal(ctx.resources.getSummary().scopeCount, 0);
});

test('water follows river width, excludes islands, surges into an excavation then recovers on simulation time', t => {
  const riverGrid = new Map([['0,0', [[0, 20, 46, 20, 4]]]]);
  const pond = { x0: 50, z0: 0, x1: 75, z1: 50, y: -.58, rings: [
    [[50,0],[75,0],[75,50],[50,50]], [[55,12],[63,12],[63,20],[55,20]],
  ] };
  const { api, terrain, sim } = fixture(t, { riverGrid }, [pond]);
  assert.equal(api.waterAt(59, 16), false);
  assert.equal(api.waterY(65, 16), -.58);
  assert.equal(api.waterAt(18, 24.2), false);
  assert.equal(api.waterAt(18, 20), true);
  const level = api.waterY(18, 20);
  api.impact({ ...small, x: 18, z: 20, water: true });
  assert.ok(api.stats().wetTiles > 0);
  near(terrain.getGroundY(18, 20), terrain.getBaseY(18, 20) - small.depth);
  assert.ok(api.waterY(18, 20) < level - 1);
  sim.time = .45;
  api.render();
  assert.ok(api.waterY(18, 20) > level + 1);
  sim.time = 30;
  near(api.waterY(18, 20), level);
  assert.equal(api.waterAt(18, 27), true);
  api.reset();
  assert.equal(api.waterAt(18, 27), false);
  assert.equal(api.waterY(18, 20), level);
});

test('precompiled depth and colour shaders share live cut uniforms and reset without recompilation', t => {
  const { ctx, api } = fixture(t);
  const depth = { ...ShaderLib.depth, uniforms: {} };
  const color = { ...ShaderLib.standard, uniforms: {}, fragmentShader: 'varying vec3 vWPos;\n' + ShaderLib.standard.fragmentShader };
  installCraterShader(ctx, color);
  installCraterShader(ctx, depth);
  assert.match(depth.vertexShader, /instanceMatrix \* cutWorld/);
  assert.match(depth.fragmentShader, /cutPos = vCutWorld/);
  assert.match(color.fragmentShader, /cutPos = vWPos/);
  assert.match(color.fragmentShader, /discard/);
  assert.equal(depth.uniforms.uCraterCount.value, 0);
  api.impact(small);
  assert.equal(color.uniforms.uCraterCount.value, 1);
  assert.equal(color.uniforms.uCraterCuts, depth.uniforms.uCraterCuts);
  near(depth.uniforms.uCraterCuts.value[2], 1 / small.crater);
  ctx.resources.disposeAll();
  assert.equal(ctx.scene.children.length, 0);
  assert.equal(color.uniforms.uCraterCount.value, 0);
  assert.ok(!depth.uniforms.uCraterCuts.value.some(Boolean));
  assert.equal(ctx.getGroundY(small.x, small.z), 0);
});

test('incoming direction changes the physical rim while the floor and reset stay exact', t => {
  const { api, terrain } = fixture(t, { mode: 'flat' });
  const { x, z } = small;
  const stamp = vx => {
    api.impact({ ...small, vx, vz: 0 });
    near(terrain.getGroundY(x, z), -small.depth);
    const rim = terrain.getGroundY(x + 18, z);
    api.reset();
    near(terrain.getGroundY(x + 18, z), 0);
    return rim;
  };
  const east = stamp(80);
  assert.ok(east > stamp(-80));
  near(stamp(80), east);
});

test('simple-crater morphology: exact floor, raised rim, ejecta thinning as r^-3 and gone by 2 R', t => {
  const { api, terrain } = fixture(t, { mode: 'flat' });
  const big = { ...PROFILES.besar, id: 9, x: 0, y: 0, z: 0, seed: 77, time: 0, vx: 60, vz: 0 };
  api.impact(big);
  const R = big.crater, at = (r, a = 0) => terrain.getGroundY(r * R * Math.cos(a), r * R * Math.sin(a));
  near(at(0), -big.depth);
  // Wall steepens toward the rim: the outer half of the wall climbs more than the inner half.
  assert.ok(at(.95) - at(.62) > at(.62) - at(.3));
  const rims = [], blanket = [];
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2;
    let crest = -Infinity;
    for (let r = .9; r <= 1.12; r += .01) crest = Math.max(crest, at(r, a));
    rims.push(crest);
    blanket.push([at(1.3, a), at(1.8, a)]);
  }
  assert.ok(Math.min(...rims) > big.depth * .08, 'rim stands above the old ground all round');
  assert.ok(rims[0] > rims[12], 'downrange rim is higher than uprange');
  assert.ok(blanket.every(([a, b]) => a > b && b >= 0), 'blanket thins outward');
  assert.equal(at(2.05), 0);
});

test('surface burst digs a deep bowl with a raised lip and no directional meteor tail', t => {
  const { api, ctx } = fixture(t,{mode:'flat'});
  const e = {...small, nuclear:true, crater:128, depth:16, vx:1, vz:0};
  const y = d => ctx.getGroundY(e.x+d,e.z);
  const base = y(0);
  api.impact(e);
  // Heights deform at once; the large mesh is built over frames, nearest first.
  const probe = [0,7.3,50.5,96,111.2,128,140.7,149,170.4,200];
  const early = probe.map(y);
  const partial = api.stats().tiles;
  api.flush();
  assert.ok(api.stats().tiles > partial);
  // Served heights while queued are the finished mesh's heights.
  assert.deepEqual(probe.map(y), early);
  near(y(0),base-e.depth);
  assert.ok(y(50)<base-e.depth*.8);
  assert.ok(y(96)<base-e.depth*.3);
  assert.ok(y(128)>base+e.depth*.05 && y(128)<base+e.depth*.25);
  near(y(200),base);
  const heights = [50,110,128,149].map(y);
  api.reset();
  api.impact({...e,vx:-1});
  assert.deepEqual([50,110,128,149].map(y),heights);
  api.reset();
  near(y(0),base);
});

test('rapid overlapping cuts rebuild shared tiles and retire satellite pits first',t=>{
  const {ctx,sim,api}=fixture(t,{mode:'flat'});
  api.impact({...small,id:0,secondary:true,x:-700});
  for(let i=1;i<=MAX_CRATERS;i++) api.impact({...small,id:i,x:100,seed:i});
  api.flush();
  assert.equal(sim.ledger.craters.length,MAX_CRATERS);
  assert.ok(sim.ledger.craters.every(c=>!c.secondary && !c.pending));
  near(ctx.getGroundY(-700,small.z),0);
  near(ctx.getGroundY(100,small.z),-small.depth);
  api.reset();
  for(let i=0;i<2;i++) api.impact({...small,id:i,crater:100,depth:18,nuclear:true});
  assert.ok(sim.ledger.craters.every(c=>c.pending>0));
  api.flush();
  assert.ok(sim.ledger.craters.every(c=>c.pending===0));
});

test('a nuclear crater over a river or pond is boiled dry: no flood sheet, no lake in the bowl', t => {
  const riverGrid = new Map([['0,0', [[0, 20, 46, 20, 4]]]]);
  const pond = { x0: 50, z0: 0, x1: 75, z1: 50, y: -.58, rings: [[[50,0],[75,0],[75,50],[50,50]]] };
  const { api, sim } = fixture(t, { riverGrid }, [pond]);
  api.impact({ ...small, x: 30, z: 20, water: true, nuclear: true, crater: 60, depth: 12 });
  sim.time = 30;
  api.render();
  assert.equal(api.stats().wetTiles, 0);
  for (const [x, z] of [[30, 20], [18, 20], [60, 25], [45, 20]]) assert.equal(api.waterAt(x, z), false, `${x},${z}`);
});

test('nuclear crater bowl opens before outer ejecta completes and carries dark scorched soil colours', t => {
  const { api, ctx, sim } = fixture(t, { mode: 'flat' });
  const e = { ...small, nuclear: true, crater: 150, depth: 38, x: 0, z: 0 };
  api.impact(e);
  const c = sim.ledger.craters[0];
  assert.ok(c.pending > c.cutPending && c.cutPending > 0, 'bowl tiles are tracked ahead of outer blanket');
  api.flush();
  let sumLum = 0, count = 0;
  ctx.scene.traverse(o => {
    if (!o.isMesh || !o.geometry.attributes.color) return;
    const pos = o.geometry.attributes.position, col = o.geometry.attributes.color;
    for (let i = 0; i < pos.count; i++) {
      if (Math.hypot(pos.getX(i), pos.getZ(i)) < 75) {
        sumLum += (col.getX(i) + col.getY(i) + col.getZ(i)) / 3;
        count++;
      }
    }
  });
  assert.ok(count > 100 && sumLum / count < 0.06, `nuclear floor stays dark scorched linear albedo: ${(sumLum / count).toFixed(4)}`);
});

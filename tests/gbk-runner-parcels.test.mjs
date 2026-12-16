import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { initGbkPrecinctDetail, GBK_PRECINCT_CURATION } from '../src/world/landmarks/gbk-precinct-detail.js';
import { concourseBays, addConcourseShops } from '../src/world/landmarks/sugbk-tenants.js';
import { SUGBK_PLAN as stadium } from '../src/world/landmarks/sugbk-plan.js';
import { auditGeometryTopology, createGeoAuditSession } from '../src/world/arch/geo-audit.js';

const hosts = ['w755282387','w755282386','w403720944','w754512459','w403720951','w403720934'];
const env = { REC: { b: [] }, patch: m => m, state: {} };
initMath(env);
await initLandmarkToolkit(env);
const surface = new MeshBasicMaterial({ side: DoubleSide });
const cast = (list,x,y,z,dx,dy,dz,len) =>
  new Raycaster(new Vector3(x,y,z), new Vector3(dx,dy,dz),0,len).intersectObjects(list,false)[0];
const down = (list,x,z) => cast(list,x,0.94,z,0,-1,0,1.05)?.point.y ?? -1;
function site(file) {
  const data = JSON.parse(gunzipSync(readFileSync('public/data/' + file + '.json.gz')));
  const { q, o: [lon,lat,kx,kz] } = data[0];
  const pts2 = arr => Array.from({length: arr.length / 2}, (_,i) => [arr[2*i]*q, arr[2*i+1]*q]);
  const toXZ = (x,y) => [(x-lon)*kx,(lat-y)*kz];
  const ring = id => env.orient([pts2(data.find(d => d.id === id && d.k === 'b').r[0])])[0];
  const calls = new Map();
  const meshes = new Map([...hosts, stadium.id].map(id => [id,[]]));
  const shrubs = [], audit = createGeoAuditSession();
  const ctx = { ...env, ...env.LK, pts2, toXZ, state: { EXTRA_TREES: [] },
    REC: {r: data.filter(d => d.k === 'r'), a: data.filter(d => d.k === 'a')},
    archSolidPBR: x => x, archGlassPBR: x => x, LMK_DETAIL: [], addFeat: () => -1, addDet: (id, cb) => calls.set(id, cb),
    LMK: { put(mat, geometry, fid) {
      if (fid === -1) return;
      assert.ok(mat && meshes.has(fid));
      audit.record(geometry, {id: fid + '_' + audit.parts.length, role: 'building'});
      meshes.get(fid).push(new Mesh(geometry, surface));
    } },
  };
  const old = globalThis.window;
  globalThis.window = { __EXTRA_SHRUBS: shrubs };
  try {
    initGbkPrecinctDetail(ctx);
    ctx.state.EXTRA_TREES.length = shrubs.length = 0;
    for (const id of hosts) calls.get(id)({fid: id, ring: ring(id)});
  } finally {
    if (old === undefined) delete globalThis.window; else globalThis.window = old;
  }
  const ob = env.LK.obbOf(ring(stadium.id));
  const f = env.LK.frame(...ob.P((ob.u0+ob.u1)/2,(ob.v0+ob.v1)/2), ob.a);
  const m = Object.fromEntries('white steel glass warm wood tan clay yellow red blue'.split(' ').map(k=>[k, surface]));
  addConcourseShops(ctx, f, stadium.id, { ...m, shrubs });
  return { ctx, f, meshes, shrubs, audit, ring };
}

for (const file of ['jakpus', 'jakpus-canonical']) {
  const {ctx, f, meshes, shrubs, audit, ring} = site(file);
  const [cafe, locker, canteen, pergola, west, east] = hosts.map(id => meshes.get(id));
  test(file + ': real OYR pin, open skylight, locker seam and two unobstructed café entries', () => {
    const pin = ctx.toXZ(106.80396,-6.21974);
    assert.ok(env.inRing(...pin, ring(hosts[0])));
    assert.match(GBK_PRECINCT_CURATION[hosts[0]].n, /^On Your Right/);
    assert.doesNotMatch(GBK_PRECINCT_CURATION[hosts[0]].n, /Eatitude/);
    const local = ctx.frame(-2595.9314,4000.6007,1.01027331);
    for (const [x,z] of ctx.state.EXTRA_TREES) {
      const dx=x-local.cx, dz=z-local.cz;
      const u=dx*local.u[0]+dz*local.u[1], v=dx*local.v[0]+dz*local.v[1];
      // Allow 3.58 m either side of the sign centre plus 5 m crown
      // (the original 4.8 m trunk-only check failed in Chrome).
      if (v>7.5 && v<18) assert.ok(Math.abs(u+11.98)>8.58, 'tree blocks OYR lettering');
    }
    const roof = (ms,u,v) => cast(ms,...local.P3(u,v,8),0,-1,0,5);
    assert.ok(roof(cafe, 0, 4));
    assert.ok(!roof(cafe, 0, 0));
    for (let i = 0; i <= 120; i++) for (let j = 0; j < 12; j++) {
      const u = 14 + i * 0.075, v = -9.4 + j * 0.25;
      assert.ok(!roof(cafe,u,v) || !roof(locker,u,v), 'roof collision at '+u+','+v);
    }
    for (const u of [-18.82, 15.4]) for (const shift of [-0.65,0,0.65]) {
      for (const y of [0.69,1.3,2.2]) assert.ok(!cast(cafe, ...local.P3(u+shift,10.3,y),-local.v[0],0,-local.v[1],5.16),
        'bench, post or chair in doorway '+u+' at '+y);
    }
  });
  test(file + ': six paved approaches meet cycle path and plaza, trees off paths', t => {
    // [owner, path landing, bend in apron, door sill]. Probe the full
    // 1.2 m pedestrian route, not just its endpoint on the path.
    const joins = [
      [cafe,-2617.5,3989, -2614.53,3990.06, -2612.8,3988.97],
      [cafe,-2590,3981, -2591.05,3987.44, -2593.87,3989.21],
      [locker,-2567,3994, -2568.69,3999.65, -2567.53,4001.56],
      [canteen,-2898,3972.5, -2927.86,3971.88, -2938.75,3970.35],
      [west,-2797.4,4076.9, -2796.81,4073.08, -2796.74,4070.86],
      [east,-2784,4077.7, -2784.1,4072.62, -2784.04,4070.41],
    ];
    const paths = ctx.REC.r.filter(d=>['w555817842','w755282357'].includes(d.id));
    const clear = (x,z) => {
      let min = Infinity;
      for (const r of paths) {
        const p = ctx.pts2(r.p);
        for(let i=1;i<p.length;i++){
          const [ax,az]=p[i-1], dx=p[i][0]-ax,dz=p[i][1]-az;
          const t=Math.min(1,Math.max(0,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
          min=Math.min(min, Math.hypot(ax+t*dx-x,az+t*dz-z)-r.w/2);
        }
      }
      return min;
    };
    for (const [list,x,z,bx,bz,sx,sz] of joins) {
      for (const [ax,az,dx,dz] of [[sx,sz,bx-sx,bz-sz],[bx,bz,x-bx,z-bz]]) {
        const len=Math.hypot(dx,dz), count=Math.ceil(len/0.20);
        for(let i=0; i<count; i++) for(const d of [-0.60,0,0.60]) {
          const xp=ax+dx*i/count-dz*d/len, zp=az+dz*i/count+dx*d/len;
          const y=down(list,xp,zp);
          assert.ok(y>=.21 && y<.45, 'gap or obstruction near '+xp+','+zp);
        }
      }
      assert.ok(clear(x,z) < 0, 'approach misses mapped path '+x);
      const top = Math.max(...[0,0.14,-0.14].flatMap(d=>[down(list,x+d,z),down(list,x,z+d)]));
      assert.ok(top >= .21 && top < .25, 'apron height '+top+' at '+x);
    }
    assert.ok(pergola.length && west.length && east.length);
    const trees = ctx.state.EXTRA_TREES;
    const gap = Math.min(...trees.map(([x,z]) => clear(x,z)));
    assert.ok(gap > 1.3 && trees.length>=10 && shrubs.length>100);
    assert.deepEqual(auditGeometryTopology(audit.parts),[]);
    t.diagnostic(trees.length+' canopy requests, '+shrubs.length+' shrubs. Min trunk / path edge distance '+gap.toFixed(2)+' m');
  });
  test(file + ': three fitted street-level shop bays inside plinth, no glazing ring, runners clear', t=>{
    const bays = concourseBays(f,ctx.toXZ);
    assert.deepEqual(bays.map(x=>x.key), ['corner','point','bakso']);
    assert.equal(new Set(bays.map(x=>x.k)).size, 3);
    assert.ok(bays[0].pos[1]<f.cz && bays.every(x=>x.pos[0]<f.cx));
    assert.ok(bays[2].pos[1]>bays[1].pos[1] && bays[1].pos[1]>f.cz);
    let maxK = 0;
    const shops = meshes.get(stadium.id);
    for (const mesh of shops) {
      const p = mesh.geometry.attributes.position;
      for (let i=0; i<p.count; i++) {
        const x=p.getX(i)-f.cx, z=p.getZ(i)-f.cz;
        const k=Math.hypot((x*f.u[0]+z*f.u[1])/stadium.outer[0],(x*f.v[0]+z*f.v[1])/stadium.outer[1]);
        maxK = Math.max(maxK,k);
        assert.ok(k<stadium.plaza.plinthK && k>.94);
        assert.ok(p.getY(i)>=stadium.y.plinthTop-.001 && p.getY(i)<=stadium.facade.levels[0]-stadium.facade.slabT+.001);
      }
    }
    for(const {pos,a} of bays) {
      const local=ctx.frame(...pos,a);
      const header=cast(shops,...local.P3(0,2,3.72),-local.v[0],0,-local.v[1],3);
      assert.ok(header && header.distance<2, 'shop header hidden below concourse slab');
      for (const u of [-.62, .62]) {
        const hit=cast(shops,...local.P3(u,4,1.25),-local.v[0],0,-local.v[1],7);
        assert.ok(hit && hit.distance>6, 'no central approach through seating');
      }
    }
    t.diagnostic('Outermost fixture k='+maxK.toFixed(3)+' < plinth '+stadium.plaza.plinthK);
  });
}

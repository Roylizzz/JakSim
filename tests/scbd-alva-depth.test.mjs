import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Mesh, MeshStandardMaterial, Raycaster, Vector3 } from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { initBantengWave1 } from '../src/world/landmarks/banteng-wave1.js';
import { initScbdDistrictEnv } from '../src/world/landmarks/scbd-district-env.js';
import { cleanCoplanarAndInternalFaces } from '../src/world/arch/face-dedup.js';

for (const suffix of ['', '-canonical']) test('SCBD ALVA: roof, ridge, sign, door and charger depth '+(suffix || 'default'), async () => {
  const data = JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const id = 'w228375703', r = data.find(b=>b.id===id).r[0], q = data[0].q;
  const ctx = { REC:{b:[], p:[], a:[]}, state:{}, WORLD_ANCHORS:{}, patch(m,k){m.userData.patchKey=k; return m;} };
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const ring = ctx.orient([Array.from({length:r.length/2},(_,i)=>[r[i*2]*q,r[i*2+1]*q])])[0];
  const { LMK } = ctx;
  const discard = (_,g)=>g.dispose();
  Object.assign(ctx,{box:ctx.LK.box,cyl:ctx.LK.cyl,LMK:{put:discard,putC:discard}});
  initBantengWave1(ctx);
  ctx.LMK = LMK;
  const H = { putFrame3DText(){} }; // gateway lettering beyond the building
  for (const name of ['matRoofMech','mat3DWhite','matScbdDark','matScbdSilver']) H[name] = new MeshStandardMaterial({name});
  ctx.matAndesite = new MeshStandardMaterial();
  let emit;
  const stop = Symbol(), win = globalThis.window;
  globalThis.window = {};
  try {
    ctx.addDet = (key,fn)=>{if (key===id) {emit=fn; throw stop;}};
    assert.throws(()=>initScbdDistrictEnv(ctx,H),e=>e===stop);
    emit({fid:1,ring});
  } finally {
    if (win===undefined) delete globalThis.window; else globalThis.window=win;
  }
  const parts = [];
  for (const [mat, geos] of LMK.bins) for (const geo of geos) {
    parts.push({mat,geo,fid:1,roleRank:geo.userData._semRole,isTransparent:false});
  }
  cleanCoplanarAndInternalFaces(parts);
  const meshes = parts.filter(p=>p.geo.attributes.position.count).map(p=>new Mesh(p.geo,p.mat));
  const ray = new Raycaster();
  function check(origin,dir,owner,minGap) {
    ray.set(new Vector3(...origin), new Vector3(...dir).normalize());
    const [first,...rest] = ray.intersectObjects(meshes,false);
    const mat = first?.object.material;
    assert.equal(mat?.userData.origKey || mat?.name,owner,'wrong surface at '+origin);
    const next = rest.find(hit=>hit.object.material!==mat);
    assert.ok(next && next.distance-first.distance>minGap,'competing depths at '+origin+': '+(next?.distance-first.distance));
  }
  for (const x of [-2021,-2018,-2014]) for (const z of [4759,4806]) {
    check([x,12,z],[0,-1,0],'glCrm',.05);
    check([x-3.07,12,z+1.535],[1,-1,-.5],'glCrm',.05);
  }
  check([-1993.235,12,4783],[0,-1,0],'matScbdSilver',.03);
  check([-2023.48,1,4762],[0,0,1],'matScbdSilver',.02);
  check([-2023.48,1,4764],[0,0,-1],'matScbdSilver',.02);
  // Bolt, A, L, V, A, and the street-facing showroom door all clear their backing.
  for (const [y,z] of [[7.16,4775.85],[7.8,4778.18],[7,4779.3],[6.5,4781.03],[7.8,4782.68]]) {
    check([-2026,y,z],[1,0,0],'mat3DWhite',.07);
  }
  check([-2026,2.5,4779.5],[1,0,0],'scbdCafeGlass',.04);
});

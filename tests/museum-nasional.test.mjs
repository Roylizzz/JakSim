import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { museumNasional } from '../src/world/landmarks/museum-nasional.js';

const kit = { REC:{b:[]}, patch:m=>m, state:{} };
initMath(kit);
await initLandmarkToolkit(kit);
const mats = Object.fromEntries('ivory shell stone slate tile silver dark windows glass black bronze red maroon lawn board lite water patina gold'
  .split(' ').map(name=>[name,new MeshBasicMaterial({name,side:DoubleSide})]));
const pts2 = p => p.flatMap((v,i)=>i%2 ? [] : [[v*.5,p[i+1]*.5]]);
const museumId = 'r9123397';
const driveIds = ['w760195729','w1497520103','w1497520102','w674374057','w760195728','w1544856685'];

for (const file of ['jakpus','jakpus-canonical']) {
  const atlas=JSON.parse(gunzipSync(readFileSync('public/data/'+file+'.json.gz')));
  const host=atlas.find(r=>r.id===museumId);
  const basin=atlas.find(r=>r.id==='w1472988296');
  const roads=atlas.filter(r=>driveIds.includes(r.id));
  const meshes=[], plants=[], FT=[{}], trusses=new Set();
  const ctx={...kit, FT, pts2, REC:{b:[host],a:[basin]}, state:{EXTRA_TREES:[]}, BID:new Map([[museumId,0]]),
    LMK:{put(mat,g,id){
      assert.equal(id,0);
      assert.ok(mat && g.attributes.position.array.every(Number.isFinite));
      // Each transverse member spans both rows. Do not stamp it twice.
      if (mat===mats.silver) {
        g.computeBoundingBox();
        const {min,max}=g.boundingBox;
        if (min.y>16 && min.x>-582 && max.x< -559 && max.z-min.z>14) {
          const key=min.toArray().concat(max.toArray()).join(',');
          assert.ok(!trusses.has(key), 'duplicate canopy truss');
          trusses.add(key);
        }
      }
      const mesh=new Mesh(g,mat);
      meshes.push(mesh);
    }}};
  const prior=globalThis.window;
  try {
    globalThis.window={__EXTRA_SHRUBS:plants};
    museumNasional(ctx,mats);
  } finally {globalThis.window=prior;}
  const cast=(o,d,n)=>new Raycaster(new Vector3(...o),new Vector3(...d),0,n).intersectObjects(meshes,false)[0];
  const top=(x,z)=>cast([x,35,z],[0,-1,0],37);
  test(file+' MNI: continuous tiled wings, open Taman Arca, two independent roofs over B and west',()=>{
    assert.ok(host && basin && FT[0].hSrc.includes('Sunken'));
    assert.ok(meshes.reduce((n,m)=>n+(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0)<47000);
    const [gx,gz]=ctx.centroid(pts2(host.r[1]));
    assert.equal(top(gx,gz).object.material.name,'lawn');
    for(const z of [gz-15,gz+15]) {
      const hit=top(gx,z);
      assert.ok(hit.point.y>9 && hit.point.y<13.5 && hit.object.material.name==='tile');
    }
    assert.ok(top(-617,-861).point.y>25);
    assert.ok(top(-698,-866).point.y<23);
  });
  test(file+' MNI: elephant on the atlas basin, sculpted vortex open through its axis',()=>{
    const [x,z]=ctx.centroid(pts2(basin.r[0]));
    assert.equal(top(x,z).object.material.name,'patina');
    assert.equal(top(x+3,z).object.material.name,'water');
    assert.ok(!cast([-560,5.05,-834.69],[-1,0,0],8));
    assert.equal(cast([-560,7.45,-834.69],[-1,0,0],8)?.object.material.name,'black');
  });
  test(file+' MNI: street gates and the six mapped drives stay clear under the columns',()=>{
    assert.equal(roads.length,6);
    for(const road of roads) {
      const p=pts2(road.p);
      for(let i=1;i<p.length;i++) {
        const [x,z]=p[i-1], dx=p[i][0]-x,dz=p[i][1]-z, len=Math.hypot(dx,dz);
        for(const offset of [-1.5,0,1.5]) for (const y of [.40,1.55,2.7]) {
          const hit=cast([x+dz*offset/len,y,z-dx*offset/len],[dx/len,0,dz/len],len);
          assert.ok(!hit,road.id+' '+hit?.object.material.name+' '+hit?.point.toArray());
        }
      }
    }
    assert.ok(!cast([-537,1.1,-825],[-1,0,0],31));
    assert.ok(!cast([-537,1.1,-847.2],[-1,0,0],26));
    assert.ok(plants.length>50 && ctx.state.EXTRA_TREES.length>8);
  });
  test(file+' MNI: Sunken stair landing descends toward the glazed entry',()=>{
    assert.equal(trusses.size,6);
    const at=x=>cast([x,2.9,-835],[0,-1,0],3).point.y;
    assert.ok(at(-570.5)>at(-575.5) && at(-575.5)>at(-579));
    assert.ok(!cast([-570.5,3,-821],[0,0,-1],14));
    assert.ok(!cast([-570.5,3,-835],[-1,0,0],10));
    assert.equal(cast([-570.5,2,-835],[-1,0,0],11)?.object.material.name,'glass');
  });
}

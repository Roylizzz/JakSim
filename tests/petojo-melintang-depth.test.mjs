import test from 'node:test';
import { Ray, Vector3 } from 'three';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { initSharedLandmarkPalette } from '../src/world/landmarks/shared-palette.js';
import { initMelintangBlock } from '../src/world/landmarks/petojo-melintang-block.js';
import { repairPetojoRoadSeams, filletGroundRoad } from '../src/world/roads.js';
import { cleanCoplanarAndInternalFaces } from '../src/world/arch/face-dedup.js';

// Replay the local builder through real LMK bins and the same face cleaner as flush.
// These are the authored heights from osm-buildings.js, not the raw OSM estimates.
const heights = new Map([
  ['w501940769',10.6], ['w501940768',3.48], ['w501940771',10.1],
  ['ov_404d2dfc55',3.22], ['w484269173',15], ['w501940795',3.5],
  ['w501940791',9.8], ['w501940796',3.6], ['w501940793',10.1],
  ['w501940773',7], ['w501940802',7], ['w501940766',3.55],
]);
const ids = [...heights.keys()];
const data = JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world.json.gz', import.meta.url))));
const q = data[0].q;
const decode = flat => Array.from({length:flat.length/2}, (_,i)=>[flat[2*i]*q,flat[2*i+1]*q]);
const byId = new Map(data.filter(r=>heights.has(r.id)).map(r=>[r.id,r]));
const nameMaterial = (m,name) => Object.assign(m,{name});
const ctx = {
  patch:m=>m, archSolidPBR:nameMaterial, archGlassPBR:nameMaterial,
  REC:{b:[]}, WORLD_ANCHORS:{}, state:{EXTRA_TREES:[]},
};
initMath(ctx);
await initLandmarkToolkit(ctx);
const {box,edges,ext} = ctx.LK;
const roads = data.filter(r=>r.k==='r' && !r.y && r.p &&
  decode(r.p).some(([x,z])=>x>-1400 && x<-980 && z>-1540 && z<-1000));
repairPetojoRoadSeams(roads,q);
const ROADS = roads.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
function getB(id) {
  const r = byId.get(id);
  return {fid:ids.indexOf(id),ring:ctx.orient(r.r.map(decode))[0],r:{...r,h:heights.get(id)}};
}
Object.assign(ctx,{ROADS,getB,box,edges,ext});
initSharedLandmarkPalette(ctx);
initMelintangBlock(ctx);
const parts = [];
for (const [mat,geos] of ctx.LMK.bins) for (const geo of geos) {
  geo.computeBoundingBox();
  const fid = geo.userData.fid;
  parts.push({geo,mat,fid,id:ids[fid]??-1,roleRank:geo.userData._semRole,isTransparent:!!mat.transparent});
}
cleanCoplanarAndInternalFaces(parts);

function hits(org,dir) {
  const ray=new Ray(new Vector3(...org), new Vector3(...dir).normalize());
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),point=new Vector3();
  const result = [];
  for(const p of parts) {
    if(!ray.intersectsBox(p.geo.boundingBox)) continue;
    const pos=p.geo.getAttribute('position');
    for(let i=0;i<pos.count;i+=3) {
      a.fromBufferAttribute(pos,i); b.fromBufferAttribute(pos,i+1); c.fromBufferAttribute(pos,i+2);
      if(!ray.intersectTriangle(a,b,c,true,point))continue;
      result.push({d:point.distanceTo(ray.origin),mat:p.mat,id:p.id});
    }
  }
  return result.sort((a,b)=>a.d-b.d);
}

// Sample a small pan over each previously coincident pair of surfaces. Check
// expected depth too: deleting a wall or leaving a blade above its hood must fail.
const scans = [
  ['No.24 jamb',-1,[-1209.8,19,-1244.56],[0,-1,0],11.76],
  ['No.24A jamb',-1,[-1209.8,19,-1256.3],[0,-1,0],11.76],
  ['office deck','w484269173',[-1197,14.99,-1300],[1,0,0],8.5],
  ['south deck','w501940793',[-1234,10.09,-1224],[1,0,0],5.619],
  ['west deck','w501940791',[-1200,9.79,-1220],[-1,0,0],6.741],
  ['upper louvre hood','w501940771',[-1194.23,18,-1251],[0,-1,0],8.26],
  ['Realta flashing','w501940769',[-1179,18,-1247.17],[0,-1,0],7.48],
];
for (const [label,id,origin,dir,depth] of scans) {
  test('Melintang depth: '+label,()=>{
    for (const pan of [-0.01,0,0.01]) {
      const eye = [...origin];
      eye[dir[1]===0 ? 2 : 0] += pan;
      const [first,...rest] = hits(eye,dir);
      // Include neighboring buildings and streetscape: another owner can bury this face.
      assert.equal(first?.id,id,"unexpected surface owner at "+eye);
      assert.ok(first && Math.abs(first.d-depth)<0.007,'missing or buried surface at '+eye);
      const rival = rest.find(h=>h.id!==first.id || h.mat!==first.mat);
      assert.ok(!rival || rival.d-first.d>0.002,'competing materials at '+eye);
    }
  });
}

import assert from 'node:assert/strict';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { intersection } from 'polyclip-ts';
import { initMath } from '../src/core/math.js';
import { GAMBIR_RAIL_RENDER as K, GAMBIR_TRACK_IDS, gambirRailSurfaces, gambirRailGeometry } from '../src/world/gambir-rail-deck.js';

const closed=r=>[...r,r[0]];
const ringArea=r=>Math.abs(r.reduce((s,p,i)=>s+(i?r[i-1][0]*p[1]-p[0]*r[i-1][1]:0),0))*.5;
const areaOf=g=>g.reduce((s,p)=>s+ringArea(p[0])-p.slice(1).reduce((sum,r)=>sum+ringArea(r),0),0);
const overlaps=polys=>{
  const boxes=polys.map(([r])=>{
    return [Math.min(...r.map(p=>p[0])),Math.min(...r.map(p=>p[1])),
      Math.max(...r.map(p=>p[0])),Math.max(...r.map(p=>p[1]))];
  });
  let area=0;
  for(let i=0;i<polys.length;i++)for(let j=i+1;j<polys.length;j++){
    const a=boxes[i],b=boxes[j];
    if(a[0]>=b[2]||a[1]>=b[3]||a[2]<=b[0]||a[3]<=b[1])continue;
    area+=areaOf(intersection(polys[i],polys[j]));
  }
  return area;
};
const oldStrip=(pl,i,hw)=>{
  const [a,b]=[pl.p[i],pl.p[i+1]], n=pl.normals();
  const out=(p,ix,w)=>p.map((v,j)=>v+n[ix][j]*w);
  return [closed([out(a,i,-hw),out(a,i,hw),out(b,i+1,hw),out(b,i+1,-hw)])];
};
for(const atlas of ['world','world-canonical'])
test(atlas+' north and south Gambir overlap reproduced and removed',t=>{
  const raw=JSON.parse(gunzipSync(readFileSync('public/compiled/'+atlas+'.json.gz')));
  const ctx={}; initMath(ctx);
  const records=raw.filter(r=>r.k==='l'&&GAMBIR_TRACK_IDS.has(r.id));
  assert.equal(records.length,14);
  const q=raw[0].q,tracks=records.map((r,i)=>({ r,y:r.y,damageSlot:128*i+1,
    pl:new ctx.PL(Array.from({length:r.p.length/2},(_,i)=>[r.p[2*i]*q,r.p[2*i+1]*q])) }));
  const copies=tracks.map(({pl,r})=>[r.id,pl.L,structuredClone(pl.p)]);
  const old=tracks.flatMap(({pl,r})=>pl.p.slice(1).map((_,i)=>oldStrip(pl,i,r.id.startsWith('w12189697')?1.6:1.85)));
  const previous=overlaps(old);
  assert.ok(previous>200,'legacy equal-height overlap '+previous);
  const patch=gambirRailSurfaces(tracks);
  assert.equal(new Set(patch.map(p=>p.track)).size,14);
  for(const kind of [K.ballast,K.railhead]) {
    const polys=patch.filter(p=>p.kind===kind).map(p=>p.rings.map(closed));
    const after=overlaps(polys);
    assert.ok(after<0.00015,'same-layer overlap: '+after);
    t.diagnostic(kind+' area '+polys.reduce((s,p)=>s+areaOf([p]),0).toFixed(1)+' m², overlap '+after.toFixed(8)+' m²');
  }
  const geo=gambirRailGeometry(patch),{position,aRoad,aUvW,aRoad2}=geo.attributes;
  assert.ok(geo.index.count>150);
  for(let i=0;i<position.count;i++){
    assert.ok([9.30,9.36].some(y=>Math.abs(y-position.getY(i))<1e-5));
    assert.ok(tracks.some(p=>p.damageSlot===aRoad2.getY(i)&&Math.abs(p.pl.L-aRoad2.getX(i))<.0002));
    assert.ok(aUvW.getX(i)>=0 && aUvW.getX(i)<=aRoad2.getX(i)+.0002);
    assert.ok([K.ballast,K.railhead].includes(aRoad.getZ(i)));
  }
  for(let i=0;i<geo.index.count;i+=3){
    const [a,b,c]=[0,1,2].map(j=>geo.index.getX(i+j));
    assert.ok((position.getZ(b)-position.getZ(a))*(position.getX(c)-position.getX(a))
      -(position.getX(b)-position.getX(a))*(position.getZ(c)-position.getZ(a))>=-1e-7);
  }
  assert.deepEqual(tracks.map(({pl,r})=>[r.id,pl.L,pl.p]),copies);
  t.diagnostic('old overlapping ballast '+previous.toFixed(1)+' m²; '+geo.index.count/3+' triangles, native slots unmodified');
});

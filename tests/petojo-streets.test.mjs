import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GATE, roadX } from '../src/world/landmarks/dinkes-site-plan.js';
import fs from 'node:fs';
import {gunzipSync as gunzip} from 'node:zlib';
import {planPetojoStreets, initPetojoStreets} from '../src/world/landmarks/petojo-streets.js';
const data=JSON.parse(gunzip(fs.readFileSync(new URL('../public/compiled/world.json.gz',import.meta.url))));
const Qd=data[0].q, pts2=a=>Array.from({length:a.length/2},(_,i)=>[a[i*2]*Qd,a[i*2+1]*Qd]);
const ROADS=data.filter(r=>r.k==='r').map(r=>({r,pl:{p:pts2(r.p)}}));
const roads=ROADS.flatMap(({r,pl})=>pl.p.slice(1).map(([x,z],i)=>{const [a,b]=pl.p[i]; return [r.id,a,b,x-a,z-b,(r.w||5)/2];})).filter(([,a,b,u,v])=>Math.min(a,a+u)<-1050&&Math.max(a,a+u)>-1520&&Math.min(b,b+v)<-875&&Math.max(b,b+v)>-1370);
function blocked(x,z,id,pad){
  return roads.some(([rid,a,b,u,v,w])=>{
    if(rid===id)return false;
    const t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v||1)));
    return (a+t*u-x)**2+(b+t*v-z)**2 < (w+pad)**2;
  });
}
const ctx={ROADS, Qd, pts2, REC:{b:data.filter(r=>r.k==='b')},state:{}};
const pieces=planPetojoStreets(ctx,blocked);

test('West public network resolves both sides of five distinct street profiles without boot-only grids', () => {
  assert.deepEqual(planPetojoStreets(ctx, blocked), pieces);
  assert.deepEqual(planPetojoStreets({...ctx, REC: {b:[]}}, blocked), []);
  for (const street of ['kesehatan','melintang','guru','gang','enclek14']) {
    const run = pieces.filter(p => p.street === street);
    for (const side of [-1,1]) assert.ok(run.some(p => p.side === side), street+' missing side '+side);
  }
  assert.ok(pieces.some(p => p.id === 'w31295290' && p.kind === 'guide'));
  assert.ok(pieces.some(p => p.id === 'w1108814698' && p.kind === 'pattern'));
  assert.ok(pieces.some(p => p.id === 'w758720476' && p.kind === 'apron'));
  assert.ok(!pieces.some(p => ['gang','guru'].includes(p.street) && ['guide','pattern'].includes(p.kind)));
  const repairs = pieces.filter(p => p.kind === 'pavers');
  assert.ok(repairs.length && repairs.every(p => p.id === 'w28934604_w0' && p.width === 0.6));
  assert.ok(Math.abs(repairs.reduce((sum,p) => sum+p.len,0)-33) < 2);
  assert.deepEqual(pieces.filter(p => p.kind === 'trellis').map(p => p.id), ['w1108814697']);
});

test('no planned solid fills a side-street mouth or Dinkes approach; VI tactile stops both sides', () => {
  for (const p of pieces) {
    if (p.kind === 'trellis') continue;
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    for (const side of [-1, 1]) for (let i=0; i<=8; i++) {
      const u=p.len*(i/8-0.5), v=side*p.width/2;
      const x=p.x+c*u-s*v, z=p.z+s*u+c*v;
      assert.equal(blocked(x,z,null,0),false,JSON.stringify(p));
      if (p.street==='kesehatan' && x<roadX(z)) assert.ok(z<GATE.z0 || z>GATE.z1, JSON.stringify(p));
    }
  }
  const walk = pieces.filter(p => p.id==='w1108814698' && p.side===-1 && p.kind==='pattern');
  assert.ok(walk.some(p => p.x < -1273.5) && walk.some(p => p.x > -1273.5));
});

test('actual emitter keeps finite grounded geometry, planter spacing, and full vertical clearance under the open VI arch', () => {
  // Use cheap primitives as toolkit stand-ins; test real production composition and transforms.
  const frame = (x,z,a) => {
    const c=Math.cos(a), s=Math.sin(a);
    return { a, P:(u,v)=>[x+c*u-s*v,z+s*u+c*v], P3:(u,v,h)=>[x+c*u-s*v,h,z+s*u+c*v] };
  };
  const box = (f,u,v,h,w,t,d) => new THREE.BoxGeometry(w,t,d).rotateY(-f.a).translate(...f.P3(u,v,h+t/2));
  const cyl = (x,z,y,h,r,t) => new THREE.CylinderGeometry(t,r,h,8).translate(x,y+h/2,z);
  const slopedPrism = (a,b,y0,y1,y2,y3,d) => {
    const f=frame((a[0]+b[0])/2,(a[1]+b[1])/2,Math.atan2(b[1]-a[1],b[0]-a[0]));
    assert.ok(y0<y1 && y2<y3 && y1>y3);
    return box(f,0,0,y2,Math.hypot(a[0]-b[0],a[1]-b[1]),y1-y2,d);
  };
  let puts=0, arch=0;
  const LMK = {put(mat,geo,fid) {
    assert.ok(mat && fid===-1 && mat!=='matLeafD' && mat!=='matLeafL');
    const pos=geo.getAttribute('position');
    assert.ok(pos.array.every(Number.isFinite));
    if(mat==='matBpGrn') arch++;
    for(let i=0;i<pos.count;i++) {
      if(pos.getY(i)<4) assert.equal(blocked(pos.getX(i),pos.getZ(i),null,0),false,mat+' encroaches on asphalt');
    }
    geo.dispose();
    puts++;
  }};
  const materials = Object.fromEntries('matBpGrn matAndesite matTerra matLeafD matLeafL stoneLM spbuYel matWhiteClean'.split(' ').map(k=>[k,k]));
  const state = {}, shrubs=[];
  const streetStreamer={enqueueShrubs(key,rows) {
    assert.equal(key,'petojo-streets');
    shrubs.push(...rows);
    return rows.length;
  }};
  initPetojoStreets({...ctx,...materials,state,streetStreamer,LMK,LK:{frame},box,cyl,slopedPrism},blocked);
  const pots=pieces.filter(p=>p.kind==='alleyPot'||p.kind==='pot');
  const beds=pieces.filter(p=>p.kind==='bed');
  // One Enclek XIV bed abuts a tight wall: never force the third crown
  // through it. Every pot is occupied and all safe beds get 2 or 3 plants.
  for (const p of beds) {
    const n=shrubs.filter(([x,y,z])=>y===0.46 && Math.hypot(x-p.x,z-p.z)<p.len/2).length;
    assert.ok(n===2 || n===3);
  }
  assert.equal(shrubs.length,pots.length+beds.length*3-1);
  assert.ok(shrubs.length && shrubs.length<=256);
  for(const p of pots) {
    assert.ok(shrubs.some(([x,y,z])=>x===p.x && z===p.z && y===(p.kind==='pot'?0.55:0.629)));
  }
  for(const row of shrubs) {
    assert.ok(row.slice(0,10).every(Number.isFinite));
    assert.ok(['shrubPucuk','shrubBloom','shrubPalm','shrubGrass'].includes(row[10]));
    assert.equal(blocked(row[0],row[2],null,row[4]),false);
  }
  assert.ok(arch > 0 && puts < 1500, 'bounded output; no per-leaf geometry');
  assert.equal(state.EXTRA_TREES.length,pieces.filter(p=>p.kind==='tree').length);
  for(const [i,[x,z]] of state.EXTRA_TREES.entries()) {
    for(const [a,b] of state.EXTRA_TREES.slice(i+1)) assert.ok(Math.hypot(a-x,b-z)>=6);
  }
});

test('live-style parcel exclusions accept tuples and rotated objects without breaking West streaming', () => {
  const p = pieces.find(p => p.kind === 'tree');
  assert.ok(p);
  for (const rect of [
    [p.x-1,p.x+1,p.z-1,p.z+1],
    {cx:p.x,cz:p.z,hx:1,hz:1,ang:0.7},
    {minX:p.x-1,maxX:p.x+1,minZ:p.z-1,maxZ:p.z+1},
  ]) {
    const filtered = planPetojoStreets({...ctx,CUSTOM_STERILE_RECTS:[rect]},blocked);
    assert.ok(filtered.length);
    assert.ok(!filtered.some(q => q.kind === p.kind && q.x === p.x && q.z === p.z));
  }
});


test('Realta corridor uses detailed drain slabs on both verges and a smaller flush strip on Enclek IV', () => {
  const main = pieces.filter(p => p.kind === 'coverwalk');
  const iv = pieces.filter(p => p.kind === 'gangcover');
  for (const side of [-1,1]) {
    assert.ok(main.filter(p=>p.side===side).length > 20);
    assert.ok(iv.some(p=>p.side===side));
  }
  assert.ok(main.every(p=>p.id==='w749501463' && p.len<=2.1 && p.width===1.34));
  assert.ok(iv.every(p=>['w28934603','w28934603_w0'].includes(p.id) && p.width < 0.6));
  assert.ok(!main.some(p=>p.side===1 && p.z > -1219.4), 'do not cap the IV junction mouth');
});


test('Enclek IV uses photo-backed planters and a low mural only on the southern wall', () => {
  const walls=pieces.filter(p=>p.kind==='muralWall');
  const pots=pieces.filter(p=>p.kind==='alleyPot');
  assert.ok(walls.length>=2 && walls.every(p=>p.side===1 && p.width===0.18));
  assert.ok(pots.some(p=>p.side===1) && pots.some(p=>p.side===-1));
  assert.ok([...walls,...pots].every(p=>p.id==='w28934603_w0'||p.id==='w28934603'));
});

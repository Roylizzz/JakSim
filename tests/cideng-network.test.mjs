import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {initMath} from '../src/core/math.js';
import {initRoads} from '../src/world/roads.js';
import {openCidengKerb,prepareCidengEdges,prepareCidengSections,cidengSection} from '../src/world/streetscape/cideng-network.js';

// Capture the real ribbon arguments through the native zebra flush. Neither
// the test nor the implementation emits an extra driveway or asphalt ribbon.
const screen=([x,z])=>[279.75-.3353*(x+1830+z+1394),315.98+.1936*(x+1830-z-1394)];
function inside(p) {
  const [u,v]=screen(p);
  return u>=0 && u<527 && v>=0 && v<531;
}
const inBox=([x,z])=>x>-3160&&x<-760&&z>=-1985&&z<-95;
const centres=[[-1703.5,-891],[-1699,-874.5],[-2659.5,-1028]];
const key=([x,z])=>Math.round(x*2)+','+Math.round(z*2);

async function produce(file,mobileLite) {
  const data=JSON.parse(gunzipSync(readFileSync('public/compiled/'+file+'.json.gz')));
  const q=data[0].q;
  const decode=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const crop=k=>data.filter(r=>r.k===k&&decode(r.p).some(inBox));
  const ctx={
    Qd:q,pts2:decode,REC:{b:[],l:[],w:crop('w'),a:[],r:crop('r')},
    DX:Object.fromEntries(data.filter(r=>['sigMeta','xw','xwMeta','stop'].includes(r.k)).map(r=>[r.k,r])),
    SX0:-4450,SX1:1185,SZ0:-1985,SZ1:7150,loaderSet(){},tick0(){},
    scene:new THREE.Scene(),CFG:{mobileLite},state:{},PICK:[],patch:m=>m,
    groundMat:k=>k,WORLD_ANCHORS:{crosswalks:[]}
  };
  initMath(ctx);
  ctx.addFeat=(kind,r)=>r.id??'';
  const roads=new Map(ctx.REC.r.map(r=>[r.id,r]));
  const end=Symbol('crossing-flush'),captured=[],zebra=[],walks=[];
  ctx.Buckets=class{add(){}flush(k){if(k===10) throw end;return []}};
  ctx.GB=class{constructor(){this.p=[]}add(){}put(){}tri(){}quad(){}box(){}slopedWall(){}cyl(){}};
  ctx.groundAttrs=g=>g.setAttribute('aRoad',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3),3));
  ctx.ribbon=(pl,w,y,road,road2,id)=>{
    const r=roads.get(id);
    if (r) captured.push({r,pl,y0:y,road,road2});
    if (id===-1&&road2[1]===1) walks.push(pl);
    if (w===3.2&&id===-1&&inBox(pl.p[0])) zebra.push(pl.at(pl.L/2));
    return new THREE.BufferGeometry();
  };
  const prev=globalThis.window;
  if (!prev) globalThis.window={};
  const initial=ctx.DX.xw.d.length;
  try { await assert.rejects(initRoads(ctx),e=>e===end); }
  finally { if(prev===undefined) delete globalThis.window; else globalThis.window=prev; }
  return {ctx,q,decode,captured,zebra,walks,initial};
}

for(const file of ['world-canonical','world']) {
  for(const lite of [false,true]) test(file+' Cideng: shared traffic nodes, source surfaces, crossings and grade ('+lite+')',async()=>{
    const {ctx,q,decode,captured,zebra,walks,initial}=await produce(file,lite);
    const before=new Map(),after=new Map();
    function put(map,p,r) {
      const k=key(p);
      if(!map.has(k)) map.set(k,new Set());
      map.get(k).add(r.id);
    }
    for(const {r,pl} of captured) {
      if(r.y||r.underpass||!r.p||/busway|footway|cycleway|path|steps|pedestrian/.test(r.c)) continue;
      for(const p of decode(r.p)) if(inside(p)) put(before,p,r);
      for(const p of pl.p) if(inside(p)) put(after,p,r);
    }
    const shared=[...before].filter(([k,set])=>set.size>1);
    assert.ok(shared.length>900);
    for(const [k,set] of shared) for(const id of set) assert.ok(after.get(k)?.has(id),id+' at '+k);
    const byId=id=>captured.find(d=>d.r.id===id);
    for(const [id,width] of [['w28706686',5],['w690361041',6],['w493578202',6],['w1319726962',5]]) {
      const {r,road}=byId(id);
      assert.deepEqual([road[0],road[1],r.o],[width,2,1]);
    }
    assert.equal(byId('w493578202').r.ly,1);
    assert.equal(byId('w1319726962').r.ly,1);
    const groups=captured.map(d=>Math.floor(d.road2[1]/8));
    assert.ok(groups.filter(k=>k===1).length>=200);
    assert.equal(groups.filter(k=>k===2).length,29);
    assert.equal(groups.filter(k=>k===3).length,3);
    assert.equal(byId('w28225256').road2[1],38);
    assert.equal(byId('w639939845').road2[1],46);
    assert.equal(walks.length,5);
    assert.equal(ctx.DX.xw.d.length,initial+3);
    for(const [x,z] of centres) {
      const close=p=>Math.hypot(p[0]-x,p[1]-z)<3;
      assert.equal(zebra.filter(close).length,1);
      const anchors=ctx.WORLD_ANCHORS.crosswalks.filter(d=>close(d.mid));
      assert.deepEqual(anchors.map(a=>a.kind),['osm']);
    }
    assert.equal(prepareCidengEdges(ctx.DX,q,captured).added.size,0);
    assert.equal(ctx.cidengCuts.get('w690361041').length,3);
    assert.equal(ctx.cidengCuts.get('w634486165').length,1);
    const tarakan=ctx.cidengCuts.get('w28225256');
    assert.equal(tarakan.length,2);
    assert.ok(tarakan[0][0]>32 && tarakan[0][1]<43 && tarakan[1][0]>65 && tarakan[1][1]<75);
    const points=Array.from({length:24},(_,i)=>i===11?null:[0,0,0,1,4.2*i]);
    assert.deepEqual(openCidengKerb(points,tarakan,-1),points);
    const projected=openCidengKerb(points,tarakan,1);
    for(let j=1;j<projected.length;j++) {
      const a=projected[j-1],b=projected[j];
      if(a&&b) for(const [lo,hi] of [...tarakan,[46,47]]) assert.ok(a[4]>=hi || b[4]<=lo);
    }
  });
}

test('A missing or elevated mate never creates a turnout; unknown local finish is untouched',()=>{
  const corner={id:'w803242003',p:[-3900,-2700,-3896,-2701,-3900,-2710]};
  const mate={id:'w803242002',p:[-3896,-2701,-3888,-2701],ly:1};
  prepareCidengSections([corner,mate],.5);
  assert.equal(corner._cidengJoin,undefined);
  assert.equal(cidengSection({c:'service',id:'unknown'},2),2);
});

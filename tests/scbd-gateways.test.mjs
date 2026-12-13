import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {initMath} from '../src/core/math.js';
import {initRoads} from '../src/world/roads.js';
import {idxPortal,prepareScbdGateways} from '../src/world/streetscape/scbd-gateways.js';
import {prepareScbdLoop} from '../src/world/streetscape/scbd-loop.js';

// Capture the real ribbon arguments through the native zebra flush. Neither
// the test nor the implementation emits an extra driveway or asphalt ribbon.
const inBox=([x,z])=>x>=-3100&&x<=-950&&z>=3750&&z<=6100;
const centres=[[-1411.5,4406],[-1401,4421.5]];
const grade=([x,z],y)=>[Math.round(x*2),Math.round(z*2),Math.round(y/3.2)];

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
  ctx.addFeat=(kind,r)=>{if(r.id) roads.set(r.id,r);return r.id??'';};
  const roads=new Map(ctx.REC.r.map(r=>[r.id,r]));
  const end=Symbol('crossing-flush'),captured=[],zebra=[],cheeks=[];
  ctx.Buckets=class{add(){}flush(k){if(k===10) throw end;return []}};
  ctx.GB=class{constructor(){this.p=[]}add(){}put(){}tri(){}quad(){}box(){}slopedWall(...args){if(this.meta?.[0]==='w1244589750') cheeks.push(args)}cyl(){}};
  ctx.groundAttrs=g=>g.setAttribute('aRoad',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3),3));
  ctx.ribbon=(pl,w,y,road,road2,id,yfn)=>{
    const r=roads.get(id);
    if (r) captured.push({r,pl,y0:y,road,road2,yfn});
    if (w===3.2&&id===-1&&inBox(pl.p[0])) zebra.push(pl);
    return new THREE.BufferGeometry();
  };
  const prev=globalThis.window;
  if (!prev) globalThis.window={};
  const portal=idxPortal(ctx.REC.r,q);
  try { await assert.rejects(initRoads(ctx),e=>e===end); }
  finally { if(prev===undefined) delete globalThis.window; else globalThis.window=prev; }
  return {ctx,q,decode,captured,zebra,cheeks,portal};
}


const slips=[
  ['w28197102',['w551564891'],'w551564890','w11669102','syn_sem_gap1_e'],
  ['w760021880',['w551564892'],'w551564893','w11669062','syn_sem_gap2_s'],
  ['w28197106',['w369519940'],'w592542456','w514053343','syn_sem_gap3_w'],
  ['w760021881',['w369519946','w369519948'],'w1103319817','w28138314','syn_sem_gap4_n'],
];

function isNearRoad(rd,p) {
  if(rd.yfn||rd.r.y||rd.r.underpass) return false;
  // Traffic's nearest-edge projection at the crossing midpoint.
  for(let i=1;i<rd.pl.p.length;i++) {
    const [x,z]=rd.pl.p[i-1],[u,v]=rd.pl.p[i],dx=u-x,dz=v-z;
    const t=Math.max(0,Math.min(1,((p[0]-x)*dx+(p[1]-z)*dz)/(dx*dx+dz*dz||1)));
    if(Math.hypot(p[0]-x-dx*t,p[1]-z-dz*t)<=Math.max(4.5,rd.r.w*.55+1.8)) return true;
  }
  return false;
}

for(const file of ['world-canonical','world']) for(const lite of [false,true])
  test(file+' SCBD approaches: one owner per grade, gate and crossing (lite='+lite+')',async t=>{
    const {ctx,q,captured,zebra,cheeks,portal}=await produce(file,lite);
    const ids=new Map(captured.map(d=>[d.r.id,d]));
    const by=id=>{assert.ok(ids.has(id),id+' missing');return ids.get(id)};
    const canonical=file==='world-canonical';
    const heights=[];
    for(const [prev,chain,next,deck,fallback] of slips) {
      assert.equal(ids.has(fallback),!canonical);
      for(const id of chain) assert.equal(ids.has(id),canonical);
      const path=(canonical?chain:[fallback]).map(by);
      const connected=[by(prev),...path,by(next)];
      for(let i=1;i<connected.length;i++) {
        const a=connected[i-1],b=connected[i];
        assert.deepEqual(grade(a.pl.p.at(-1),a.yfn?.(a.pl.L)??a.y0),grade(b.pl.p[0],b.yfn?.(0)??b.y0));
      }
      // Sample the nearest point on each cloverleaf deck, not its crest.
      const upper=by(deck);
      let dist=Infinity, sep=0;
      for(const lower of path) {
        assert.equal(lower.r.o,1);
        assert.equal(lower.r.ln,1);
        for(let j=0;j<upper.pl.L;j+=.5) {
          const [x,z]=upper.pl.at(j);
          for(let k=0;k<=lower.pl.L;k+=.5) {
            const [u,v]=lower.pl.at(k),d=Math.hypot(x-u,z-v);
            if(d<dist) {dist=d;sep=upper.yfn(j)-(lower.yfn?.(k)??lower.y0);}
          }
        }
      }
      assert.ok(dist<.6 && sep>4.8,deck+' '+dist+' '+sep);
      heights.push(+sep.toFixed(2));
    }
    const lobby=by('w1244589751'),ramp=by('w1244589750'),tunnel=by('w1244589749');
    assert.ok(portal && portal.L>24 && portal.L<24.1);
    assert.equal(ramp.yfn(0),lobby.y0);
    assert.equal(ramp.yfn(ramp.pl.L),tunnel.yfn(0));
    assert.equal(tunnel.yfn(tunnel.pl.L),-3.2);
    assert.equal(cheeks.length,2);
    for(const s of ramp.pl.c) {
      assert.ok(Math.abs(ramp.yfn(s)-(lobby.y0-(lobby.y0+3.2)*s/portal.L))<1e-6);
    }
    assert.equal(idxPortal([portal.a,portal.c],q),null);

    const anchors=ctx.WORLD_ANCHORS.crosswalks;
    const refuge=[-1406.25,4413.75];
    for(const [i,[x,z]] of centres.entries()) {
      const close=p=>Math.hypot(p[0]-x,p[1]-z)<1.5;
      const paths=anchors.filter(a=>close(a.mid));
      assert.deepEqual(paths.map(a=>a.kind),['osm']);
      const expected=i===0?'w652553883':'w652553884';
      assert.deepEqual(captured.filter(d=>isNearRoad(d,paths[0].mid)).map(d=>d.r.id),[expected]);
      const marks=zebra.filter(pl=>close(pl.at(pl.L/2)));
      assert.equal(marks.length,1);
      assert.ok(marks[0].p.every(([a,b])=>Math.hypot(a-refuge[0],b-refuge[1])>4.9));
    }
    assert.equal(prepareScbdLoop(ctx.DX,q,captured).added.size,0);
    assert.equal(by('w652553885').road2[1],54);
    const {accessCuts,parkEast}=ctx.scbdLoop;
    assert.deepEqual(new Set(accessCuts.keys()),new Set(['w18057975','w652355153','w749330604',
      'w22094234','w650428282','w28197697','w652556206']));
    assert.equal(parkEast.sourceNode,'n6684299819');
    assert.equal(parkEast.id,'w652556206');
    const host=by(parkEast.id), at=accessCuts.get(parkEast.id);
    assert.equal(at,host.pl.c[1]);
    assert.deepEqual(host.pl.at(at).slice(0,2),[-1875,4802.5]);
    assert.equal(anchors.filter(a=>a.sourceNode===parkEast.sourceNode).length,1);
    assert.equal(ctx.scbdLoop.extraCuts.size,3);
    for(const id of ['w18057975','w652355153','w22094234']) {
      const mask=id==='w18057975'?16:32;
      assert.ok(by(id).road[2]&mask);
      assert.ok(!anchors.some(a=>a.rdId===id&&
        (mask===16?a.s<8:a.s>by(id).pl.L-8)));
    }
    for(const id of ['w28197697','w652189417','w652553887']) {
      assert.equal(Math.floor(by(id).road2[1]/8),7);
    }
    for(const id of ['w1263520690','w1263553273']) assert.equal(by(id).road2[1],64);
    for(const [via,to] of [['w567640858','w567641403'],['w519500171','w731130820'],
      ['w981177509','w981177508'],['w981177511','w981177510'],['w557560286','w949918833']]) {
      const a=by(via), b=by(to);
      assert.ok(a.pl.p.some(p=>b.pl.p.some(v=>p[0]===v[0] && p[1]===v[1])),via+' lost '+to);
    }
    t.diagnostic(JSON.stringify({heights,cuts:ctx.scbdLoop.accessCuts.size+ctx.scbdLoop.extraCuts.size}));
});

test('No replacement on incomplete or reversed Semanggi evidence',()=>{
  const d=(id,p,props={})=>({id,p,c:'trunk_link',o:1,w:7,ln:1,...props});
  const a=d('w28197102',[0,0,2,2]), b=d('w551564891',[4,4,2,2],{ly:-1,tn:1,y:-3.5});
  const end=d('w551564890',[4,4,6,6]), bridge={id:'w11669102',bk:'semanggi1961',y:6.4};
  const stitches=[d('syn_sem_gap1_e',[2,2,4,4])];
  assert.equal(prepareScbdGateways([a,b,end,bridge],stitches,.5).size,0);
  assert.equal(b.y,-3.5);
});

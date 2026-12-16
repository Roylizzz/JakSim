import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {initMath} from '../src/core/math.js';
import {filletGroundRoad} from '../src/world/roads.js';
import {buildSugbkPromenade} from '../src/world/landmarks/sugbk-promenade.js';
import {
  crossSugbkSeam, sugbkLapSections, sugbkNoThroughTraffic, onSugbkPaving, SUGBK_ASPHALT_Y
} from '../src/world/landmarks/sugbk-loop.js';

const ctx={};
initMath(ctx);
function frame(cx,cz,a) {
  const u=[Math.cos(a),Math.sin(a)],v=[-u[1],u[0]];
  return {cx,cz,a,u,v,P:(s,t)=>[cx+u[0]*s+v[0]*t,cz+u[1]*s+v[1]*t]};
}
const f=frame(-2757.5478116076283,3865.069726723649,-1.5327300672871473);
const k=(x,z)=>Math.hypot(((x-f.cx)*f.u[0]+(z-f.cz)*f.u[1])/158,((x-f.cx)*f.v[0]+(z-f.cz)*f.v[1])/132);
function margin(x,z,segs) {
  let best=Infinity;
  for(const {a:[ax,az],dx,dz,w} of segs) {
    const t=Math.min(1,Math.max(0,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
    best=Math.min(best,Math.hypot(x-ax-dx*t,z-az-dz*t)-w);
  }
  return best;
}

test('SUGBK: reject a degenerate lap rather than snapping an invalid seam',()=>{
  const roads=['w496569523','w1109614893'].map(id=>({r:{id},pl:{p:[[0,0],[.3,0],[0,0]]}}));
  assert.deepEqual(sugbkLapSections(roads),[]);
});

for(const suffix of ['', '-canonical']) {
  const map=JSON.parse(gunzipSync(readFileSync('public/compiled/world'+suffix+'.json.gz')));
  const q=map[0].q;
  const local=map.filter(r=>r.k==='r' && !r.y && r.p.some((x,i)=>i%2===0 &&
    Math.abs(x*q-f.cx)<190 && Math.abs(r.p[i+1]*q-f.cz)<215));
  for(const lite of [false,true]) {
    const key=(suffix||'legacy')+(lite?' lite':' desktop');
    const ROADS=local.map(r=>{
      const p=Array.from({length:r.p.length/2},(_,i)=>[r.p[2*i]*q,r.p[2*i+1]*q]);
      return {r,pl:new ctx.PL(r.c==='service'?filletGroundRoad(r,p,lite):p)};
    });
    test('SUGBK '+key+': shared public lap, full strides in both directions, no car turns or random trees',t=>{
      let length=0,edge=Infinity;
      const runs=sugbkLapSections(ROADS).map(pts=>({pl:new ctx.PL(pts)}));
      assert.ok(runs.length>25);
      assert.equal(sugbkLapSections(ROADS.filter(rd=>rd.r.id!=='w496569523')).length,0);
      for(const {r} of ROADS) {
        if(r.c==='service' && r.p.some((x,i)=>i%2===0 && k(x*q,r.p[i+1]*q)<1.15))
          assert.equal(sugbkNoThroughTraffic(r.id),true,r.id);
      }
      assert.equal(sugbkNoThroughTraffic('w555817842'),false);
      for(const [i,r] of runs.entries()){
        r.lapOut=[runs[(i+runs.length-1)%runs.length],runs[(i+1)%runs.length]];
        assert.deepEqual(r.pl.p.at(-1),r.lapOut[1].pl.p[0]);
        assert.ok(r.pl.L>=5);
        length+=r.pl.L;
        for(let s=0;s<r.pl.L;s+=.37) {
          const [x,z,tx,tz]=r.pl.at(s);
          for(const d of [-2,2]) {
            const px=x+tz*d,pz=z-tx*d;
            assert.ok(onSugbkPaving(px,pz));
            const frac=k(px,pz);
            edge=Math.min(edge,(frac-1.045)*132,(1.14-frac)*132);
          }
        }
      }
      assert.ok(edge>.6 && length>990 && length<1005);
      for(const forward of [true,false]) {
        const p={role:'gbk_jog',seg:runs[0]};
        for(let n=0;n<runs.length;n++) {
          p.s=forward?p.seg.pl.L+.27:-.27;
          assert.ok(crossSugbkSeam(p));
          assert.ok(Math.abs(p.s-(forward?.27:p.seg.pl.L-.27))<1e-6);
        }
        assert.equal(p.seg,runs[0]);
        p.role='walk';
        assert.equal(crossSugbkSeam(p),false);
      }
      t.diagnostic(key+': '+length.toFixed(2)+' m / '+runs.length+' segments; conservative edge margin '+edge.toFixed(2)+' m');
    });
    test('SUGBK '+key+': A–H at real spokes, eastern path clear, continuous paving, no oversized shrub batch',t=>{
      const segs=ROADS.flatMap(({r,pl})=>pl.p.slice(1).map(([x,z],i)=>({
        a:pl.p[i], dx:x-pl.p[i][0],dz:z-pl.p[i][1],w:(r.w||3)/2
      })));
      const anchors=[], shrubs=[], state={}, m={asphalt:'surf',paver:'paver'};
      const LMK={put:(mat,g,id)=>{
        assert.equal(id,17);
        if(g.rim) {
          if(mat==='surf') assert.deepEqual([g.full,g.y],[true,SUGBK_ASPHALT_Y]);
          if(mat==='paver') assert.equal(g.full,true);
          if(mat) return;
          for(let i=0;i<g.n;i++){
            const [a,b,c,d]=g.rim(i);
            anchors.push(f.P(a,b),f.P(c,d));
          }
        } else if(g.attributes?.position){
          const pos=g.attributes.position;
          for(let i=0;i<pos.count;i+=9) anchors.push([pos.getX(i),pos.getZ(i)]);
        }
      }};
      const box=(fr,u,v,y,w,h,d)=>{
        for(const su of [-1,1]) for(const sv of [-1,1]) anchors.push(fr.P(u+su*w/2,v+sv*d/2));
        return {};
      };
      const cyl=(x,z)=>{anchors.push([x,z]);return {};};
      const streetStreamer={enqueueShrubs:(_,batch)=>{assert.ok(batch.length<=256);shrubs.push(...batch);}};
      const ring=buildSugbkPromenade({ROADS,CFG:{mobileLite:lite},LK:{frame},LMK,box,cyl,state,streetStreamer},f,17,
        (n,full,rim,base,y)=>({n,full,rim,base,y}),m);
      assert.deepEqual(ring.gates.map(g=>g.letter).sort(),['A','B','C','D','E','F','G','H',null]);
      assert.equal(ring.runs.length,9);
      assert.ok(ring.lamps.length>=30 && state.EXTRA_TREES.length>=30);
      assert.equal(shrubs.length,state.EXTRA_TREES.length*8);
      for(const [x,,z] of shrubs) anchors.push([x,z]);
      for(const [x,z] of state.EXTRA_TREES) anchors.push([x,z]);
      let min=Infinity;
      for(const [x,z] of anchors) {
        assert.ok(k(x,z)>=1.139 && k(x,z)<=1.205, 'obstruction outside outer apron');
        min=Math.min(min,margin(x,z,segs));
      }
      assert.ok(min>.4,'minimum margin '+min);
      t.diagnostic(key+': '+ring.lamps.length+' lights, '+state.EXTRA_TREES.length+' trees, '+shrubs.length+' shrubs requested; minimum path margin '+min.toFixed(2)+' m');
    });
  }
}

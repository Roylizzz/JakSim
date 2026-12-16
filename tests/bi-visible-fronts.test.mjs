import test from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {filletGroundRoad} from '../src/world/roads.js';
import {prepareBiPublic} from '../src/world/streetscape/bi-public.js';
import {buildBiThreshold,buildHospitalCourt,buildSaranaArrival,planSaranaEastArrival} from '../src/world/landmarks/bi-visible-fronts.js';
import {planSaranaGround,saranaFrame} from '../src/world/landmarks/sarana-jaya-plan.js';

const near=([x,z])=>x> -1160&&x< -440&&z>=-610&&z<=69;
const mats=Object.fromEntries('pave pale edge dark soil green cream stone'.split(' ').map(m=>[m,m]));
const fE={mx:-555.5,mz:-224.75,ox:.9976705216959761,oz:-.06821678780827188};

for(const atlas of ['world','world-canonical'])test(atlas+' exterior thresholds keep their evidenced separate character',async t=>{
  const raw=JSON.parse(gunzipSync(readFileSync('public/compiled/'+atlas+'.json.gz')));
  const q=raw[0].q,pts2=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const refs=raw.filter(b=>b.k==='r'&&pts2(b.p).some(near));
  prepareBiPublic(refs,q);
  const shrubs=[],parts=[];
  const ctx={Qd:q,pts2,patch:m=>m,state:{EXTRA_TREES:[]},
    REC:{b:raw.filter(b=>b.k==='b'&&pts2(b.r[0]).some(near))},
    streetStreamer:{enqueueShrubs:(key,rows)=>shrubs.push({key,rows})}};
  initMath(ctx);await initLandmarkToolkit(ctx);
  ctx.ROADS=refs.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),false))}));
  ctx.LMK={put(m,g,fid){assert.ok(m&&fid===-1);
    assert.ok(g.attributes.position.array.every(Number.isFinite));
    g.computeBoundingBox();parts.push(g.boundingBox);g.dispose();
  }};
  const B=buildBiThreshold(ctx,fE,mats),H=buildHospitalCourt(ctx,mats),S=planSaranaEastArrival(ctx);
  assert.ok(B.paving.length>=2&&B.palms.length>=3);
  assert.equal(B.pockets.length,2);
  assert.equal(H.cells.length,6);
  assert.ok(S,'Sarana exterior east stair footprint fit');
  buildSaranaArrival(ctx,S,mats);
  assert.ok(shrubs.every(p=>p.rows.length>0));
  const [x,z]=[S.f.cx,S.f.cz], ex=[saranaFrame(x,z,S.f.a),15.4,5.2];
  const target=planSaranaGround(ctx.ROADS.map(({r,pl})=>({l:pl.p,w:r.w})),ctx.REC.b.map(b=>pts2(b.r[0])),()=>1.8,[],ex);
  for(const [f,l,w] of [...target.walks,...target.bays]){
    const [b,L,W]=ex,X=f.x-b.x,Z=f.z-b.z;
    assert.ok(Math.abs(X*b.u+Z*b.v)>=L/2 || Math.abs(-X*b.v+Z*b.u)>=W/2,'second overlapping frontage');
  }
  assert.ok(parts.every(b=>b.max.y<=1.05),'nothing added above the arrival, no invented tall structures');
  t.diagnostic(`${B.pockets.length} BI garden pockets, ${H.cells.length} planted RS squares, native S. Jaya route clear, ${parts.length} geometry pieces`);
});

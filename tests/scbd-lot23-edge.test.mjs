import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {splitLot23Fence} from '../src/world/landmarks/scbd-lot23-edge.js';
for(const atlas of ['world','world-canonical'])test('SCBD Lot 23 historical east approach stays open '+atlas,()=>{
  const data=JSON.parse(gunzipSync(readFileSync('public/compiled/'+atlas+'.json.gz')));
  const raw=data.find(r=>r.id==='w481956368').r[0],q=data[0].q;
  const p=Array.from({length:raw.length/2},(_,i)=>[raw[i*2]*q,raw[i*2+1]*q]);
  const e=p.map((p0,i)=>[p0,p[(i+1)%p.length]]).find(([a,b])=>Math.min(a[0],b[0])>-1643&&Math.min(a[1],b[1])<4629&&Math.max(a[1],b[1])>4638);
  assert.ok(e);
  const span=splitLot23Fence(...e,()=>false);
  assert.equal(span.length,2);
  assert.ok(span.every(([a,b])=>Math.max(a[1],b[1])<=4630||Math.min(a[1],b[1])>=4637));
  const rev=splitLot23Fence(...e.slice().reverse(),()=>false);
  assert.equal(rev.length,2);
});

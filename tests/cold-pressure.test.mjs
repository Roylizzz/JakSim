import test from 'node:test';
import assert from 'node:assert/strict';
import { pressureProbe } from '../scripts/bench-codec-pressure.mjs';

test('queued, running and staged codec jobs share one uncompressed byte allowance',()=>{
  for(const [n,cap,reverse] of [[64,4,false],[17,2.5,true],[12,0.5,false]]) {
    const s=pressureProbe(n,cap,reverse);
    assert.ok(s.peakReserved>0);
    assert.ok(s.peakReserved<=Math.max(s.bytes,s.limit));
    assert.ok(s.peak<=Math.max(s.bytes,s.limit));
    assert.equal(s.remaining,0);
  }
});

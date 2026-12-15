import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BCA, SKYE_BAR, SKYE_DIMS, SKYE_POOL, floorRing, planters, poolRing, barRing, canopy,
  daybeds, tables, planterTrees, inDrum, halfWidth, inlet, uplights,
} from '../src/world/landmarks/skye-rooftop-plan.js';
import {pointInRing as inside, distToRingBoundary as distance} from '../src/world/arch/tectonic-kernel.js';

const fl = floorRing(), pool = poolRing(), bar = barRing(), beds = planters(), c = canopy();
const onFloor = (u, v, m) => inside(u,v,fl) && distance(u,v,fl) >= m;
const clear = (u,v,ring,m) => !inside(u,v,ring) && distance(u,v,ring)>m;
// Sampling edges also catches chords which cross the cylindrical crown.
function* samples(ring) {
  for(let i=0;i<ring.length;i++) {
    const [u,v]=ring[i], [x,z]=ring[(i+1)%ring.length];
    const n=Math.ceil(Math.hypot(x-u,z-v)/.18);
    for(let k=0;k<n;k++) yield [u+(x-u)*k/n,v+(z-v)*k/n];
  }
}

test('pool, bar and all garden beds sit on the terrace floor, off the drum', () => {
  for(const ring of [pool,bar,...beds.map(p=>p.ring)]) for(const [u,v] of samples(ring)) {
    assert.ok(onFloor(u,v,.32) && !inDrum(u,v,.3), 'edge off deck at '+[u,v]);
  }
});

test('Level 56 sits below the independent crown; water spans the narrow end, not the long side',()=>{
  assert.ok(BCA.crest-BCA.deck>SKYE_DIMS.canopyY+6);
  assert.ok(halfWidth(SKYE_POOL.u1)<halfWidth(0));
  assert.ok(SKYE_POOL.inner*2>3*(SKYE_POOL.u1-SKYE_POOL.u0));
  for(const [u,v] of pool) assert.ok(u>=20 && inlet(v)-u>5);
  assert.ok(SKYE_POOL.inner>6 && SKYE_POOL.outer>6 && pool.every(([u,v])=>Math.abs(v)<halfWidth(u)-3));
});

test('planters, pool and bar have separate footprints, including the side bay near the nose',()=>{
  for (const [u,v] of samples(bar)) {
    assert.ok(clear(u,v,pool,.5));
    for(const p of beds) assert.ok(clear(u,v,p.ring,.6));
  }
  for (const [u,v] of samples(pool)) for(const p of beds) assert.ok(clear(u,v,p.ring,.4));
  for (const a of beds) for (const b of beds) if(a!==b)
    for(const [u,v] of samples(a.ring)) assert.ok(clear(u,v,b.ring,.1));
});

test('canopy leaves a sky view over pool and posts bear on clear floor',()=>{
  assert.ok(c.cols.length>=6);
  for (const [u,v] of samples(c.ring)) assert.ok(clear(u,v,pool,5));
  for(const [u,v] of c.cols) {
    assert.ok(onFloor(u,v,.3) && inside(u,v,c.ring) && clear(u,v,bar,.3));
    for (const p of beds) assert.ok(clear(u,v,p.ring,.3));
  }
  assert.ok(SKYE_BAR.eave+.31<SKYE_DIMS.canopyY);
});

test('furniture clears the central aisle, glazing, posts and raised pool',()=>{
  const ts=tables();
  assert.ok(ts.length>=10 && daybeds().length>=2);
  const check=(u,v,r)=>{
    assert.ok(onFloor(u,v,r) && !inDrum(u,v,r) && Math.abs(v)>1+r, 'aisle or glass at '+[u,v]);
    for(const ring of [pool,bar,...beds.map(p=>p.ring)]) assert.ok(clear(u,v,ring,r),'furniture at '+[u,v]);
    for(const [x,z] of c.cols) assert.ok(Math.hypot(u-x,v-z)>r+.11);
  };
  for(const t of ts) {
    check(t.u,t.v,.42);
    if(t.seats) for(const side of [-.77,.77]) check(t.u+side,t.v,.29);
    for(const b of ts) if(t!==b) assert.ok(Math.hypot(t.u-b.u,t.v-b.v)>(t.seats||b.seats?2.4:1.42));
  }
  for(const b of daybeds()) for(const dv of [-b.len/2,b.len/2]) for(const du of [-b.w/2,b.w/2]) check(b.u+du,b.v+dv,.03);
});

test('planter trees stand inside soil with room around the trunk',()=>{
  assert.ok(planterTrees().length>=8);
  for(const {u,v} of planterTrees()) assert.ok(beds.some(p=>inside(u,v,p.ring) && distance(u,v,p.ring)>.5));
});

test('garden uplights stand clear of bar, tree trunks and crown',()=>{
  const ls=uplights();
  assert.ok(ls.length>=8);
  for(const [u,v] of ls) {
    assert.ok(beds.some(p=>inside(u,v,p.ring)) && clear(u,v,bar,.2) && !inDrum(u,v,.35));
    for(const t of planterTrees()) assert.ok(Math.hypot(t.u-u,t.v-v)>.6);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../src/world/landmarks/prasasti-plan.js';

const boundsOverlap=([x,z,w,d],[a,b,l,h])=>2*Math.abs(x-a)<w+l && 2*Math.abs(z-b)<d+h;
const paths=P.PATHS.map(([axis,c,w,a,b])=>axis==='u'?[(a+b)/2,c,b-a,w+0.5]:[c,(a+b)/2,w+0.5,b-a]);
const D=P.OFFICE,H=P.HALL_GALLERY,M=P.MOTO_BAY;
test('visitor courts stay inside perimeter; walkway, parking, gallery and planting remain distinct',()=>{
  for(const [x,z,w,d] of [...P.COURT_LINKS,...P.COURT_BEDS])
    for(const i of [-1,1]) for(const j of [-1,1])
      assert.ok(P.insideBy(P.POLY,...P.world(x+i*w/2,z+j*d/2),0.35),[x,z].join());
  const parking=[M.u,M.v,M.length,M.depth];
  const hall=[D.u,D.v-H.depth/2,D.lu,D.lv+H.depth];
  for(const bed of P.COURT_BEDS) for(const obstacle of [hall,parking,...paths,...P.COURT_LINKS])
    assert.ok(!boundsOverlap(bed,obstacle),[bed,obstacle].join(' vs '));
  for(const walk of P.COURT_LINKS) assert.ok(!boundsOverlap(walk,parking));
});

test('visitors can reach both annexes, carriage and aula from the walks and plaza',()=>{
  const routes=[
    [[-0.86,-15.31],[0.99,-15.31],[0.99,-24]],
    [[-11.8,-21.96],[-11.8,-24]],
    [[2.14,14.25],[5.18,14.25],[5.18,26.94]],
    [[5.18,14.25],[8.47,14.25],[8.47,19.7],[20.22,19.7],[20.22,16.1]]
  ];
  for(const route of routes) for(let i=1;i<route.length;i++) {
    const [a,b]=route[i-1],[c,d]=route[i];
    for(let k=0;k<=100;k++) for(const offset of [-0.38,0,0.38]) {
      const u=a+(c-a)*k/100+(a===c?offset:0), v=b+(d-b)*k/100+(b===d?offset:0);
      assert.ok([...P.COURT_LINKS,...paths].some(([x,z,w,h])=>Math.abs(x-u)<=w/2&&Math.abs(z-v)<=h/2),[u,v].join());
    }
  }
  assert.ok(P.insideBy(P.PLAZA,...P.world(20.22,16.1),0.38));
});

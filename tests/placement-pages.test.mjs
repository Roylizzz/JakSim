import test from 'node:test';
import assert from 'node:assert/strict';
import { PlacementPages } from '../src/world/streetscape/placement-pages.js';

test('street placement pages preserve exact boundary decisions and final descriptors across mixed cells',()=>{
  const pages=[new PlacementPages(),new PlacementPages()], refs=[[],[]], order=[];
  for(let i=0;i<2049;i++){
    const q=[420-i*1e-10,1-i*1e-11,-840+i/3,Math.cos(i),1,1.25,0.75,.123,.234,.345];
    const k=i%2;
    order.push([k,pages[k].length]);
    refs[k].push(q); pages[k].add(...q);
  }
  const scratch=new Float64Array(10), out=new Float32Array(10*order.length),expected=out.slice();
  let w=0;
  for(const [k,n] of order.reverse()){
    assert.deepEqual([...pages[k].copy(n,scratch)],refs[k][n]);
    pages[k].copy(n,out,w); expected.set(refs[k][n],w); w+=10;
  }
  assert.deepEqual(out,expected);
  for(const p of pages){p.clear();assert.equal(p.length,0);assert.equal(p.pages.length,0);}
});

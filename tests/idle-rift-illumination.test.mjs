import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {idleRiftProjectorSlots} from '../src/post/pipeline.js';
test('fresh GRADE cannot project an unlaunched effect onto Kebon Sirih (world origin)',()=>{
  const slots=idleRiftProjectorSlots();
  assert.equal(slots.length,4);
  for(const slot of slots)assert.deepEqual(slot.toArray(),[0,0,0,0]);
  // Two independent slots. A live value never seeds the next renderer or other slot.
  slots[0].w=2;assert.equal(slots[2].w,0);assert.equal(idleRiftProjectorSlots()[0].w,0);
  assert.match(readFileSync(new URL('../src/post/pipeline.js',import.meta.url),'utf8'),/uRiftProj:\s*\{\s*value:\s*idleRiftProjectorSlots\(\)/);
});

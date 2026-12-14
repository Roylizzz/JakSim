// Run node --expose-gc scripts/bench-browser-memory.mjs after compilation.
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {PlacementPages} from '../src/world/streetscape/placement-pages.js';
import {decodeJKBK} from '../src/core/jkbk-format.js';
import {pressureProbe} from './bench-codec-pressure.mjs';
const hash=data=>createHash('sha256').update(data).digest('hex');
function measurePlacement(paged) {
  const count=250000;
  global.gc();
  const before=process.memoryUsage();
  const rows=paged?new PlacementPages():[];
  for(let i=0;i<count;i++) {
    const x=i*.023,y=i%7,z=-i*.07;
    if(paged) rows.add(x,y,z,0,1,1,1,.7,.8,.9);
    else rows.push([x,y,z,0,1,1,1,.7,.8,.9]);
  }
  global.gc();
  const after=process.memoryUsage();
  const descriptor=new Float32Array(count*10);
  for(let i=0;i<count;i++){
    if(paged) rows.copy(i,descriptor,i*10);
    else descriptor.set(rows[i],i*10);
  }
  return {count,heapAndBuffersDelta:after.heapUsed-before.heapUsed+after.arrayBuffers-before.arrayBuffers,hash:hash(descriptor)};
}
function measureRaster(shared){
  const file=gunzipSync(fs.readFileSync('public/compiled/surf-height.bin.gz'));
  const raw=file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength);
  const {entries,transfer}=decodeJKBK(raw,shared);
  return {source:raw.byteLength,extra:transfer.reduce((n,b)=>n+(b===raw?0:b.byteLength),0),
    hash:Object.values(entries).map(e=>hash(e.data))};
}
const oldRows=measurePlacement(false),newRows=measurePlacement(true);
const oldMaps=measureRaster(false),newMaps=measureRaster(true);
assert.deepEqual(oldRows.hash,newRows.hash);
assert.deepEqual(oldMaps.hash,newMaps.hash);
console.log(JSON.stringify({node:process.version,oldRows,newRows,oldMaps,newMaps,pressure:pressureProbe()},null,2));

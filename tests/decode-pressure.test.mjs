import test from 'node:test';
import assert from 'node:assert/strict';
import {createTileDecodePool} from '../src/core/compiled-loader.js';
import {encodeJKBK,decodeJKBK} from '../src/core/jkbk-format.js';

test('paired raster views cross one transfer without copying or altering half floats',()=>{
  const encoded=encodeJKBK([
    {name:'surf',format:'rgba8',w:1,h:1,data:new Uint8Array([1,2,3,4])},
    {name:'height',format:'rgba16f',w:1,h:1,data:new Uint16Array([0,1,32768,65535])},
  ]);
  const expected=decodeJKBK(encoded.buffer);
  const {entries,transfer}=decodeJKBK(encoded.buffer,true);
  assert.equal(transfer.length,1);
  assert.equal(transfer[0],encoded.buffer);
  const result=structuredClone(entries,{transfer});
  assert.equal(encoded.byteLength,0);
  assert.deepEqual(result,expected.entries);
  assert.equal(result.surf.data.buffer,result.height.data.buffer);
});

test('each decode worker has one active job, including after errors and disposal',async t=>{
  const old=globalThis.Worker, jobs=[];
  globalThis.Worker=class {
    postMessage(m){jobs.push([this,m]);}
    terminate(){}
  };
  const pool=createTileDecodePool(2);
  t.after(()=>{pool.dispose();globalThis.Worker=old;});
  const promise=pool.decode('a','raw');
  assert.equal(pool.decode('a','raw'),promise);
  const all=Promise.allSettled([promise,...['b','c','d','e'].map(x=>pool.decode(x,'raw'))]);
  await new Promise(setImmediate);
  assert.equal(jobs.length,2);
  const [[w,a],[other,b]]=jobs;
  other.onmessage({data:{reqId:a.reqId,ok:true}});
  w.onmessage({data:{reqId:a.reqId,ok:false}});
  await new Promise(setImmediate);
  assert.equal(jobs.length,3);
  assert.equal(jobs[2][0],w);
  other.onmessage({data:{reqId:b.reqId,ok:true,data:99}});
  pool.dispose();
  const results=await all;
  assert.deepEqual(results.map(x=>x.status),['rejected','fulfilled','rejected','rejected','rejected']);
  assert.equal(jobs.length,3);
});

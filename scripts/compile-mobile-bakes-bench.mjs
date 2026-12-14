// CPU-only differential benchmark. Run after npm run compile:world.
// Excludes disk, browser fetch/cache, workers, upload and rendering.
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { decodeJKBK } from '../src/core/jkbk-format.js';
import { downsampleBakeEntry } from '../src/core/compiled-loader.js';

const dir = 'public/compiled/';
const { sha256, mobileBakes } = JSON.parse(fs.readFileSync(dir + 'manifest.json'));
function measure(ds, offline) {
  const inputs = ['core-bakes', 'surf-height'].map(name =>
    fs.readFileSync(dir + (offline ? mobileBakes[name][ds].file : name + '.bin.gz')));
  const times = [];
  let raw, out;
  for (let run = 0; run < 6; run++) {
    raw = 0;
    out = [];
    const t = performance.now();
    for (const bytes of inputs) {
      const bin = gunzipSync(bytes);
      raw += bin.length;
      const entries = decodeJKBK(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length)).entries;
      for (const [key, v] of Object.entries(entries)) {
        if (key === 'smog' || key === 'greenBlur') continue;
        out.push(offline ? v.data : downsampleBakeEntry(v, ds, v.format).data);
      }
    }
    times.push(Math.round(performance.now() - t));
  }
  const hash = createHash('sha256');
  for (const ar of out) hash.update(ar);
  return { warmup: times.shift(), times, medianMs: [...times].sort((a,b) => a-b)[2],
    raw, compressed: inputs.reduce((a,b) => a+b.length,0), hash: hash.digest('hex') };
}

for (const ds of [2,4]) {
  const runtime = measure(ds, false);
  const offline = measure(ds, true);
  assert.equal(runtime.hash, offline.hash);
  console.log(JSON.stringify({ node: process.version, sha256, ds, runtime, offline }));
}

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { gzipSync, gunzipSync } from 'node:zlib';
import { encodeJKBK, decodeJKBK } from '../src/core/jkbk-format.js';
import { loadPrebakedAssets, downsampleBakeEntry } from '../src/core/compiled-loader.js';
import { compileMobileBakes } from '../scripts/compile-mobile-bakes.mjs';

test('mobile JKBK round trip, selective regeneration, missing pack recovery and deferred surface', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jkbk-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = name => path.join(dir, name);
  const make = (name, format) => {
    const Type = format === 'rgba16f' ? Uint16Array : Uint8Array;
    const data = new Type(13 * 17 * (format === 'r8' ? 1 : 4));
    for (let i = 0; i < data.length; i++) data[i] = i * 177;
    return { name, format, data, w: 13, h: 17, extra: { g: 3 } };
  };
  const core = [make('ao','r8'), make('greenBlur','r8'), make('smog','r8'), make('lu','rgba8')];
  const surf = [make('surf','rgba8'), make('height','rgba16f')];
  const write = (name, entries) => fs.writeFileSync(file(name + '.bin.gz'), gzipSync(encodeJKBK(entries)));
  write('core-bakes', core);
  write('surf-height', surf);
  const first = compileMobileBakes(dir, 'core');
  core[0].data.fill(0);
  write('core-bakes', core);
  const packs = compileMobileBakes(dir, 'core', first);
  assert.notEqual(first['core-bakes'][2].hash, packs['core-bakes'][2].hash);
  assert.equal(first['surf-height'][4], packs['surf-height'][4]);
  fs.writeFileSync(file(packs['core-bakes'][2].file), 'corrupt');
  fs.unlinkSync(file(packs['surf-height'][4].file));
  assert.deepEqual(compileMobileBakes(dir, 'core', packs), packs);

  const manifest = { version: 2, sha256: 'revision', wind: {}, cityBakes: {}, mobileBakes: packs };
  t.mock.method(globalThis, 'fetch', async () => Response.json(manifest));
  for (const ds of [1, 2, 4]) for (const missing of [false, true]) {
    const calls = [];
    const pool = { async decode(url, kind, version) {
      assert.equal(version, 'revision');
      if (kind === 'raw') return new ArrayBuffer(1572864);
      calls.push(path.basename(url));
      if (missing && url.includes('-ds')) throw Error('404');
      const buf = gunzipSync(fs.readFileSync(file(path.basename(url))));
      return decodeJKBK(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)).entries;
    }};
    const result = await loadPrebakedAssets('./', pool, { mobileLite: ds > 1, mobileShader: ds > 1, bakeDownsample: ds });
    if (ds > 1) assert.ok(calls.every(name => name.startsWith('core-bakes')));
    const expected = entries => Object.fromEntries(entries.map(({ name, ...e }) => [name, downsampleBakeEntry(e, ds, e.format)]));
    assert.deepEqual(result.cityBakes, expected(core.filter(e => ds === 1 || !['greenBlur','smog'].includes(e.name))));
    assert.deepEqual(await result.loadSurfHeight(), expected(surf));
    assert.equal(result.loadSurfHeight(), result.loadSurfHeight());
    assert.equal(calls.filter(name => name.includes('-ds')).length, ds === 1 ? 0 : 2);
    assert.equal(calls.length, ds > 1 && missing ? 4 : 2);
  }
});

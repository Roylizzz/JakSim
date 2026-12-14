import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { loadConfigFromFile } from 'vite';
import { PCP_HEIGHT } from '../src/world/landmarks/scbd-pcp-lot10.js';

test('PCP uses the same height in its mesh and the browser-only curation module', async () => {
  const configPath = fileURLToPath(new URL('../vite.config.js', import.meta.url));
  const { config } = await loadConfigFromFile({ command: 'build', mode: 'production' }, configPath);
  const split = config.plugins.find(p => p?.name === 'jaksim-curation-split');
  assert.ok(split);
  const file = fileURLToPath(new URL('../src/world/landmarks/scbd-semanggi.js', import.meta.url));
  const compile = async path => {
    let source = await split.load.call({ addWatchFile() {} }, '\0jaksim-curation:' + path);
    const imports = Array.from(source.matchAll(/from ("[^"\n]+\?curation-only");/g), m => m[1]);
    for (const declaration of new Set(imports)) {
      const dependency = JSON.parse(declaration).slice(0, -'?curation-only'.length);
      source = source.replaceAll(declaration, JSON.stringify(await compile(resolve(dirname(path), dependency))));
    }
    return 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
  };
  const { SCBD_SEMANGGI_CURATION } = await import(await compile(file));
  assert.equal(SCBD_SEMANGGI_CURATION.w498714773.h, PCP_HEIGHT);
});

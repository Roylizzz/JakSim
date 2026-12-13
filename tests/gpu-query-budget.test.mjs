import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

test('multiple GPU passes poll once per frame and discard disjoint measurements', () => {
  const src = readFileSync(new URL('../src/loop/shadows-wind-aq.js', import.meta.url), 'utf8');
  const code = src.slice(src.indexOf('const _gpuGl ='), src.indexOf('function updateFpsTitle()'));
  let polls = 0, available = false, disjoint = false;
  const gl = {
    getExtension: () => ({}), createQuery: () => ({}), beginQuery() {}, endQuery() {}, deleteQuery() {},
    getParameter() { polls++; return disjoint; },
    QUERY_RESULT_AVAILABLE: 1, QUERY_RESULT: 2,
    getQueryParameter(q, key) { return key === 1 ? available : 1000000; }
  };
  const ctx = { state: { frame: 0 } }, aq = { passGpuMs: {} };
  const run = new Function('ctx','renderer','GPU','AQ','window',code +
    'return tag => { if (!gpuTimerBegin(tag)) return false; gpuTimerEnd(); return true; }'
  )(ctx, { getContext: () => gl }, {}, aq, {});
  for (let i = 0; i < 8; i++) assert.ok(run('scene'));
  assert.equal(polls, 1);
  ctx.state.frame++; disjoint = true;
  assert.ok(run('vol'));
  ctx.state.frame++; disjoint = false; available = true;
  assert.ok(run('cloud'));
  assert.equal(polls, 3);
  assert.equal(aq.passGpuMs.scene, undefined);
  assert.equal(aq.passGpuMs.vol, 1);
});

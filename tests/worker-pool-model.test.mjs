import test from 'node:test';
import assert from 'node:assert/strict';
import { createBoundedWorkerPool } from '../src/core/world-streamer.js';

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// A worker handles its inbox in order and answers every message with its id, like geo-pack/geo-codec workers do
// (broadcasts carry id 0). The model counts job messages a worker has accepted but not answered.
function run(seed, size) {
  const r = mulberry(seed), workers = [], outcome = new Map();
  const pool = createBoundedWorkerPool(() => {
    const w = { inbox: [], jobs: 0, maxJobs: 0, postMessage(m) { this.inbox.push(m); if (m.id) { this.jobs++; this.maxJobs = Math.max(this.maxJobs, this.jobs); } }, terminate() {} };
    workers.push(w);
    return w;
  }, { size, maxQueue: 64 });
  const reply = w => { const m = w.inbox.shift(); if (m.id) w.jobs--; w.onmessage({ data: { id: m.id, ok: true } }); };
  let submitted = 0;
  for (let step = 0; step < 400; step++) {
    const x = r();
    if (x < 0.40) {
      const id = pool.submit({ op: 'packCell' }, { priority: (r() * 50) | 0, epoch: (r() * 3) | 0, onDone: (res, err) => { assert.ok(!outcome.has(id), `job ${id} finished twice`); outcome.set(id, err || 'ok'); } });
      if (id) submitted++;
    } else if (x < 0.50) pool.broadcast({ op: 'initTemplates', templates: [] });
    else if (x < 0.56) { const e = (r() * 3) | 0; pool.cancelWhere(it => it.epoch === e); }
    else { const busy = workers.filter(w => w.inbox.length); if (busy.length) reply(busy[(r() * busy.length) | 0]); }
    for (const w of workers) assert.ok(w.jobs <= 1, `seed ${seed} step ${step}: a worker holds ${w.jobs} jobs`);
    assert.ok(pool.inFlight <= size, `seed ${seed} step ${step}: ${pool.inFlight} in flight on ${size} workers`);
  }
  for (let guard = 0; guard < 10000 && workers.some(w => w.inbox.length); guard++) for (const w of workers) if (w.inbox.length) reply(w);
  assert.equal(pool.inFlight, 0, `seed ${seed}: jobs still in flight after every reply`);
  assert.equal(pool.queued, 0, `seed ${seed}: jobs still queued after every reply`);
  assert.equal(outcome.size, submitted, `seed ${seed}: ${submitted - outcome.size} submitted jobs never finished`);
  return Math.max(...workers.map(w => w.maxJobs));
}

test('a worker never holds two jobs, broadcasts included, and every job finishes exactly once', () => {
  for (let seed = 1; seed <= 200; seed++) run(seed, 1 + (seed % 3));
});

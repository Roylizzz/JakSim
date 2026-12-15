import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { dirname, join, normalize } from 'node:path';

// Deploys build from git, not from the working tree: a committed module that
// imports a file nobody committed builds here and fails on Vercel.
test('every relative import in a tracked module resolves to a tracked file', t => {
  let files;
  try { files = execFileSync('git', ['ls-files', 'src', 'index.html'], { encoding: 'utf8' }).split('\n').filter(Boolean); }
  catch { t.skip('not a git checkout'); return; }
  const tracked = new Set(files.map(f => normalize(f)));
  const missing = [];
  // The committed text, not the working tree: a sibling's uncommitted edit
  // is not what the deploy builds.
  const hits = execFileSync('git', ['grep', '-I', '-E', '-e', "(from|import)[ (]*['\"]\\.{1,2}/", 'HEAD', '--', 'src'],
    { encoding: 'utf8', maxBuffer: 64 << 20 }).split('\n').filter(Boolean);
  const spec = /(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g;
  for (const line of hits) {
    const [, f, ...rest] = line.split(':');
    if (!/\.(m?js)$/.test(f)) continue;
    for (const m of rest.join(':').matchAll(spec)) {
      const target = normalize(join(dirname(f), m[1].split('?')[0]));
      if (!tracked.has(target)) missing.push(`${f} -> ${m[1]}`);
    }
  }
  assert.deepEqual(missing, [], `untracked imports:\n${missing.join('\n')}`);
});

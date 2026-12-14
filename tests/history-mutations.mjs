// Run directly with Node >= 22.15. Each mutant lives only in a child process.
import { registerHooks } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const cases = [
  ['B-P1', 'ui/camera-picking-hud.js', 'if (dropN) attrs.normal = undefined;', ''],
  ['B-P1', 'ui/camera-picking-hud.js', 'if (dropU1) attrs.uv1 = dropU1;', ''],
  ['B-S7', 'core/boot-guard.js', 'crashes >= 2', 'crashes >= 1'],
  ['B-S7', 'core/boot-guard.js', 'now - v.t >', 'now - v.t >='],
  ['B-G1', 'world/arch/tectonic-kernel.js', 'pw: hw * 2, pd: hd * 2', 'w: hw * 2, pd: hd * 2'],
  ['B-V4', 'world/vegetation/tree-clearance.js', 'eff0 <= maxEffR + 1e-6', 'eff0 <= maxEffR + 0.5'],
  ['B-SM2', 'audio/source-rules.js', '-step, step)', '-1, 1)'],
];
if (process.env.HISTORY_MUTANT_INDEX !== undefined) {
  const [, path, original, mutation] = cases[Number(process.env.HISTORY_MUTANT_INDEX)];
  const target = new URL('../src/' + path, import.meta.url).href;
  registerHooks({ load(url, context, next) {
    const result = next(url, context);
    if (url !== target) return result;
    const source = result.source.toString();
    assert.equal(source.split(original).length, 2, 'mutation must have a unique target');
    return { ...result, source: source.replace(original, mutation) };
  } });
} else {
  for (const [i, [id, , original]] of cases.entries()) {
    const child = spawnSync(process.execPath, [
      '--import', import.meta.url, '--test', '--test-reporter=tap',
      fileURLToPath(new URL('history-properties.test.mjs', import.meta.url)),
    ], { encoding: 'utf8', env: { ...process.env, HISTORY_MUTANT_INDEX: String(i) } });
    const failed = [...child.stdout.matchAll(/^not ok \d+ - (B-\w+)/gm)].map(m => m[1]);
    assert.equal(child.status, 1, 'mutant survived or runner failed: ' + original);
    assert.deepEqual(failed, [id], child.stdout + child.stderr);
    console.log('Killed', id, original);
  }
}

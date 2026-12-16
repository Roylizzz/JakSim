import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source = path => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8');

test('Interior atlas gradients use continuous grids in all material families', () => {
  const renderer = source('engine/renderer.js');
  assert.match(renderer, /textureGrad\(uInteriorAtlas, atlUv, gridDx \* 0.25, gridDy \* 0.25\)/);
  assert.doesNotMatch(renderer, /dFd[xy]\(cellUv\)/);
  const base = source('world/buildings/building-mat.js');
  assert.match(base, /uvWDx = dFdx\(vUvW\), uvWDy = dFdy\(vUvW\)[\s\S]*?bool store =[\s\S]*?evalInteriorV2(?:Occ)?\(r, _cellUv, uvWDx \/ cellSz, uvWDy \/ cellSz,/);
  for (const name of ['toolkit', 'banteng-wave1']) {
    const src = source('world/landmarks/' + name + '.js');
    assert.match(src, /_rmGrid = vec2\(_hCoord \/ _cellSzA.x, vWPos.y \/ _cellSzA.y\);\s*vec2 _rmDx = dFdx\(_rmGrid\), _rmDy = dFdy\(_rmGrid\);[\s\S]*?if \([^\n]*_paneFade > 0.02[\s\S]*?_rmUv = fract\(_rmGrid\);[\s\S]*?evalInteriorV2(?:Occ)?\(_aRayT, _rmUv, _rmDx, _rmDy,/);
  }
});

test('Pan across room seams: signed gradients and ideal isotropic mip stay stable', () => {
  // 512x512 atlas, 4x4 rooms. Axis-aligned equal steps on x/y; not a GPU benchmark.
  const fract = x => x - Math.floor(x);
  const lod = dx => Math.log2(Math.abs(dx) * 512 / 4);
  for (const step of [-0.02, 0.02]) {
    for (const cell of [3.2, 4.4, 5.6]) {
      let wraps = 0;
      for (let i = -250; i <= 250; i++) {
        const a = i / 100 + 0.005, b = a + step;
        const old = fract(b) - fract(a);
        const corrected = (b * cell - a * cell) / cell;
        assert.ok(Math.abs(corrected - step) < 1e-12);
        assert.ok(Math.abs(lod(corrected) - lod(step)) < 1e-10);
        if (Math.floor(a) !== Math.floor(b)) {
          wraps++;
          assert.ok(lod(old) - lod(corrected) > 5.6);
        } else assert.ok(Math.abs(old - corrected) < 1e-12);
      }
      assert.equal(wraps, 10);
    }
  }
});

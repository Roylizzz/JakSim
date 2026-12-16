import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { put3DSerifCaps, put3DPlazaIndonesiaLogo, measureSerifCaps } from '../src/world/landmarks/plaza-indonesia-mark.js';

const sink = () => { const parts = []; return { parts, put: (mat, g) => parts.push({ mat, g }) }; };
const bounds = (parts) => {
  const b = new THREE.Box3();
  for (const { g } of parts) {
    const p = g.attributes.position;
    assert.ok(p.count > 0, 'empty glyph part');
    for (let i = 0; i < p.array.length; i++) assert.ok(Number.isFinite(p.array[i]), 'NaN vertex');
    g.computeBoundingBox(); b.union(g.boundingBox);
  }
  return b;
};

test('serif caps: every glyph solid, centred, sized and mounted on the wall plane', () => {
  const L = sink();
  const w = put3DSerifCaps(L, 'm', 'PLAZA INDONESIA', 10, 5, 20, 0, 1, 1.2, 0.3, -1, 0.16, 0.2);
  assert.ok(L.parts.length >= 40);
  const b = bounds(L.parts);
  assert.ok(Math.abs((b.min.x + b.max.x) / 2 - 10) < 0.25, 'not centred');
  assert.ok(Math.abs(b.max.x - b.min.x - w) < 0.3, `width ${b.max.x - b.min.x} vs ${w}`);
  assert.ok(b.min.y >= 5 - 1.2 * 0.02 && b.max.y <= 5 + 1.2 * 1.02, `cap height ${b.min.y} ${b.max.y}`);
  assert.ok(Math.abs(b.min.z - (20 - 0.2)) < 1e-4 && Math.abs(b.max.z - (20 + 0.3)) < 1e-4, 'depth / embed');
  assert.ok(Math.abs(measureSerifCaps('PLAZA INDONESIA', 1.2, 0.16) - w) < 1e-9);
});

test('serif caps read left-to-right for an outward normal (nz=1 -> +x reading)', () => {
  const A = sink(), B = sink();
  put3DSerifCaps(A, 'm', 'I', 0, 0, 0, 0, 1, 1, 0.2);
  put3DSerifCaps(B, 'm', 'IL', 0, 0, 0, 0, 1, 1, 0.2);
  const bI = bounds(B.parts.slice(0, A.parts.length)), bL = bounds(B.parts.slice(A.parts.length));
  assert.ok(bL.min.x > bI.max.x - 0.05, 'second glyph should sit to the reader\'s right');
});

test('logo: script sits above the caps and both stay inside the stated envelope', () => {
  const L = sink();
  const { width, height } = put3DPlazaIndonesiaLogo(L, 'teal', 'gold', 0, 10, 0, 1, 0, 1.2, 0.3, -1, 0.2);
  const caps = bounds(L.parts.filter((p) => p.mat === 'gold'));
  const script = bounds(L.parts.filter((p) => p.mat === 'teal'));
  assert.ok(script.max.y > caps.max.y + 1.0 && script.min.y > caps.min.y + 0.3, 'script must rise above caps while joined descender stays above caps baseline');
  assert.ok(script.max.x > caps.max.x + 0.01 && script.max.x <= 0.32, 'script must sit proud of caps where strokes cross');
  assert.ok(script.max.y <= 10 + height / 2 + 0.3, `script top ${script.max.y}`);
  assert.ok(caps.min.y >= 10 - height / 2 - 0.03, `caps bottom ${caps.min.y}`);
  const span = Math.max(caps.max.z, script.max.z) - Math.min(caps.min.z, script.min.z);
  assert.ok(span <= width + 0.4, `logo span ${span} > ${width}`);
  assert.ok(caps.min.x < 0 && caps.max.x <= 0.3 + 1e-6, 'logo must project outward along +x');
});

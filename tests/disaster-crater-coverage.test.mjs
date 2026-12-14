import test from 'node:test';
import assert from 'node:assert/strict';
import { MeshStandardMaterial } from 'three';
import { CRATER_HOLE_GLSL, craterUniforms, installCraterShader } from '../src/disaster/crater-shader.js';
import { ghostMaterial } from '../src/disaster/ghost-fall.js';

const edgeOf = src => src.match(/float edge = ([\s\S]*?);/)[1].replace(/\s+/g, '');

test('a ghost cap is excavated with its stump: no lid floating over the bowl', () => {
  const ctx = {};
  const crater = craterUniforms(ctx);
  const { material } = ghostMaterial(new MeshStandardMaterial(), 'cap', crater);
  const sh = { uniforms: {}, vertexShader: 'void main() {\n#include <project_vertex>\n vFallOrigY = w.y;\n}', fragmentShader: 'void main() {\n#include <opaque_fragment>\n}' };
  material.onBeforeCompile(sh);
  assert.match(sh.vertexShader, /vCapWorld = w\.xyz/);
  assert.match(sh.fragmentShader, /if \(inCraterHole\(vCapWorld\)\) discard;/);
  assert.equal(sh.uniforms.uCraterCuts, crater.uCraterCuts, 'the live crater list, not a copy');
  assert.equal(sh.uniforms.uCraterCount, crater.uCraterCount);
});

test('every hole uses the same ragged edge as the city cut', () => {
  const sh = { uniforms: {}, vertexShader: 'void main() {\n#include <project_vertex>\n}', fragmentShader: 'varying vec3 vWPos;\nvoid main() {\n}' };
  installCraterShader({}, sh);
  assert.equal(edgeOf(CRATER_HOLE_GLSL), edgeOf(sh.fragmentShader));
  assert.match(CRATER_HOLE_GLSL, /edge < 1\.04\) return true/);
  assert.match(sh.fragmentShader, /edge < 1\.04\) discard/);
});

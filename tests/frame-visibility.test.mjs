import assert from 'node:assert/strict';
import { test } from 'node:test';
import { historyCut, overviewVisible, updateDetailVisibility } from '../src/loop/frame-visibility.js';

test('zoom noise and a world round trip preserve the three independent hysteresis bands', () => {
  const state = {}, ped = {}, signs = {};
  let overview = false;
  for (const [zoom, ppm, cel, expected] of [
    [.9, .57, false, false], [.93, .59, false, true], [.81, .55, false, true],
    [.89, .56, true, false], [.86, .57, false, true], [.8, .54, false, false],
  ]) {
    updateDetailVisibility(state, ped, signs, zoom, ppm, cel);
    assert.equal(ped.visible, expected);
    assert.equal(signs.visible, expected);
  }
  assert.deepEqual([.61,.59,.61,.65,.6,.66,.61].map(z => overview = overviewVisible(overview,z)),
    [false,true,true,true,true,false,false]);
});

test('history cuts once per discontinuity, never for a small move across wrapped yaw', () => {
  const jit = {}, pose = {x:0,z:0,yaw:0,zoom:1,proj:0};
  const render = (cel=false, overview=false) => {
    const cut = historyCut(jit,pose,cel,overview);
    jit.had = true;
    jit.yaw = pose.yaw;
    return cut;
  };
  assert.ok(render());
  Object.assign(pose,{x:2,zoom:1.04,yaw:2*Math.PI-.01});
  assert.equal(render(),false);
  for (const change of [{zoom:4},{zoom:.55},{proj:1},{yaw:.8},{x:-1955},{z:4551}]) {
    Object.assign(pose,change);
    assert.ok(render());
    assert.equal(render(),false);
  }
  assert.ok(render(false,true));
  assert.ok(render(true,true));
  assert.equal(render(true,true),false);
  assert.ok(render(false,true));
});

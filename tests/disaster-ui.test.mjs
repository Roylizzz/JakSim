import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createResourceRegistry } from '../src/core/resource-registry.js';
import { PROFILES } from '../src/disaster/meteor.js';
import { createDisasterUI } from '../src/disaster/ui.js';
import { bindHudPanels } from '../src/ui/hud-panels.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

class Control extends EventTarget {
  attrs = new Map();
  classes = new Set();
  classList = {
    add: key => this.classes.add(key),
    remove: key => this.classes.delete(key),
    toggle: (key, on) => on ? this.classes.add(key) : this.classes.delete(key),
  };
  style = { setProperty: (key, value) => this.attrs.set(key, value) };
  setAttribute(key, value) { this.attrs.set(key, value); }
  focus() { document.activeElement = this; }
  contains(target) { return target === this || this.children?.includes(target); }
  click() { if (!this.disabled) this.dispatchEvent(new Event('click')); }
}

function fixture(t) {
  const nodes = new Map();
  for (const [, id, attrs] of html.matchAll(/\sid="([^"]+)"([^>]*)>/g)) {
    nodes.set(`#${id}`, Object.assign(new Control(), { id, hidden: attrs.includes('hidden') }));
  }
  const $ = key => nodes.get(key);
  const choices = [...html.matchAll(/<button data-size="([^"]+)"/g)].map(([, size]) => {
    const reach = new Control();
    return Object.assign(new Control(), { dataset: { size }, querySelector: key => key === '.reach' && reach });
  });
  const panel = $('#disaster-panel'), launch = $('#disaster-launch');
  panel.children = [...choices, launch];
  $('#disaster-sizes').querySelectorAll = selector => selector === '[data-size]' && choices;
  globalThis.window = new EventTarget();
  globalThis.document = { body: new Control() };
  globalThis.innerWidth = 800;
  globalThis.innerHeight = 600;
  const cam = new THREE.OrthographicCamera(-400, 400, 300, -300, 1, 2000);
  cam.position.set(0, 1000, 0);
  cam.up.set(0, 0, -1);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld();
  const picks = [], launches = [], sheets = [], pulses = [];
  const ctx = {
    $, canvas: $('#gl'), MOUSE: {}, scene: new THREE.Scene(), state: { cam },
    resources: createResourceRegistry(), unpin() {}, toLL: (x, z) => [x / 100, z / 100],
    revealHudSheet(sheet, button) {
      sheets.push(sheet);
      if (button) pulses.push(button);
    },
  };
  const sim = {
    profiles: PROFILES, prepare: async () => true, projectiles: [],
    pick(x, y) {
      picks.push([x, y]);
      return x === 0 ? null : { x: x - 400, y: 129, z: y - 300, fid: 7 };
    },
    launch(size, target) { launches.push([size, target]); return true; },
    reset() { sim.resetCalled = true; ui.reset(); },
  };
  bindHudPanels(ctx, { collapsed: false, saveFold() {}, isTyping: () => false });
  const ui = createDisasterUI(ctx, sim);
  t.after(() => {
    ctx.resources.disposeAll();
    for (const key of ['window', 'document', 'innerWidth', 'innerHeight']) delete globalThis[key];
  });
  function key(key, shiftKey = false) {
    const event = Object.assign(new Event('keydown', { cancelable: true }), { key, shiftKey });
    Object.defineProperty(event, 'target', { value: document.activeElement });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  }
  function open() {
    $('#disaster-btn').click();
    $('#disaster-meteor').click();
  }
  return { $, cam, ctx, key, choices, sim, picks, launches, sheets, pulses, panel, launch, ui, open };
}

test('Disasters uses the existing dock slot, previews every profile on the picked roof, then submits only a pinned point', async t => {
  const { $, cam, ctx, choices, picks, launches, sheets, pulses, panel, launch, ui, open } = fixture(t);
  const root = ctx.scene.getObjectByName('disaster-target');
  assert.ok(root.userData.dyn && !root.visible);
  open();
  await Promise.resolve();
  assert.deepEqual(sheets, [panel, panel]);
  assert.deepEqual(choices.map(b => b.dataset.size), Object.keys(PROFILES));
  for (const b of choices) {
    b.click();
    assert.equal(sheets.at(-1), panel);
    assert.equal(pulses.at(-1), b);
    const p = PROFILES[b.dataset.size];
    assert.equal(b.querySelector('.reach').textContent, `${p.reach} m`);
    assert.ok(root.visible);
    assert.equal(root.children[0].scale.x, p.reach);
    assert.equal(root.children[0].material.uniforms.crater.value, p.crater / p.reach);
    assert.ok(root.children.every(m => !m.material.depthTest && !m.material.depthWrite));
    assert.equal(launch.disabled, true);
  }
  const move = (x, buttons = 0) => ctx.canvas.dispatchEvent(Object.assign(new Event('pointermove'), {
    clientX: x, clientY: 230, pointerType: 'mouse', buttons,
  }));
  move(210);
  move(220);
  ui.render(.5);
  move(230, 1);
  ui.render(0);
  assert.deepEqual(picks, [[400, 300], [220, 230]]);
  cam.position.x++;
  cam.updateMatrixWorld();
  ui.render(.5);
  assert.equal(picks.length, 3);
  ctx.disasterTap(320, 125);
  move(450);
  cam.position.x++;
  cam.updateMatrixWorld();
  ui.render(0);
  assert.deepEqual(root.position.toArray(), [-80, 129, -175]);
  assert.equal(document.activeElement, launch);
  launch.click();
  launch.click();
  assert.deepEqual(launches, [['raksasa', { x: -80, y: 129, z: -175, fid: 7 }]]);
  assert.ok(!ctx.disasterTap && !root.visible);
  $('#disaster-reset').click();
  assert.ok(panel.hidden && !$('#dock').classes.has('disaster-open'));
});

test('Only the active preparation can arm Launch; a miss or rejected launch is recoverable', async t => {
  const { $, ctx, sim, choices, key, launch, open } = fixture(t);
  const queue = [];
  sim.prepare = () => new Promise((resolve, reject) => queue.push({ resolve, reject }));
  open();
  choices[0].click();
  ctx.disasterTap(121, 240);
  assert.ok(key('Escape'));
  assert.equal(document.activeElement, $('#disaster-btn'));
  open();
  choices[1].click();
  ctx.disasterTap(201, 240);
  queue[0].resolve();
  await Promise.resolve();
  assert.equal(launch.disabled, true);
  queue[1].reject(new Error('offline'));
  await Promise.resolve();
  assert.match($('#disaster-status').textContent, /retry/);
  $('#disaster-cancel').click();
  open();
  choices[2].click();
  queue[2].resolve();
  await Promise.resolve();
  ctx.disasterTap(0, 240);
  assert.ok(launch.disabled && !ctx.scene.children[0].visible);
  assert.ok(key('ArrowRight'));
  assert.equal(launch.disabled, false);
  sim.launch = () => false;
  launch.click();
  assert.match($('#disaster-status').textContent, /unavailable/);
  $('#disaster-reset').click();
  assert.ok(sim.resetCalled && !ctx.disasterTap);
});

test('Arrow placement supports fine adjustment; fold, hide, reset and disposal release the camera', async t => {
  const { $, ctx, sim, choices, key, panel, picks, ui, open } = fixture(t);
  open();
  await Promise.resolve();
  choices[0].focus();
  choices[0].click();
  assert.ok(key('ArrowLeft'));
  assert.ok(key('ArrowDown', true));
  const [x, y] = picks.at(-1);
  assert.ok(Math.abs(x - 388) < .001 && Math.abs(y - 301) < .001);
  key('m');
  assert.ok(panel.hidden && !ctx.disasterTap && $('#dockMore').inert);
  key('m');
  open();
  choices[2].click();
  key('u');
  assert.ok(panel.hidden && !ctx.disasterTap && $('#dock').inert);
  key('u');
  open();
  sim.reset();
  assert.ok(panel.hidden);
  open();
  choices[0].click();
  ui.dispose();
  await Promise.resolve();
  $('#disaster-btn').click();
  assert.ok(panel.hidden && !ctx.closeDisasters && !ctx.disasterTap);
  assert.equal(ctx.scene.children.length, 0);
  assert.equal(ctx.resources.getScope('disaster-ui'), null);
});

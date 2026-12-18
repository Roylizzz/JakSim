import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createResourceRegistry } from '../src/core/resource-registry.js';
import { DISASTERS } from '../src/disaster/simulation.js';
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
  getAttribute(key) { return this.attrs.get(key) ?? null; }
  contains(target) { return target === this || this.children?.includes(target); }
  click() { if (!this.disabled) this.dispatchEvent(new Event('click')); }
}

function fixture(t) {
  const nodes = new Map();
  for (const [, id, attrs] of html.matchAll(/\sid="([^"]+)"([^>]*)>/g)) {
    const fam = attrs.match(/data-family="([^"]+)"/)?.[1];
    nodes.set(`#${id}`, Object.assign(new Control(), { id, dataset: fam ? { family: fam } : {}, hidden: attrs.includes('hidden') }));
  }
  const $ = key => nodes.get(key);
  const choices = [...html.matchAll(/<button type="button" data-size="([^"]+)" aria-label="([^"]+)"/g)]
    .map(([, size, label]) => {
      const diameter = new Control();
      const b = Object.assign(new Control(), { dataset: { size }, label,
        querySelector: selector => selector === '.meteor-diameter' ? diameter : null });
      b.setAttribute('aria-label', label);
      return b;
    });
  const dock = $('#dock'), panel = $('#disaster-panel'), dockMore = $('#dockMore');
  panel.children = [...choices, $('#disaster-meteor'), $('#disaster-nuclear'), $('#disaster-quake')];
  dock.getBoundingClientRect = () => ({ left: 16, top: 380, right: 332, bottom: 580, width: 316, height: 200 });
  dockMore.getBoundingClientRect = () => ({ left: 26, top: 432, right: 322, bottom: 570, width: 296, height: 138 });
  panel.getBoundingClientRect = () => ({ left: 26, top: 439, right: 322, bottom: 570, width: 296, height: 131 });
  $('#disaster-sizes').getBoundingClientRect = () => ({ left: 26, top: 496, right: 322, bottom: 556, width: 296, height: 60 });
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
  const picks = [], launches = [], sheets = [], pulses = [], origins = [], sheetOpts = [];
  const ctx = {
    $, canvas: $('#gl'), MOUSE: {}, scene: new THREE.Scene(), state: { cam },
    resources: createResourceRegistry(), unpin() {}, toLL: (x, z) => [x / 100, z / 100],
    revealHudSheet(sheet, button, point, _outgoing, opts) {
      sheets.push(sheet);
      sheetOpts.push(opts ?? null);
      if (button) { pulses.push(button); origins.push(point); }
    },
  };
  const sim = {
    profiles: DISASTERS, prepare: async () => true, projectiles: [],
    pick(x, y) {
      picks.push([x, y]);
      return x === 0 ? null : { x: x - 400, y: 129, z: y - 300, fid: 7 };
    },
    launch(size, target) { launches.push([size, target]); return true; },
    reset(opt) { sim.resetCalled = true; if (opt?.keepOpen) ui.onCityReset(); else ui.reset(); },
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
  }
  return { $, cam, ctx, key, choices, sim, picks, launches, sheets, sheetOpts, pulses, origins, panel, ui, open };
}

test('Disasters switches ONLY the dock body via clipTop liquid shader, keeping dock clock/slider/expand intact, previews profiles, and launches on tap', async t => {
  const { $, cam, ctx, choices: all, picks, launches, sheets, sheetOpts, pulses, panel, ui, open } = fixture(t);
  const dock = $('#dock'), dockCity = $('#dockCity');
  const root = ctx.scene.getObjectByName('disaster-target');
  assert.ok(root.userData.dyn && !root.visible);
  open();
  await Promise.resolve();
  assert.deepEqual(sheets, [dock], 'liquid reveal must target unified #dock, not a separate floating panel');
  assert.ok(sheetOpts[0].clipTop >= 40, 'City -> Disaster switch must preserve #timecard & #dockTog above clipTop');
  assert.equal(dockCity.hidden, true);
  assert.equal(panel.hidden, false);
  const choices = all.filter(b => !b.hidden);
  assert.deepEqual(choices.map(b => b.dataset.size), Object.keys(PROFILES));
  assert.deepEqual(choices.map(b => b.label), ['Pequeño', 'Grande', 'Gigante']);
  for (const b of choices) {
    const oldPulseCount = pulses.length;
    b.click();
    assert.equal(sheets.at(-1), dock);
    assert.equal(pulses.at(-1), b);
    assert.equal(pulses.length, oldPulseCount + 1);
    b.click();
    assert.equal(pulses.length, oldPulseCount + 2, 'each deliberate click replays the glass pulse');
    const p = PROFILES[b.dataset.size];
    assert.equal(b.querySelector('.meteor-diameter').textContent, '⌀ ' + (2 * p.radius) + ' m');
    assert.match(b.getAttribute('aria-label'), /metros de diámetro/);
    assert.ok(root.visible);
    assert.equal(root.children[0].scale.x, p.reach);
    assert.equal(root.children[0].material.uniforms.crater.value, p.crater / p.reach);
    assert.ok(root.children.every(m => !m.material.depthTest && !m.material.depthWrite));
    assert.equal(launches.length, 0);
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
  for (const id of ['#disaster-launch', '#disaster-move', '#disaster-search']) assert.equal($(id), undefined);
  assert.ok(panel.hidden && !dockCity.hidden);
  assert.ok(sheetOpts.at(-1).clipTop >= 40, 'Disaster -> City return must also stay body-only below #timecard');
  assert.deepEqual(launches, [['raksasa', { x: -80, y: 129, z: -175, fid: 7 }]]);
  assert.ok(!ctx.disasterTap && !root.visible);
  $('#disaster-reset').click();
  assert.ok(panel.hidden && !$('#dock').classes.has('disaster-open'));
});

test('Only the active preparation can arm Launch; a miss or rejected launch is recoverable', async t => {
  const { $, ctx, sim, choices, key, launches, panel, open } = fixture(t);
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
  assert.equal(launches.length, 0);
  queue[1].reject(new Error('offline'));
  await Promise.resolve();
  assert.match($('#disaster-status').textContent, /reintentar/);
  $('#disaster-cancel').click();
  open();
  choices[2].click();
  queue[2].resolve();
  await Promise.resolve();
  ctx.disasterTap(0, 240);
  assert.ok(!launches.length && !ctx.scene.children[0].visible);
  assert.ok(key('ArrowRight'));
  assert.equal(launches.length, 0);
  sim.launch = () => false;
  assert.ok(key('Enter'));
  assert.match($('#disaster-status').textContent, /no disponible/);
  $('#disaster-reset').click();
  assert.ok(sim.resetCalled && !panel.hidden && $('#dock').classes.has('disaster-open'), 'reset button keeps disaster panel open instead of returning to main menu');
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
  assert.ok(!panel.hidden && !ctx.disasterTap && $('#dockMore').inert, 'folding dock suspends aiming cleanly while preserving Disaster pane on expand');
  key('m');
  assert.ok(!panel.hidden && !!ctx.disasterTap && !$('#dockMore').inert, 'expanding dock restores Disaster pane and resumes aiming');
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

test('Meteor queues a single arbitrary tap during load and yields camera control', async t => {
  const { ctx, sim, launches, panel, open, ui } = fixture(t);
  ctx.CAM = { goal: { x: 0, z: 0, zoom: 2, yaw: .5, proj: 0 } };
  ctx.CFG = { frustumH: 900, zoom: { min: .18, max: 36 } };
  sim.time = 0;
  sim.ledger = { launches };
  open();
  ctx.disasterTap(273.25, 455.5);
  assert.equal(launches.length, 0);
  await Promise.resolve();
  assert.deepEqual(launches, [['kecil', { x: -126.75, y: 129, z: 155.5, fid: 7 }]]);
  assert.ok(panel.hidden && !ctx.disasterTap);
  const g = ctx.CAM.goal, wide = g.zoom;
  assert.equal(g.x, -126.75);
  sim.time = 2;
  ui.render();
  assert.ok(g.zoom > wide);
  g.zoom = 4;
  ui.render();
  assert.equal(g.zoom, 4);
});

test('approach framing follows the launch offset, yields on zoom and respects mute', async t => {
  const { $, ctx, sim, launches, open, ui } = fixture(t);
  ctx.audio = { muted: true };
  ctx.CAM = { goal: { x: 0, z: 0, zoom: 2, yaw: .5, proj: 0 } };
  ctx.CFG = { frustumH: 900, zoom: { min: .18, max: 36 } };
  sim.ledger = { launches };
  sim.time = 0;
  open();
  await Promise.resolve();
  assert.match($('#disaster-status').textContent, /Audio de la ciudad apagado/);
  ctx.CFG.pitch = Math.atan(1 / Math.SQRT2);
  sim.projectiles.push({x:500,y:1340,z:-200});
  ctx.disasterTap(400,300);
  ui.render();
  const g = ctx.CAM.goal;
  // Closer than the old 2.6 km establishing shot, yet the body stays in frame:
  // the follow keeps 58% of its projected offset, inside half the view height.
  const height = ctx.CFG.frustumH / g.zoom;
  assert.ok(g.x < 0 && g.z < -700 && g.zoom > .45 && g.zoom < .8, `zoom ${g.zoom}`);
  assert.ok(.58 * 1340 * Math.cos(ctx.CFG.pitch) < height / 2);
  g.zoom = 2.35;
  const expected = { ...g };
  sim.time = 2.3;
  ui.render();
  assert.deepEqual(g, expected);
  assert.equal(ctx.audio.muted, true);
});


test('pointer pulses originate at the click; keyboard uses the button center', async t => {
  const { choices, origins, open, launches } = fixture(t);
  open();
  await Promise.resolve();
  choices[1].dispatchEvent(Object.assign(new Event('click'), { detail: 1, clientX: 79, clientY: 612 }));
  assert.deepEqual(origins.at(-1), { x: 79, y: 612 });
  choices[2].click();
  assert.equal(origins.at(-1), null);
  assert.equal(launches.length, 0);
});

test('Persistent disaster tray switches directly between families via body-only liquid shader without a Back maze', async t => {
  const { $, ctx, choices, launches, sheetOpts } = fixture(t);
  $('#disaster-btn').click();
  await Promise.resolve();
  const visible = () => choices.filter(b => !b.hidden).map(b => b.dataset.size);
  assert.deepEqual(visible(), Object.keys(PROFILES));
  // All family icons remain visible simultaneously in the persistent category rail.
  assert.ok(!$('#disaster-meteor').hidden && !$('#disaster-nuclear').hidden && !$('#disaster-quake').hidden);
  $('#disaster-nuclear').click();
  assert.deepEqual(visible(), ['localized', 'regional']);
  assert.ok(sheetOpts.at(-1).clipTop > 100, 'category switch animates ONLY the variant items below family tabs and #timecard');
  assert.equal(sheetOpts.at(-1).dir, 1, 'moving right sweeps left-to-right');
  $('#disaster-meteor').click();
  assert.deepEqual(visible(), Object.keys(PROFILES));
  assert.equal(sheetOpts.at(-1).dir, -1, 'moving left sweeps right-to-left');
  // Rapid switching between families never leaks choices or gets stuck.
  $('#disaster-quake').click();
  $('#disaster-nuclear').click();
  assert.deepEqual(visible(), ['localized', 'regional']);
  choices.find(b => b.dataset.size === 'regional').click();
  ctx.disasterTap(300, 200);
  assert.deepEqual(launches, [['regional', { x: -100, y: 129, z: -100, fid: 7 }]]);
});

test('Earthquake tab lists its three sources directly and preserves the user camera', async t => {
  const { $, ctx, choices, launches } = fixture(t);
  $('#disaster-btn').click();
  $('#disaster-quake').click();
  await Promise.resolve();
  const visible = () => choices.filter(b => !b.hidden).map(b => b.dataset.size);
  assert.deepEqual(visible(), ['crustal', 'megathrust', 'intraslab']);
  assert.equal($('#disaster-quake').getAttribute('aria-selected'), 'true');
  assert.equal($('#disaster-quake').getAttribute('aria-expanded'), 'true');
  $('#disaster-nuclear').click();
  assert.deepEqual(visible(), ['localized', 'regional']);
  $('#disaster-quake').click();
  ctx.CAM = { goal: { x: 12, z: 17, zoom: 3.7 } };
  choices.find(b => b.dataset.size === 'megathrust').click();
  ctx.disasterTap(300, 200);
  assert.equal(launches.at(-1)[0], 'megathrust');
  assert.deepEqual(ctx.CAM.goal, { x: 12, z: 17, zoom: 3.7 });
});

test('Nuclear trigger pulls camera back wide enough for the full shock dome and never zooms in closer', async t => {
  const { $, ctx, choices } = fixture(t);
  ctx.CFG = { frustumH: 900, zoom: { min: .18, max: 36 } };
  ctx.CAM = { goal: { x: 0, z: 0, zoom: 2.2 } };
  $('#disaster-btn').click();
  $('#disaster-nuclear').click();
  await Promise.resolve();
  choices.find(b => b.dataset.size === 'localized').click();
  ctx.disasterTap(300, 200);
  assert.ok(ctx.CAM.goal.zoom <= .46, `localized nuclear should frame wide (zoom ${ctx.CAM.goal.zoom.toFixed(3)})`);
  // If already zoomed out wider than targetZoom, launching nuclear must NOT shove the camera closer.
  ctx.CAM.goal.zoom = .22;
  $('#disaster-btn').click();
  $('#disaster-nuclear').click();
  await Promise.resolve();
  choices.find(b => b.dataset.size === 'localized').click();
  ctx.disasterTap(300, 200);
  assert.equal(ctx.CAM.goal.zoom, .22, 'never zoom in closer when user is already overlooking wide');
});

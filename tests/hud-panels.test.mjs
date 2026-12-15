import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createResourceRegistry } from '../src/core/resource-registry.js';
import { advanceFoldMs, createLiquidReveal, panelCrop } from '../src/ui/liquid-reveal.js';
import { bindHudPanels, bindSegments } from '../src/ui/hud-panels.js';

class Control extends EventTarget {
  attrs = new Map();
  classes = new Set();
  style = { setProperty: (name, value) => this.attrs.set(name, String(value)) };
  classList = {
    toggle: (name, on = !this.classes.has(name)) => {
      if (on) this.classes.add(name);
      else this.classes.delete(name);
      return on;
    },
    remove: name => this.classes.delete(name),
  };
  setAttribute(name, value) { this.attrs.set(name, value); }
  getAttribute(name) { return this.attrs.get(name); }
  removeAttribute(name) { this.attrs.delete(name); }
  click() { this.dispatchEvent(new Event('click')); }
  contains(node) { return node === this; }
  focus() { document.activeElement = this; }
}

function setup(t, collapsed) {
  const elements = new Map();
  const $ = key => {
    if (!elements.has(key)) elements.set(key, new Control());
    return elements.get(key);
  };
  const ctx = { $, resources: createResourceRegistry() };
  const saved = [];
  globalThis.window = new EventTarget();
  globalThis.document = { body: new Control() };
  t.after(() => {
    ctx.resources.disposeAll();
    Reflect.deleteProperty(globalThis, 'window');
    Reflect.deleteProperty(globalThis, 'document');
  });
  const key = (key, opts) => window.dispatchEvent(Object.assign(new Event('keydown'), {key}, opts));
  bindHudPanels(ctx, { collapsed, saveFold: on => saved.push(on), isTyping: () => false });
  return { $, ctx, saved, key };
}

test('Rapid reversals restore focus, fold state and keyboard access', t => {
  const { $, ctx, saved, key } = setup(t, true);
  const more = $('#dockMore'), fold = $('#dockTog'), hud = $('#hudTog');
  assert.equal(more.inert, true);
  assert.equal(fold.getAttribute('aria-label'), 'Expand menu');
  assert.deepEqual(saved, []);
  for (const opts of [{repeat:true}, {ctrlKey:true}, {metaKey:true}, {altKey:true}]) key('m', opts);
  fold.click();
  assert.equal(fold.getAttribute('aria-label'), 'Collapse menu');
  more.focus();
  key('M');
  assert.equal(document.activeElement, fold);
  assert.equal(fold.getAttribute('aria-expanded'), 'false');
  $('#dock').focus();
  key('U');
  assert.equal(document.activeElement, hud);
  key('m');
  assert.equal($('#dock').inert, true);
  assert.equal($('#mini').inert, true);
  assert.equal(hud.getAttribute('aria-label'), 'Show HUD');
  hud.click();
  assert.equal($('#dock').inert, false);
  assert.equal(hud.getAttribute('aria-label'), 'Hide HUD');
  assert.equal(more.inert, true);
  for (let i = 0; i < 21; i++) key('m');
  assert.equal(more.inert, false);
  assert.equal(fold.getAttribute('aria-expanded'), 'true');
  assert.equal(saved.length, 23);
  ctx.resources.disposeScope('hud-panels');
  key('m');
  fold.click();
  assert.equal(saved.length, 23);
});

test('Segment indicator follows selection without reading layout or replaying the initial choice', t => {
  const { $, ctx } = setup(t, false);
  const group = $('#daym'), buttons = [0, 1, 2].map(i => {
    const b = new Control();
    b.dataset = { v: String(i) };
    b.setAttribute('aria-pressed', String(i === 1));
    return b;
  });
  group.querySelectorAll = () => buttons;
  const picks = [];
  bindSegments(ctx, '#daym', v => picks.push(v));
  assert.equal(group.attrs.get('--choice'), '1');
  assert.equal(group.attrs.get('--choices'), '3');
  buttons[2].click();
  buttons[0].click();
  assert.deepEqual(picks, [2, 0]);
  assert.equal(group.attrs.get('--choice'), '0');
  assert.deepEqual(buttons.map(b => b.getAttribute('aria-pressed')), ['true', 'false', 'false']);
});


test('the lens captures city outside the panel, within viewport and capped at high DPR',()=>{
  const rect={left:24,right:340,top:580,bottom:776};
  const normal=panelCrop(rect,1,1280,800);
  assert.ok(normal && normal.top >= 100 && normal.w > rect.right-rect.left);
  for(const dpr of [1,1.5,2,3]) {
    const box=panelCrop(rect,dpr,1280*dpr,800*dpr);
    assert.ok(box && box.w*box.h<=1048576);
    assert.ok(box.x>=0 && box.y>=0 && box.x+box.w<=1280*dpr && box.y+box.h<=800*dpr);
  }
});

test('a cold renderer cannot spend the whole fold on a single frame',()=>{
  for (const duration of [750,820]) {
    let elapsed=0;
    const samples=[];
    for (const delta of [0,1100,16,84,100,100,100,100,100,100,100]) {
      elapsed=advanceFoldMs(elapsed,delta);
      samples.push(Math.min(1,elapsed/duration));
    }
    assert.equal(samples[1],100/duration);
    assert.equal(samples[2],116/duration); // no catch-up from dropped time
    assert.ok(samples.some(t=>t>.4 && t<.6));
    assert.equal(samples.at(-1),1);
  }
});

test('HUD labels start in English across the header, compass, dock, and map', () => {
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  assert.match(html, /<html lang="en"/);
  assert.match(html, /id="here"><span>AREA<\/span><b id="hereT">Gambir<\/b>/);
  assert.match(html, /id="coords"><span>CURSOR<\/span>/);
  assert.match(html, /id="scale"><span class="lbl">Scale<\/span>/);
  assert.match(html, /id="compass" aria-label="Reset view to north"/);
  assert.match(html, /id="wx" role="group" aria-label="Weather"/);
  assert.match(html, /id="daym" role="group" aria-label="Jakarta city schedules"/);
  assert.match(html, /<span>Map<\/span><span>N ↑<\/span>/);
});


test('Meteor sheet stays live during capture; cancelling a stale capture cannot hide it', async t => {
  const nodes = Array.from({length: 3}, () => new Control());
  const [dock, minimap, panel] = nodes;
  dock.querySelector = () => null;
  Object.assign(panel, {
    id: 'disaster-panel', offsetWidth: 230,
    getBoundingClientRect: () => ({ left: 10, top: 100, right: 240, bottom: 220, width: 230, height: 120 }),
    cloneNode: () => ({
      classList: { contains: () => false, remove() {} },
      removeAttribute() {}, querySelector: () => null, querySelectorAll: () => [],
      prepend() {},
    }),
    querySelector: () => null, querySelectorAll: () => [],
  });
  const canvas = Object.assign(new EventTarget(), { width: 320, height: 240 });
  let finishCapture;
  globalThis.window = new EventTarget();
  globalThis.document = Object.assign(new EventTarget(), {
    hidden: false, styleSheets: [], body: new Control(),
    createElement: () => ({ getContext: () => ({ drawImage() {} }) }),
  });
  globalThis.matchMedia = () => Object.assign(new EventTarget(), { matches: false });
  globalThis.XMLSerializer = class { serializeToString() { return '<section/>'; } };
  globalThis.Image = class { decode() { return new Promise(resolve => { finishCapture = resolve; }); } };
  const resources = createResourceRegistry();
  t.after(() => {
    resources.disposeAll();
    for (const key of ['window', 'document', 'matchMedia', 'XMLSerializer', 'Image']) delete globalThis[key];
  });
  const ctx = { renderer: { isWebGLRenderer: true, domElement: canvas, getContext: () => ({ isContextLost: () => false }), getPixelRatio: () => 1 } };
  createLiquidReveal(ctx, resources.createScope('hud-test'), dock, minimap, false);
  ctx.revealHudSheet(panel, new Control());
  assert.equal(typeof finishCapture, 'function');
  assert.ok(!panel.classes.has('liquid-sheet'), 'do not hide before a successful draw');
  ctx.revealHudSheet(null);
  finishCapture();
  await new Promise(setImmediate);
  assert.ok(!panel.classes.has('liquid-sheet'));
  assert.equal(ctx.renderHudLiquid, undefined);
});

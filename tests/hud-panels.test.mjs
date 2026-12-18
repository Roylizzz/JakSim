import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createResourceRegistry } from '../src/core/resource-registry.js';
import { advanceFoldMs, createLiquidReveal, panelCrop } from '../src/ui/liquid-reveal.js';
import { bindHudPanels, bindSegments } from '../src/ui/hud-panels.js';
import {
  JAKARTA_SCHEDULE_MODES,
  buildTrackSvgPaths,
  computeAdaptiveLegs,
  computeCurveGeometry,
  createCurveSelector,
  curveCrop,
  evaluateCurveLayout,
  resolveScheduleIndex,
} from '../src/ui/curve-selector.js';

class Control extends EventTarget {
  attrs = new Map();
  classes = new Set();
  style = { setProperty: (name, value) => this.attrs.set(name, String(value)) };
  classList = {
    add: (...names) => { for (const n of names) this.classes.add(n); },
    toggle: (name, on = !this.classes.has(name)) => {
      if (on) this.classes.add(name);
      else this.classes.delete(name);
      return on;
    },
    remove: (...names) => { for (const n of names) this.classes.delete(n); },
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
  assert.equal(fold.getAttribute('aria-label'), 'Expandir menú');
  assert.deepEqual(saved, []);
  for (const opts of [{repeat:true}, {ctrlKey:true}, {metaKey:true}, {altKey:true}]) key('m', opts);
  fold.click();
  assert.equal(fold.getAttribute('aria-label'), 'Contraer menú');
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
  assert.equal(hud.getAttribute('aria-label'), 'Mostrar HUD');
  hud.click();
  assert.equal($('#dock').inert, false);
  assert.equal(hud.getAttribute('aria-label'), 'Ocultar HUD');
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

test('HUD labels start in Spanish across the header, compass, dock, and map', () => {
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  assert.match(html, /<html lang="es"/);
  assert.match(html, /id="here"><span>ZONA<\/span><b id="hereT">Gambir<\/b>/);
  assert.match(html, /id="coords"><span>CURSOR<\/span>/);
  assert.match(html, /id="scale"><span class="lbl">Escala<\/span>/);
  assert.match(html, /id="compass" aria-label="Restablecer la vista al norte"/);
  assert.match(html, /id="wx" role="group" aria-label="Clima"/);
  assert.match(html, /id="schedBtn"[^>]*aria-label="Horario y eventos de la ciudad de Jakarta"/);
  assert.match(html, /id="schedCurve"[^>]*role="listbox"/);
  assert.match(html, /id="dockMore"[\s\S]*id="dockCity"[\s\S]*id="disaster-panel"/);
  assert.match(html, /<span>Mapa<\/span><span>N ↑<\/span>/);
  assert.match(html, /modified by royliz/);
});

test('Slim 34px concentric floating vernier curve hugs #dock top-right corner with 10px gap, curved SVG spine, and mobile bar fallback', () => {
  assert.equal(JAKARTA_SCHEDULE_MODES.length, 7);
  assert.equal(resolveScheduleIndex(1, 'none'), 1);
  assert.equal(resolveScheduleIndex(0, 'ramadan'), 3);
  assert.equal(resolveScheduleIndex(2, 'sat_nightlife'), 6);

  const dockDesktop = { left: 24, top: 680, right: 340, bottom: 876, width: 316, height: 196 };
  const btnDesktop = { left: 34, top: 764, right: 330, bottom: 792, width: 296, height: 28 };
  const gDesk = computeCurveGeometry(dockDesktop, btnDesktop, 1440, 900);
  assert.equal(gDesk.barMode, false);
  assert.equal(gDesk.halfW * 2, 34, 'ribbon must remain ultra-slim 34px');
  assert.equal(gDesk.gap, 10, 'concentric floating air gap must stay 10px (zero sticking neck)');
  // Exact Euclidean check: inner arc radius R - halfW = 24px clears #dockTog 14px corner by exact 10px!
  assert.equal(gDesk.R - gDesk.halfW, 24);
  assert.ok(gDesk.bounds.right - dockDesktop.right <= 54, 'protrusion right of #dock stays ultra-compact (~44px)');
  assert.ok(dockDesktop.top - gDesk.bounds.top <= 54, 'protrusion above #dock stays ultra-compact (~44px)');

  const paths = buildTrackSvgPaths(gDesk, 1);
  assert.match(paths.dSpine, /^M .* A 41 41 0 0 1 /, 'curved SVG textPath spine must follow exact R=41 concentric arc');
  assert.match(paths.dClip, /A 58 58 0 0 1 .* A 24 24 0 0 0 /, 'clipPath must match outer R=58 and inner R=24 concentric walls');

  const slots = evaluateCurveLayout(JAKARTA_SCHEDULE_MODES.length, 3, gDesk, 1);
  const visible = slots.filter(s => s.visible);
  assert.ok(visible.length >= 3 && visible.length <= 6, `expected 3..6 visible curved slots, got ${visible.length}`);
  assert.ok(slots[3].focused && slots[3].opacity > 0.95);
  assert.ok(slots[3].startOffsetPct > 35 && slots[3].startOffsetPct < 65, 'active item sits right on the -45 deg corner apex');

  // Adaptive leg length: empty side retracts tightly when scrolling to start (0) or end (N-1),
  // while the populated side stays full length and keeps its neighboring items visible!
  const legsStart = computeAdaptiveLegs(0, JAKARTA_SCHEDULE_MODES.length, gDesk);
  const legsMid = computeAdaptiveLegs(3, JAKARTA_SCHEDULE_MODES.length, gDesk);
  const legsEnd = computeAdaptiveLegs(JAKARTA_SCHEDULE_MODES.length - 1, JAKARTA_SCHEDULE_MODES.length, gDesk);
  assert.ok(legsStart.legTop <= 16 && legsStart.legRight >= gDesk.legRight - 1, 'at Weekday (0), empty top leg retracts while right leg stays full');
  assert.ok(legsEnd.legRight <= 16 && legsEnd.legTop >= gDesk.legTop - 1, 'at Sat Night (last), empty right leg retracts while top leg stays full');
  assert.ok(legsMid.legTop >= gDesk.legTop - 1 && legsMid.legRight >= gDesk.legRight - 1, 'in the middle, both legs stay extended');
  const slotsStart = evaluateCurveLayout(JAKARTA_SCHEDULE_MODES.length, 0, gDesk, 1, legsStart);
  assert.ok(slotsStart[0].focused && slotsStart[1].visible && slotsStart[1].opacity > 0.65, 'asymmetric span preserves Friday visibility when top leg is retracted');

  for (const dpr of [1, 1.5, 2, 3]) {
    const box = curveCrop(gDesk.bounds, dpr, 1440 * dpr, 900 * dpr);
    assert.ok(box && box.w * box.h <= 768 * 768);
    assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.w <= 1440 * dpr && box.y + box.h <= 900 * dpr);
  }

  // Narrow mobile viewport pivots to a 34px floating horizontal vernier bar 10px above #dock
  const dockMobile = { left: 12, top: 610, right: 378, bottom: 806, width: 366, height: 196 };
  const gMob = computeCurveGeometry(dockMobile, null, 390, 844);
  assert.equal(gMob.barMode, true, 'narrow viewport pivots cleanly to floating horizontal vernier bar above #dock');
  assert.ok(gMob.cy + gMob.halfW <= dockMobile.top - 9, 'mobile bar preserves floating gap above #dock');
});

test('A2-1 curve selector is strictly scroll-only (click ignored, wheel updates schedule, disposal cleans hooks)', t => {
  const mkEl = () => {
    const el = new Control();
    el.children = [];
    el.appendChild = (c) => { el.children.push(c); return c; };
    el.getBoundingClientRect = () => ({ left: 24, top: 680, right: 340, bottom: 876, width: 316, height: 196 });
    el.style = {};
    return el;
  };
  let hitRibbon = null;
  globalThis.window = new EventTarget();
  globalThis.innerWidth = 1440;
  globalThis.innerHeight = 900;
  globalThis.matchMedia = () => Object.assign(new EventTarget(), { matches: true });
  globalThis.document = Object.assign(new EventTarget(), {
    hidden: false,
    body: new Control(),
    createElementNS: (_ns, tag) => {
      const n = mkEl();
      n.tagName = tag;
      const origSet = n.setAttribute.bind(n);
      n.setAttribute = (k, v) => {
        origSet(k, v);
        if (k === 'class' && v === 'sched-hit-ribbon') hitRibbon = n;
      };
      return n;
    },
  });
  const resources = createResourceRegistry();
  t.after(() => {
    resources.disposeAll();
    for (const k of ['window', 'document', 'innerWidth', 'innerHeight', 'matchMedia']) delete globalThis[k];
  });
  const trigger = mkEl(), container = mkEl(), dock = mkEl();
  container.hidden = true;
  const picked = [];
  const ctx = { resources };
  const ctrl = createCurveSelector(ctx, { trigger, container, dock, onSelect: it => picked.push(it.id) });
  trigger.click();
  assert.equal(ctrl.isOpen(), true);
  assert.ok(hitRibbon, 'SVG hit ribbon must exist');
  // Clicking the ribbon must NOT select any schedule item.
  hitRibbon.dispatchEvent(new Event('click'));
  assert.deepEqual(picked, [], 'clicks on curved ribbon must be ignored (scroll-only)');
  // Scrolling wheel down advances from Friday (1) -> CFD (2) -> Ramadan (3).
  hitRibbon.dispatchEvent(Object.assign(new Event('wheel', { cancelable: true }), { deltaY: 100, deltaX: 0 }));
  hitRibbon.dispatchEvent(Object.assign(new Event('wheel', { cancelable: true }), { deltaY: 100, deltaX: 0 }));
  assert.deepEqual(picked, ['cfd', 'ramadan']);
  ctrl.dispose();
  assert.equal(ctx.renderHudCurve, undefined);
  assert.equal(ctx.closeScheduleCurve, undefined);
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

test('Body-only liquid reveal mounts synchronous GPU hold frame via .liquid-body without hiding live top strip', async t => {
  const mkNode = (id) => Object.assign(new Control(), {
    id, offsetWidth: 316,
    getBoundingClientRect: () => ({ left: 24, top: 680, right: 340, bottom: 876, width: 316, height: 196 }),
    cloneNode: () => ({
      classList: { contains: () => false, remove() {} },
      style: { removeProperty() {} },
      removeAttribute() {}, querySelector: () => null, querySelectorAll: () => [],
    }),
    querySelector: () => null, querySelectorAll: () => [],
  });
  const dock = mkNode('dock'), mini = mkNode('mini');
  const canvas = Object.assign(new EventTarget(), { width: 2880, height: 1800 });
  globalThis.window = new EventTarget();
  globalThis.document = Object.assign(new EventTarget(), {
    hidden: false, styleSheets: [], body: new Control(),
    createElement: () => ({ getContext: () => ({ drawImage() {} }) }),
  });
  globalThis.matchMedia = () => Object.assign(new EventTarget(), { matches: false });
  globalThis.XMLSerializer = class { serializeToString() { return '<div/>'; } };
  globalThis.Image = class { decode() { return new Promise(() => {}); } };
  const resources = createResourceRegistry();
  t.after(() => {
    resources.disposeAll();
    for (const k of ['window', 'document', 'matchMedia', 'XMLSerializer', 'Image']) delete globalThis[k];
  });
  const ctx = { renderer: { isWebGLRenderer: true, domElement: canvas, getContext: () => ({ isContextLost: () => false }), getPixelRatio: () => 2 } };
  createLiquidReveal(ctx, resources.createScope('hud-hold-test'), dock, mini, false);
  const fakeBmp = { width: 632, height: 392 };
  const outgoing = { rect: dock.getBoundingClientRect(), image: Promise.resolve(fakeBmp), syncBitmap: fakeBmp };
  ctx.revealHudSheet(dock, null, null, outgoing, { clipTop: 46, dir: 1, cacheKey: 'dis:meteor:kecil' });
  // Immediately (0 frames elapsed!) #dock must clip ONLY below 46px via .liquid-body and arm GPU hold!
  assert.ok(dock.classes.has('liquid-body'), 'body-only sweep must use .liquid-body so #timecard stays live DOM');
  assert.ok(!dock.classes.has('liquid-sheet'), 'body-only sweep must NOT opacity:0 the entire #dock');
  assert.equal(dock.attrs.get('--liquid-clip-y'), '46px');
  assert.equal(typeof ctx.renderHudLiquid, 'function', 'GPU hold frame must be armed synchronously on click');
  ctx.revealHudSheet(null);
  assert.ok(!dock.classes.has('liquid-body'));
});

test('Cold-cache body liquid reveal uses data:image/svg+xml (no canvas-tainting Blob URL) and never aborts on slow decode', async t => {
  const srcs = [];
  const mkNode = (id) => Object.assign(new Control(), {
    id, offsetWidth: 316,
    getBoundingClientRect: () => ({ left: 24, top: 680, right: 340, bottom: 876, width: 316, height: 196 }),
    cloneNode: () => ({
      classList: { contains: () => false, remove() {} },
      style: { removeProperty() {} },
      prepend() {},
      removeAttribute() {}, querySelector: () => null, querySelectorAll: () => [],
    }),
    querySelector: () => null, querySelectorAll: () => [],
  });
  const dock = mkNode('dock'), mini = mkNode('mini');
  const canvas = Object.assign(new EventTarget(), { width: 2880, height: 1800 });
  globalThis.window = new EventTarget();
  globalThis.document = Object.assign(new EventTarget(), {
    hidden: false, styleSheets: [], body: new Control(),
    createElement: () => ({ getContext: () => ({ drawImage() {} }) }),
  });
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => '#c9f23b' });
  globalThis.matchMedia = () => Object.assign(new EventTarget(), { matches: false });
  globalThis.XMLSerializer = class { serializeToString() { return '<div/>'; } };
  globalThis.Image = class {
    set src(v) { srcs.push(v); }
    decode() { return new Promise(resolve => setTimeout(resolve, 55)); }
  };
  const resources = createResourceRegistry();
  t.after(() => {
    resources.disposeAll();
    for (const k of ['window', 'document', 'getComputedStyle', 'matchMedia', 'XMLSerializer', 'Image']) delete globalThis[k];
  });
  const ctx = { renderer: { isWebGLRenderer: true, domElement: canvas, getContext: () => ({ isContextLost: () => false }), getPixelRatio: () => 2 } };
  createLiquidReveal(ctx, resources.createScope('hud-cold-test'), dock, mini, false);
  const outgoing = ctx.captureHudSheet(dock, 'city');
  assert.equal(outgoing.syncBitmap, null, 'cold cache starts with syncBitmap=null');
  ctx.revealHudSheet(dock, null, null, outgoing, { clipTop: 46, dir: 1, cacheKey: 'dis:meteor:kecil' });
  await new Promise(resolve => setTimeout(resolve, 90));
  assert.ok(srcs.length >= 2 && srcs.every(s => s.startsWith('data:image/svg+xml;charset=utf-8,')), 'snapshots must use safe data:image/svg+xml URLs (never Blob URLs)');
  assert.equal(typeof ctx.renderHudLiquid, 'function', 'slow (>36ms) cold-cache decode must still play the WebGL liquid sweep instead of aborting');
  ctx.revealHudSheet(null);
});

test('embedHudFonts deduplicates WOFF2 URLs, locks live computed typography, samples mip-0 resting glyphs, and keys disaster cache by status text', () => {
  const src = readFileSync(new URL('../src/ui/liquid-reveal.js', import.meta.url), 'utf8');
  assert.match(src, /if \(hudFontsConfigured\(\) && \(!bmp\._fonted \|\| !pageFontsReady\(\)\)\) return;/, 'fallback-face or pre-fonts-ok bitmaps must never enter the snapshot cache');
  assert.match(src, /\[old, \.\.\.images\]\.some\(b => b && b\._fonted === false\)\) return stop\(\)/, 'a fallback-face snapshot must hand back to live DOM instead of sweeping wrong type');
  assert.match(src, /const byUrl = new Map\(\);/, 'embedHudFonts must deduplicate repeated variable-font WOFF2 URLs');
  assert.match(src, /src:url\("\$\{data\}"\) format\("woff2"\)/, 'embedded @font-face must quote data URLs cleanly');
  assert.match(src, /<defs><style type="text\/css"><!\[CDATA\[/, 'SVG snapshot must register @font-face inside <defs><style> ahead of <foreignObject>');
  assert.match(src, /dst\.style\.fontFamily = look\.fontFamily;/, 'snapshot must lock live computed fontFamily directly onto cloned text elements');
  assert.match(src, /ink=textureLod\(panel,loc,0\.\);/, 'resting incoming panel glyphs must sample mip 0 directly without trilinear mip-1 blur');
  assert.match(src, /key\.startsWith\('dis:'\)[\s\S]*#disaster-status/, 'disaster cache key must include #disaster-status text so Preparing simulation never poisons cache');
});

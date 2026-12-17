import * as THREE from 'three';
import { launchFrame } from './optics.js';

// Two scales, one contact point: the footprint is in metres at the picked
// elevation, the centre sight stays legible even at city-wide zoom.
function createPreview(ctx, scope) {
  const root = new THREE.Group();
  root.name = 'disaster-target';
  root.userData.dyn = true;
  root.visible = false;
  root.renderOrder = 100;
  const geometry = new THREE.PlaneGeometry(2, 2);
  const crater = { value: 0 }, pixel = { value: new THREE.Vector2() };
  function layer(name, order, vertex, fragment, uniforms) {
    const material = new THREE.ShaderMaterial({
      name, uniforms, transparent: true, depthWrite: false, depthTest: false, toneMapped: false,
      vertexShader: `varying vec2 p;
        ${vertex}`,
      fragmentShader: `varying vec2 p;
        ${fragment}`,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.layers.set(1);
    mesh.userData.dyn = true;
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    root.add(mesh);
    return mesh;
  }
  const footprint = layer('MeteorReach', 100, `
    void main(){
      p = position.xy;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x,0.,-p.y,1.);
    }`, `
    uniform float crater;
    void main(){
      float r = length(p);
      float px = max(fwidth(r), .00001);
      float rim = 1. - smoothstep(1., 2.8, (1.-r)/px);
      float wall = 1. - smoothstep(.45, 1.65, abs(r-crater)/px);
      float field = .08 + .2*(1.-smoothstep(crater-px,crater+px,r));
      gl_FragColor = vec4(mix(vec3(.78,.95,.32),vec3(.88,1.,.52),wall),
        max(field,max(rim,wall)) * (1.-smoothstep(1.-px,1.,r)));
    }`, { crater });
  layer('MeteorSight', 101, `
    uniform vec2 pixel;
    void main(){
      p = position.xy * 14.;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(0.,0.,0.,1.);
      gl_Position.xy += p * pixel * gl_Position.w;
    }`, `
    void main(){
      float r = length(p);
      vec2 q = abs(p);
      float tick = max(min(q.x,q.y), max(4.-max(q.x,q.y),max(q.x,q.y)-11.));
      float d = min(tick,r-1.5);
      float light = 1.-smoothstep(.5,1.4,d);
      gl_FragColor = vec4(mix(vec3(.025),vec3(.88,1.,.55),light),1.-smoothstep(1.7,2.6,d));
    }`, { pixel });
  scope.trackObject(root);
  ctx.scene.add(root);
  scope.trackCleanup(() => root.removeFromParent());
  return (point, profile) => {
    root.visible = !!point;
    if (!point) return;
    root.position.copy(point);
    footprint.scale.setScalar(profile.reach);
    crater.value = profile.crater / profile.reach;
    pixel.value.set(2 / Math.max(1, innerWidth), 2 / Math.max(1, innerHeight));
  };
}

export function createDisasterUI(ctx, sim) {
  const { $, canvas, MOUSE } = ctx;
  const scope = ctx.resources.createScope('disaster-ui');
  const listen = scope.trackListener;
  const dock = $('#dock'), dockCity = $('#dockCity'), dockMore = $('#dockMore');
  const trigger = $('#disaster-btn'), panel = $('#disaster-panel');
  const title = $('#disaster-title'), cancelBtn = $('#disaster-cancel'), backLabel = $('#disaster-back-label');
  const categoriesEl = $('#disaster-categories'), familiesEl = $('#disaster-families');
  const sizes = $('#disaster-sizes'), choices = [...sizes.querySelectorAll('[data-size]')];
  const status = $('#disaster-status'), resetCity = $('#disaster-reset');
  const preview = createPreview(ctx, scope);
  const view = new THREE.Matrix4(), projection = new THREE.Matrix4(), ndc = new THREE.Vector3();
  let generation = 0, ready = false, failed = false, preparedFn = null;
  const catRealistic = $('#disaster-cat-realistic'), catScifi = $('#disaster-cat-scifi');
  const catButtons = [catRealistic, catScifi].filter(Boolean);
  const meteor = $('#disaster-meteor'), nuclear = $('#disaster-nuclear'), quake = $('#disaster-quake'), alien = $('#disaster-alien');
  const familyTabs = [meteor, nuclear, quake, alien].filter(Boolean);
  const familyOrder = familyTabs.map(b => b.dataset?.family || (b === alien ? 'alien' : b === nuclear ? 'nuclear' : b === quake ? 'quake' : 'meteor'));
  const CATEGORIES = {
    realistic: { title: 'Realistic', families: ['meteor', 'nuclear', 'quake'] },
    scifi: { title: 'Sci-Fi', families: ['alien'] },
  };
  // Active category gate (null = top-level Realistic vs Sci-Fi picker) and family inside it.
  let category = null;
  let family = 'meteor';
  const familyOf = p => p.alien ? 'alien' : p.quake ? 'quake' : p.nuclear ? 'nuclear' : 'meteor';
  const categoryOfFamily = fam => fam === 'alien' ? 'scifi' : 'realistic';
  const PAGES = {
    meteor: { label: 'Meteor size', prompt: 'Choose meteor size' },
    nuclear: { label: 'Nuclear class', prompt: 'Choose nuclear class' },
    quake: { label: 'Earthquake source', prompt: 'Choose earthquake source' },
    alien: { label: 'Void Tripod incursion', prompt: 'Choose Void Tripod class' },
  };
  let queued = false, shot = null, suspendedSize = null;
  let size = null, target = null, pinned = false, dirty = false, sx = 0, sy = 0;

  function cacheKeyNow() {
    return category ? `dis:${category}:${family}:${size || 'none'}` : 'dis:categories';
  }
  function tick() { ctx.audio?.playUiTick?.('btn'); }
  function focus(button) { button?.focus?.({ preventScroll: true }); }
  function sync(message) {
    status.title = '';
    panel.setAttribute('data-failed', failed ? 'true' : 'false');
    if (failed) message = 'Could not load disasters. Cancel and reopen to retry.';
    else if (!category) {
      if (!message) message = 'Choose a disaster category';
    }
    else if (!ready && !sizes.hidden) message = 'Preparing simulation…';
    else if (!message && !sizes.hidden && !size) message = PAGES[family].prompt;
    else if (!message && size) {
      if (!target) message = 'Pick a point inside the city';
      else if (pinned) {
        const [lon, lat] = ctx.toLL(target.x, target.z);
        status.title = lat.toFixed(5) + '°, ' + lon.toFixed(5) + '°';
        message = 'Enter to launch';
      }
      else message = 'Click or tap the map to launch';
    }
    if (size && ready && !failed && (ctx.audio?.muted || ctx.audio?.volume === 0)) {
      message += ' · City audio off';
    }
    status.textContent = message || '';
  }
  function pick(x, y, pin) {
    sx = x;
    sy = y;
    dirty = false;
    const hadTarget = !!target, wasPinned = pinned;
    target = sim.pick(x, y);
    pinned = pin && !!target;
    const camera = ctx.state.cam;
    view.copy(camera.matrixWorld);
    projection.copy(camera.projectionMatrix);
    preview(target, sim.profiles[size]);
    if (pin || hadTarget !== !!target || pinned !== wasPinned) sync();
  }
  function tap(x, y) {
    pick(x, y, true);
    queued = pinned && !failed;
    if (queued && ready) submit();
  }
  function disarm() {
    size = target = null;
    pinned = dirty = false;
    preview(null);
    ctx.disasterTap = undefined;
    MOUSE.dirty = true;
    document.body.classList.remove('disaster-aim');
    for (const b of choices) b.setAttribute('aria-pressed', 'false');
    queued = false;
  }
  function onCityReset() {
    shot = null;
    queued = false;
    if (panel.hidden) return;
    if (size) {
      pinned = false;
      pick(sx || innerWidth / 2, sy || innerHeight / 2, false);
      sync('City restored · Click or tap map to launch');
    } else {
      sync('City restored');
    }
  }
  function dockBodyClipTop() {
    if (!dock?.getBoundingClientRect || !dockMore?.getBoundingClientRect) return 44;
    const dr = dock.getBoundingClientRect(), mr = dockMore.getBoundingClientRect();
    return Math.max(24, mr.top - dr.top - 1);
  }
  function bodyClipTop() {
    if (!dock?.getBoundingClientRect || !sizes?.getBoundingClientRect) return dockBodyClipTop();
    const dr = dock.getBoundingClientRect(), sr = sizes.getBoundingClientRect();
    return Math.max(dockBodyClipTop(), sr.top - dr.top - 2);
  }
  function suspend() {
    if (panel.hidden) return;
    suspendedSize = size;
    disarm();
    sync();
  }
  function resume() {
    if (panel.hidden || !suspendedSize) return;
    const btn = choices.find(b => !b.hidden && b.dataset.size === suspendedSize) || choices.find(b => !b.hidden);
    suspendedSize = null;
    if (btn) select(btn, true);
  }
  function reset() {
    generation++;
    suspendedSize = null;
    if (panel.hidden) return;
    const clipTop = dockBodyClipTop();
    // Capture outgoing BEFORE stopping active reveal so mid-flight clicks reuse the live GPU canvas!
    const outgoing = ctx.captureHudSheet?.(dock, cacheKeyNow());
    disarm();
    category = null;
    panel.hidden = true;
    if (dockCity) dockCity.hidden = false;
    dock.classList.remove('disaster-open');
    trigger.setAttribute('aria-expanded', 'false');
    if (scope.disposed) {
      ctx.revealHudSheet?.(null);
      return;
    }
    focus(trigger);
    // Body-only liquid sweep (clipTop > 0) keeps #timecard & #dockTog live in DOM!
    ctx.revealHudSheet?.(dock, null, null, outgoing, { clipTop, dir: -1, cacheKey: 'city' });
    ctx.warmHudSheet?.(dock, 'city', 420);
  }
  function setBackControl(isCategoryGate) {
    if (backLabel) backLabel.textContent = isCategoryGate ? 'City' : 'Back';
    if (cancelBtn) {
      cancelBtn.setAttribute('aria-label', isCategoryGate ? 'Back to city controls' : 'Back to disaster categories');
      cancelBtn.setAttribute('title', isCategoryGate ? 'Back to city controls (Esc)' : 'Back to disaster categories');
    }
  }
  // Step 1 category gate: Realistic vs Sci-Fi. Zero crosshair armed until user picks a category & variant.
  function showCategories({ outgoing = null, animate = true, dir = -1, focusCat = null } = {}) {
    const snapOut = outgoing ?? (animate && !panel.hidden ? ctx.captureHudSheet?.(dock, cacheKeyNow()) : null);
    disarm();
    category = null;
    panel.setAttribute('data-view', 'categories');
    setBackControl(true);
    title.textContent = 'Disasters';
    if (categoriesEl) categoriesEl.hidden = false;
    if (familiesEl) familiesEl.hidden = true;
    sizes.hidden = true;
    sync();
    if (dockMore) dockMore.scrollTop = 0;
    focus(focusCat === 'scifi' ? catScifi : catRealistic);
    if (animate) {
      ctx.revealHudSheet?.(dock, null, null, snapOut || null, {
        clipTop: dockBodyClipTop(),
        dir,
        cacheKey: 'dis:categories',
      });
    }
  }
  // Unified dock body switch: keep outer concave shell, #timecard (clock/slider/live)
  // and #dockTog permanently stationary while ONLY the body below clipTop sweeps via WebGL!
  function switchFamily(nextFamily, { message, outgoing = null, animate = true, fullBody = false } = {}) {
    const nextCategory = categoryOfFamily(nextFamily);
    const catCfg = CATEGORIES[nextCategory] || CATEGORIES.realistic;
    const prevCategory = category;
    const prevFamily = family;
    const prevCache = cacheKeyNow();
    const changed = nextFamily !== prevFamily || nextCategory !== prevCategory;
    if (!fullBody && !changed && prevCategory === nextCategory) {
      sync(message);
      return;
    }
    const snapOut = outgoing ?? (animate && !panel.hidden ? ctx.captureHudSheet?.(dock, prevCache) : null);
    const catFams = catCfg.families;
    const oldIdx = Math.max(0, catFams.indexOf(prevFamily));
    const newIdx = Math.max(0, catFams.indexOf(nextFamily));
    const dir = fullBody ? 1 : (newIdx < oldIdx ? -1 : 1);
    category = nextCategory;
    family = nextFamily;
    disarm();
    panel.setAttribute('data-view', 'family');
    setBackControl(false);
    title.textContent = catCfg.title;
    if (categoriesEl) categoriesEl.hidden = true;
    if (familiesEl) familiesEl.hidden = false;
    for (let i = 0; i < familyTabs.length; i++) {
      const tab = familyTabs[i], fam = familyOrder[i];
      const inCat = catFams.includes(fam);
      const active = inCat && fam === family;
      tab.hidden = !inCat;
      tab.setAttribute('aria-selected', String(active));
      tab.setAttribute('aria-expanded', String(active));
    }
    sizes.hidden = false;
    sizes.setAttribute('data-family', family);
    sizes.setAttribute('aria-label', PAGES[family]?.label || 'Disaster options');
    for (const b of choices) b.hidden = familyOf(sim.profiles[b.dataset.size]) !== family;
    sync(message);
    if (dockMore) dockMore.scrollTop = 0;
    const first = choices.find(b => !b.hidden);
    if (fullBody) focus(first || familyTabs.find(t => !t.hidden));
    if (animate) {
      const clipTop = fullBody ? dockBodyClipTop() : bodyClipTop();
      ctx.revealHudSheet?.(dock, null, null, snapOut || null, {
        clipTop,
        dir,
        cacheKey: cacheKeyNow(),
      });
    }
  }
  function openCategory(nextCategory) {
    const catCfg = CATEGORIES[nextCategory];
    if (!catCfg) return;
    tick();
    const defaultFam = catCfg.families[0];
    switchFamily(defaultFam, { animate: true, fullBody: true });
  }
  async function open() {
    if (!panel.hidden || dock.inert || dockMore?.inert) return;
    const current = ++generation;
    tick();
    ctx.closeScheduleCurve?.(true);
    const alreadyReady = preparedFn === sim.prepare;
    ready = alreadyReady;
    failed = false;
    suspendedSize = null;
    const outgoing = ctx.captureHudSheet?.(dock, 'city');
    if (dockCity) dockCity.hidden = true;
    panel.hidden = false;
    dock.classList.add('disaster-open');
    trigger.setAttribute('aria-expanded', 'true');
    showCategories({ outgoing, animate: true, dir: 1 });
    if (alreadyReady) return;
    try {
      const result = await sim.prepare();
      if (current !== generation) return;
      ready = result !== false;
      failed = !ready;
      if (ready) preparedFn = sim.prepare;
    } catch {
      if (current !== generation) return;
      failed = true;
    }
    if (ready && queued) submit();
    else {
      sync();
      if (!panel.hidden) ctx.warmHudSheet?.(dock, cacheKeyNow(), 420);
    }
  }
  function select(button, initial = false, point = null) {
    queued = false;
    if (!initial) ctx.audio?.playUiTick?.('seg');
    for (const b of choices) b.setAttribute('aria-pressed', String(b === button));
    size = button.dataset.size;
    if (!ctx.disasterTap) {
      ctx.disasterTap = tap;
      ctx.unpin();
      MOUSE.in = false;
      MOUSE.dirty = true;
      document.body.classList.add('disaster-aim');
      pick(innerWidth / 2, innerHeight / 2, false);
    } else preview(target, sim.profiles[size]);
    sync();
    if (!initial) {
      ctx.revealHudSheet?.(dock, button, point, null, { clipTop: dockBodyClipTop() });
      ctx.warmHudSheet?.(dock, cacheKeyNow(), 440);
    }
  }
  function submit() {
    if (!size || !ready || !pinned) return;
    tick();
    queued = false;
    const launchSpec = sim.profiles[size];
    sim.debris?.ensurePhysics?.();
    if (launchSpec?.nuclear) sim.acoustics?.prime?.(launchSpec.regional ? 'regional' : 'localized');
    if (sim.launch(size, target)) {
      if (sim.profiles[size].quake || sim.profiles[size].alien) shot = null;
      // Frame the airborne breakup using the existing camera spring. Any user move takes over.
      if (ctx.CAM?.goal && !ctx.REDUCED && !sim.profiles[size].quake) {
        const g = ctx.CAM.goal, spec = sim.profiles[size], aspect = Math.min(1, innerWidth / innerHeight);
        if (spec.alien) {
          const wide = Math.max(260, (spec.frame || 640) / Math.max(0.72, aspect));
          g.x = target.x;
          g.z = target.z;
          const targetZoom = Math.max(ctx.CFG.zoom.min, ctx.CFG.frustumH / wide);
          g.zoom = Math.min(g.zoom ?? targetZoom, targetZoom);
        } else {
          const body = spec.nuclear || spec.quake ? null : sim.projectiles.at(-1);
          const altitude = body?.y ?? (spec.altitude ?? 0) + Math.max(0, target.y);
          const drift = body ? Math.hypot(body.x-target.x, body.z-target.z) : 0;
          const frame = launchFrame(altitude, spec.reach, innerWidth / innerHeight);
          const wide = spec.nuclear ? Math.max(4.1 * spec.altitude, 2.95 * spec.reach / aspect) : Math.max(frame.wide, 1.68 * drift / aspect);
          g.x = target.x;
          g.z = target.z;
          const targetZoom = Math.max(ctx.CFG.zoom.min, ctx.CFG.frustumH / wide);
          // For nuclear bursts, pull back wide enough to frame the full shock dome + mushroom
          // (and never zoom IN closer if the player is already overlooking from further out).
          g.zoom = spec.nuclear ? Math.min(g.zoom ?? targetZoom, targetZoom) : targetZoom;
          shot = spec.nuclear || spec.quake ? null : { ...g, start: sim.time, wide, spec, tx: target.x, tz: target.z, body,
            cotPitch: ctx.CFG.pitch ? 1 / Math.tan(ctx.CFG.pitch) : 0 };
        }
      }
      reset();
    }
    else sync('Launch unavailable. Pick another location.');
  }
  function render() {
    if (shot) {
      const g = ctx.CAM.goal, t = (sim.time - shot.start) / (shot.body?.flight ?? shot.spec.flight);
      if (t < 0 || !sim.ledger.launches.length || g.x !== shot.x || g.z !== shot.z ||
          g.zoom !== shot.zoom || g.yaw !== shot.yaw || g.proj !== shot.proj) shot = null;
      else {
        const frame = launchFrame(shot.spec.altitude, shot.spec.reach, innerWidth / innerHeight);
        const close = frame.close;
        // Frame the airborne body's projection together with its ground target.
        // Stop following on contact so fragments never pull the camera away.
        const p = shot.body;
        const tracking = p && sim.projectiles.includes(p);
        const follow = tracking ? .42 * (1 - THREE.MathUtils.smoothstep(t, .78, 1)) : 0;
        const shift = tracking ? p.y * shot.cotPitch : 0;
        g.x = shot.x = shot.tx + (tracking ? p.x - shot.tx - Math.sin(g.yaw)*shift : 0) * follow;
        g.z = shot.z = shot.tz + (tracking ? p.z - shot.tz - Math.cos(g.yaw)*shift : 0) * follow;
        const height = Math.max(tracking ? p.y * frame.track : 0,
          THREE.MathUtils.lerp(shot.wide, close, THREE.MathUtils.smoothstep(t, .16, 1.03)));
        g.zoom = shot.zoom = THREE.MathUtils.clamp(ctx.CFG.frustumH / height, ctx.CFG.zoom.min, ctx.CFG.zoom.max);
        if (t >= 1.03) shot = null;
      }
    }
    if (!size || pinned) return;
    const camera = ctx.state.cam;
    if (dirty || !view.equals(camera.matrixWorld) || !projection.equals(camera.projectionMatrix)) {
      pick(sx, sy, false);
    }
  }

  ctx.closeDisasters = reset;
  ctx.suspendDisasters = suspend;
  ctx.resumeDisasters = resume;
  const prewarmSim = () => {
    if (preparedFn === sim.prepare) return;
    Promise.resolve().then(() => sim.prepare()).then(res => {
      if (scope.disposed) return;
      if (res !== false) {
        ready = true;
        preparedFn = sim.prepare;
      }
    }).catch(() => {});
  };
  listen(trigger, 'pointerenter', prewarmSim);
  listen(trigger, 'click', open);
  for (const btn of catButtons) {
    const cat = btn.dataset?.category || (btn === catScifi ? 'scifi' : 'realistic');
    listen(btn, 'click', () => openCategory(cat));
  }
  for (let i = 0; i < familyTabs.length; i++) {
    const tab = familyTabs[i], fam = familyOrder[i];
    listen(tab, 'click', () => { tick(); switchFamily(fam); });
  }
  listen(cancelBtn, 'click', () => {
    tick();
    if (category) showCategories({ animate: true, dir: -1, focusCat: category });
    else reset();
  });
  listen(resetCity, 'click', () => { tick(); sim.reset({ keepOpen: true }); });
  for (const button of choices) {
    const profile = sim.profiles[button.dataset.size];
    if (profile.alien) button.setAttribute('aria-label', button.getAttribute('aria-label') + ' Void Tripod incursion, ' + profile.subtitle);
    else if (profile.quake) button.setAttribute('aria-label', button.getAttribute('aria-label') + ' earthquake');
    else if (profile.nuclear) button.setAttribute('aria-label', button.getAttribute('aria-label') + (profile.regional ? ', Class II' : ', Class I'));
    else {
      const diameter = 2 * profile.radius;
      button.querySelector('.meteor-diameter').textContent = '⌀ ' + diameter + ' m';
      button.setAttribute('aria-label', button.getAttribute('aria-label') + ' meteor, ' + diameter + ' meters in diameter');
    }
    button.setAttribute('aria-describedby', status.id);
    listen(button, 'click', e => select(button, false, e.detail > 0 ? { x: e.clientX, y: e.clientY } : null));
  }
  if (familiesEl) {
    listen(familiesEl, 'wheel', e => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && familiesEl.scrollWidth > familiesEl.clientWidth) {
        familiesEl.scrollLeft += e.deltaY;
        e.preventDefault();
      }
    }, { passive: false });
  }
  listen(canvas, 'pointermove', e => {
    if (!size || pinned || e.buttons || e.pointerType === 'touch') return;
    sx = e.clientX;
    sy = e.clientY;
    dirty = true;
  });
  listen(window, 'resize', () => {
    if (!size) return;
    if (pinned) preview(target, sim.profiles[size]);
    else pick(innerWidth / 2, innerHeight / 2, false);
  });
  listen(window, 'keydown', e => {
    if (panel.hidden || e.altKey || e.metaKey || e.ctrlKey || e.isComposing) return;
    if (e.key === 'Escape') {
      reset();
    } else if (size && pinned && e.key === 'Enter' && !e.repeat &&
        (choices.includes(e.target) || e.target === canvas)) {
      queued = true;
      if (ready) submit();
    } else if (size && (panel.contains(e.target) || e.target === canvas) && e.key.startsWith('Arrow')) {
      if (pinned) {
        ndc.set(target.x, target.y, target.z).project(ctx.state.cam);
        sx = (1 + ndc.x) * innerWidth / 2;
        sy = (1 - ndc.y) * innerHeight / 2;
      }
      const step = e.shiftKey ? 1 : 12;
      const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft');
      const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp');
      queued = false;
      pick(THREE.MathUtils.clamp(sx + dx * step, 0, innerWidth - 1),
        THREE.MathUtils.clamp(sy + dy * step, 0, innerHeight - 1), true);
    } else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  scope.trackCleanup(() => {
    reset();
    ctx.closeDisasters = undefined;
    ctx.suspendDisasters = undefined;
    ctx.resumeDisasters = undefined;
  });
  return { render, reset, onCityReset, dispose: scope.dispose };
}

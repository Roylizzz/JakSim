import * as THREE from 'three';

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
      gl_FragColor = vec4(mix(vec3(1.,.24,.055),vec3(1.,.72,.34),wall),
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
      float d = min(abs(r-9.), max(0.,r-1.5));
      float light = 1.-smoothstep(.6,1.6,d);
      gl_FragColor = vec4(mix(vec3(.025),vec3(1.,.91,.7),light),1.-smoothstep(2.,3.,d));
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
  const dock = $('#dock'), trigger = $('#disaster-btn'), panel = $('#disaster-panel');
  const title = $('#disaster-title'), back = $('#disaster-back'), meteor = $('#disaster-meteor');
  const sizes = $('#disaster-sizes'), choices = [...sizes.querySelectorAll('[data-size]')];
  const launch = $('#disaster-launch'), status = $('#disaster-status'), resetCity = $('#disaster-reset');
  const preview = createPreview(ctx, scope);
  const view = new THREE.Matrix4(), projection = new THREE.Matrix4(), ndc = new THREE.Vector3();
  let generation = 0, ready = false, failed = false;
  let size = null, target = null, pinned = false, dirty = false, sx = 0, sy = 0;

  function tick() { ctx.audio?.playUiTick?.('btn'); }
  function focus(button) { button.focus({ preventScroll: true }); }
  function sync(message) {
    launch.disabled = !ready || !pinned;
    status.title = '';
    if (failed) message = 'Could not load disasters. Cancel and reopen to retry.';
    else if (!ready && !sizes.hidden) message = 'Preparing simulation…';
    else if (!message && !sizes.hidden && !size) message = 'Choose impact reach';
    else if (!message && size) {
      if (!target) message = 'Pick a point inside the city';
      else if (pinned) {
        const [lon, lat] = ctx.toLL(target.x, target.z);
        status.title = `${lat.toFixed(5)}°, ${lon.toFixed(5)}°`;
        message = 'Target set';
      }
      else message = 'Tap map or use arrow keys';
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
    if (pinned && ready) focus(launch);
  }
  function disarm() {
    size = target = null;
    pinned = dirty = false;
    preview(null);
    ctx.disasterTap = undefined;
    MOUSE.dirty = true;
    document.body.classList.remove('disaster-aim');
    for (const b of choices) b.setAttribute('aria-pressed', 'false');
    launch.disabled = true;
  }
  function reset() {
    generation++;
    if (panel.hidden) return;
    ctx.revealHudSheet?.(null);
    disarm();
    panel.hidden = true;
    dock.classList.remove('disaster-open');
    trigger.setAttribute('aria-expanded', 'false');
    if (!scope.disposed) focus(trigger);
  }
  function showSizes(open, message) {
    disarm();
    title.textContent = open ? 'Meteor' : 'Disasters';
    meteor.hidden = open;
    meteor.setAttribute('aria-expanded', String(open));
    back.hidden = sizes.hidden = launch.hidden = !open;
    sync(message);
    panel.scrollTop = 0;
    focus(open ? choices[0] : meteor);
    ctx.revealHudSheet?.(panel);
  }
  async function open() {
    if (!panel.hidden || dock.inert || $('#dockMore').inert) return;
    const current = ++generation;
    tick();
    ready = failed = false;
    panel.hidden = false;
    dock.classList.add('disaster-open');
    trigger.setAttribute('aria-expanded', 'true');
    showSizes(false);
    try {
      const result = await sim.prepare();
      if (current !== generation) return;
      ready = result !== false;
      failed = !ready;
    } catch {
      if (current !== generation) return;
      failed = true;
    }
    sync();
  }
  function select(button) {
    ctx.audio?.playUiTick?.('seg');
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
    ctx.revealHudSheet?.(panel, button);
  }
  function submit() {
    if (!size || !ready || !pinned) return;
    tick();
    if (sim.launch(size, target)) showSizes(false, 'Meteor launched.');
    else sync(sim.projectiles.length ? 'Meteor in flight. Wait for impact.' : 'Launch unavailable. Reset the city to retry.');
  }
  function render(alpha) {
    if (!size || pinned) return;
    const camera = ctx.state.cam;
    if (dirty || !view.equals(camera.matrixWorld) || !projection.equals(camera.projectionMatrix)) {
      pick(sx, sy, false);
    }
  }

  ctx.closeDisasters = reset;
  listen(trigger, 'click', open);
  listen(meteor, 'click', () => { tick(); showSizes(true); });
  listen(back, 'click', () => { tick(); showSizes(false); });
  listen($('#disaster-cancel'), 'click', () => { tick(); reset(); });
  listen(launch, 'click', submit);
  listen(resetCity, 'click', () => { tick(); sim.reset(); });
  for (const button of choices) {
    const profile = sim.profiles[button.dataset.size];
    button.querySelector('.reach').textContent = `${profile.reach} m`;
    button.setAttribute('aria-describedby', status.id);
    listen(button, 'click', () => select(button));
  }
  listen(panel, 'pointerdown', () => ctx.revealHudSheet?.(null));
  listen(panel, 'focusin', () => ctx.revealHudSheet?.(null));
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
    } else if (size && (panel.contains(e.target) || e.target === canvas) && e.key.startsWith('Arrow')) {
      if (pinned) {
        ndc.copy(target).project(ctx.state.cam);
        sx = (1 + ndc.x) * innerWidth / 2;
        sy = (1 - ndc.y) * innerHeight / 2;
      }
      const step = e.shiftKey ? 1 : 12;
      const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft');
      const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp');
      tap(THREE.MathUtils.clamp(sx + dx * step, 0, innerWidth - 1),
        THREE.MathUtils.clamp(sy + dy * step, 0, innerHeight - 1));
    } else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  scope.trackCleanup(() => {
    reset();
    ctx.closeDisasters = undefined;
  });
  return { render, reset, dispose: scope.dispose };
}

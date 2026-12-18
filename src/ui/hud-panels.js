import { createLiquidReveal } from './liquid-reveal.js';
// Preserve the current shader progress when a second input reverses the motion.
export function bindHudPanels(ctx, { collapsed, saveFold, isTyping }) {
  const { $ } = ctx;
  const scope = ctx.resources.createScope('hud-panels');
  const dock = $('#dock'), more = $('#dockMore'), mini = $('#mini');
  const fold = $('#dockTog'), visibility = $('#hudTog');

  const animate = document.createElement && createLiquidReveal(ctx,scope,dock,mini,collapsed);
  ctx.revealHud = () => animate?.(!dock.inert,!more.inert,true);
  function render() {
    if (animate) animate(!dock.inert,!more.inert);
    else {
      dock.classList.toggle('collapsed',more.inert);
      document.body.classList.toggle('hud-hidden',dock.inert);
    }
  }
  function setFold(next) {
    if (next && more.contains(document.activeElement)) fold.focus({ preventScroll: true });
    if (next) more.scrollTop = 0;
    more.inert = next;

    fold.setAttribute('aria-expanded', String(!next));
    fold.setAttribute('aria-label', next ? 'Expandir menú' : 'Contraer menú');
  }
  function toggleFold() {
    if (dock.inert) return;
    ctx.closeScheduleCurve?.();
    const nextFold = !more.inert;
    if (nextFold) ctx.suspendDisasters?.();
    setFold(nextFold);
    if (!nextFold) ctx.resumeDisasters?.();
    render();
    saveFold(more.inert);
    ctx.audio?.playUiTick?.('btn');
  }
  function togglePanels() {
    ctx.closeScheduleCurve?.();
    ctx.closeDisasters?.();
    const hidden = !dock.inert;
    if (hidden && (dock.contains(document.activeElement) || mini.contains(document.activeElement))) {
      visibility.focus({ preventScroll: true });
    }
    dock.inert = mini.inert = hidden;
    render();
    visibility.setAttribute('aria-expanded', String(!hidden));
    visibility.setAttribute('aria-label', hidden ? 'Mostrar HUD' : 'Ocultar HUD');
    ctx.audio?.playUiTick?.('btn');
  }
  setFold(collapsed);
  dock.classList.toggle('collapsed',collapsed);
  scope.trackListener(fold, 'click', toggleFold);
  scope.trackListener(visibility, 'click', togglePanels);
  scope.trackListener(window, 'keydown', e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
    if (e.key === 'u' || e.key === 'U') togglePanels();
    if (e.key === 'm' || e.key === 'M') toggleFold();
  });
  scope.trackCleanup(() => {
    ctx.revealHud=undefined;
    document.body.classList.remove('hud-hidden');
    dock.inert = mini.inert = false;
  });
}

// Equal grid tracks make selection independent of page zoom, ongoing press
// transforms, and viewport size. No DOM measurements on click or resize.
export function bindSegments(ctx, id, onPick) {
  const el = ctx.$(id);
  const buttons = [...el.querySelectorAll('button')];
  const scope = ctx.resources.getScope('hud-panels');
  el.style.setProperty('--choices', buttons.length);
  function select(active) {
    buttons.forEach((b, i) => {
      b.setAttribute('aria-pressed', String(i === active));
    });
    el.style.setProperty('--choice', active);
  }
  select(buttons.findIndex(b => b.getAttribute('aria-pressed') === 'true'));
  buttons.forEach((button, i) => scope.trackListener(button, 'click', () => {
    ctx.audio?.playUiTick?.('seg');
    select(i);
    const raw = button.dataset.v;
    const num = Number(raw);
    onPick(raw !== '' && !Number.isNaN(num) ? num : raw);
  }));
}

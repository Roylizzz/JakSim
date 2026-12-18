import { createSimulation } from './simulation.js';
import { createDisasterUI } from './ui.js';

export function initDisasters(ctx) {
  const sim = ctx.disaster = createSimulation(ctx);
  const scope = ctx.resources.createScope('disasters');
  let loading = null;
  sim.prepare = () => {
    if (!loading) {
      loading = import('./systems.js').then(async ({ systems }) => {
        if (scope.disposed) return;
        ctx.analyticalPicker.sync();
        for (const [name, factory] of Object.entries(systems)) {
          if (sim[name]) continue;
          // Defer 4.34 MB Rapier WASM download until a disaster is actually launched (clicking menu = 0 MB!).
          const mod = name === 'debris' ? await factory(ctx, sim, { lazyPhysics: true }) : await factory(ctx, sim);
          if (scope.disposed) { mod.dispose?.(); return; }
          sim.install(name, mod);
        }
        return sim;
      }).catch(error => { loading = null; throw error; });
    }
    return loading;
  };
  sim.ui = createDisasterUI(ctx, sim);
  // ?dev (or ?dev=meteor): live meteor tuning panel, never in the normal bundle path.
  if (new URLSearchParams(location.search).has('dev')) {
    import('../ui/meteor-dev.js').then(({ mountMeteorDev }) => {
      if (scope.disposed) return;
      const panel = mountMeteorDev(ctx, sim);
      scope.trackCleanup(() => panel.dispose());
    }).catch(error => console.warn('[meteor-dev]', error));
  }
  scope.trackCleanup(() => sim.dispose());
}

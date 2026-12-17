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
  // /dev or ?dev (or ?dev=alien): live disaster tuning panel, never in the normal bundle path.
  const devParam = new URLSearchParams(location.search).get('dev');
  const isDevRoute = new URLSearchParams(location.search).has('dev') || /\/dev\/?$/i.test(location.pathname);
  if (isDevRoute) {
    import('../ui/meteor-dev.js').then(({ mountMeteorDev }) => {
      if (scope.disposed) return;
      const initialTab = devParam === 'meteor' ? 'meteor' : devParam === 'nuclear' || devParam === 'nuklir' ? 'nuclear' : 'alien';
      const panel = mountMeteorDev(ctx, sim, { initialTab });
      scope.trackCleanup(() => panel.dispose());
    }).catch(error => console.warn('[meteor-dev]', error));
  }
  scope.trackCleanup(() => sim.dispose());
}

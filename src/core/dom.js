import { detectHardware, probeWebGPU, createConfig, MOBILE, REDUCED } from './capabilities.js';

export function initDockShape(ctx, $ = ctx.$) {
  // Concave top-right clip-path + hairline SVG border for #dock (rAF-throttled + dimension cached)
  {
    const dockEl = $('#dockSlide'), bgEl = $('#dockBg'), rimSvg = $('#dockRim'), rimP = $('#dockRimPath'), togEl = $('#dockTog');
    let rafId = 0, lastW = -1, lastH = -1, lastNW = -1, lastNH = -1;
    const syncDockShape = () => {
      rafId = 0;
      if (!dockEl || !bgEl || !rimP) return;
      const W = Math.round(dockEl.offsetWidth), H = Math.round(dockEl.offsetHeight);
      if (W < 80 || H < 32) return;
      const togW = togEl ? Math.round(togEl.offsetWidth) || 32 : 32;
      const togH = togEl ? Math.round(togEl.offsetHeight) || 30 : 30;
      const nw = Math.min(W - 30, togW + 3);
      const nh = Math.min(togH + 3, Math.max(27, H - 11));
      if (W === lastW && H === lastH && nw === lastNW && nh === lastNH) return;
      lastW = W; lastH = H; lastNW = nw; lastNH = nh;
      const rs = Math.min(8, Math.max(2, (H - nh) * 0.40));
      const R = Math.min(14, H * 0.34, Math.max(4, H - nh - rs));
      const rc = Math.min(14, Math.max(2, nh - rs - 1));
      const d = `M ${R} 0 L ${W - nw - rs} 0 Q ${W - nw} 0 ${W - nw} ${rs} L ${W - nw} ${nh - rc} Q ${W - nw} ${nh} ${W - nw + rc} ${nh} L ${W - rs} ${nh} Q ${W} ${nh} ${W} ${nh + rs} L ${W} ${H - R} Q ${W} ${H} ${W - R} ${H} L ${R} ${H} Q 0 ${H} 0 ${H - R} L 0 ${R} Q 0 0 ${R} 0 Z`;
      bgEl.style.clipPath = `path('${d}')`;
      bgEl.style.webkitClipPath = `path('${d}')`;
      rimSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      rimP.setAttribute('d', d);
    };
    const scheduleSync = () => {
      if (!rafId) rafId = requestAnimationFrame(syncDockShape);
    };
    if (dockEl) {
      const observer = new ResizeObserver(scheduleSync);
      observer.observe(dockEl);
      ctx.resources.createScope('dock-shape').trackCleanup(() => {
        observer.disconnect();
        if (rafId) cancelAnimationFrame(rafId);
      });
      scheduleSync();
    }
  }
}

export function initDom(ctx) {
  const $ = s => document.querySelector(s);
  initDockShape(ctx, $);

  const showErr = e => {
    const el = $('#err');
    if (!el) return;
    el.style.display = 'block';
    el.textContent = 'Hubo un problema de visualización: ' + (e && e.message ? e.message : String(e));
  };
  window.addEventListener('error', e => showErr(e.error || e.message));

  const LMAP = { p: 0, d: 0, draw: null };

  // Split wordmark into layered breathing glyphs without innerHTML
  {
    const lt = document.querySelector('#loader .lt');
    if (lt) {
      const word = lt.textContent.trim();
      lt.textContent = '';
      [...word].forEach((ch, i) => {
        const g = document.createElement('span');
        const b = document.createElement('span');
        const t = document.createElement('span');
        g.className = 'lg'; b.className = 'lb'; t.className = 'lth';
        b.textContent = t.textContent = ch;
        g.setAttribute('aria-hidden', 'true');
        b.style.animationDelay = t.style.animationDelay = (i * 0.34 - 2.8).toFixed(2) + 's';
        g.append(b, t);
        lt.appendChild(g);
      });
    }
  }

  const LQUIP = (() => {
    const L = [
      'Cargando el tráfico de Jakarta…', 'Preparando la contaminación de Jakarta…', 'Excavando la misma zanja de siempre, otra vez…', 'Tocando la bocina en cuanto se pone verde…',
      'Asfaltando la calle que asfaltaron ayer…', 'Repartiendo mototaxis de app frente a la estación…', 'Poniendo un cartel en cada poste…', 'Contando motos en contramano…',
      'Calentando el asfalto hasta 40 °C…', 'Preparando la inundación que viene de Bogor…', 'Esperando el TransJakarta: «cinco minutos más»…', 'Haciendo cola para el KRL de las cinco de la tarde…',
      'Ordenando los cables enredados del poste… sin éxito…', 'Intermitente a la izquierda, giro a la derecha…', 'Añadiendo otro centro comercial en Sudirman…', 'Poniendo un badén cada 10 metros…',
      'Metiendo vendedores ambulantes en la acera…', 'Organizando el pico y placa… con la segunda matrícula…', 'Poniendo el índice de calidad del aire en morado…', 'Construyendo un paso elevado que también termina en atasco…',
      'Buscando aparcamiento en Thamrin…', 'El aparcacoches: «sigue… sigue… ¡ahí!»…', 'Programando la lluvia justo a la hora de salir del trabajo…', 'Midiendo el atasco en episodios de pódcast…',
      'Parcheando la calle con asfalto en bolsita…', 'Encendiendo la sirena del coche con prisa…', 'Echando las motos del carril bus… solo un momento…', 'Envolviendo el Monas en una niebla fina…',
      'Dejando las luces de la oficina encendidas hasta el amanecer…', 'Programando una reunión que bastaba con un correo…', 'Instalando una cámara de seguridad mirando al cielo…', 'Poniendo un gato a tomar el sol en la acera caliente…',
      'Enviando promos de mototaxi a las dos de la mañana…', 'Poniendo dangdut en el minibús de al lado…', 'Alargando la cola del café de moda…', 'Semáforo en rojo 3 minutos, en verde 10 segundos…',
      'Alineando locales que todos venden recargas…', 'Inscribiendo a Jakarta en el concurso de la ciudad más paciente…', 'Haciendo fluir el Ciliwung… y lo que lleva dentro…', 'Repintando el paso de cebra que nadie respeta…',
      'Poniendo el cartel «calle en mal estado, cuidado» desde 2009…', 'Añadiendo un carril y dos mil coches más…', 'Preparando paraguas para los paragüeros de la estación…', 'Estrechando el callejón hasta que apenas se pasa…',
      'Recontando los árboles de la acera… quedan pocos…', 'Ajustando la hora de salida: igual llegas tarde…',
    ];
    for (let i = L.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [L[i], L[j]] = [L[j], L[i]];
    }
    let k = 0, hid = 0;
    const el = () => document.getElementById('lquip');
    const swap = txt => {
      const e = el(); if (!e) return;
      e.textContent = txt; e.classList.remove('qin'); void e.offsetWidth; e.classList.add('qin');
    };
    const iv = setInterval(() => { if (!document.hidden) swap(L[k++ % L.length]); }, 2400);
    swap(L[k++]);
    return {
      end() {
        clearInterval(iv);
        if (!hid) { hid = 1; swap('Jakarta está lista. El tráfico también.'); }
      },
    };
  })();

  const applyLoaderDom = (t, p) => {
    const clamped = Math.max(0, Math.min(1, Number(p) || 0));
    const ltxt = $('#ltxt'), lbar = $('#lbar'), pc = $('#lpct');
    if (ltxt && t) ltxt.textContent = t;
    if (lbar) lbar.style.width = (clamped * 100) + '%';
    if (pc) pc.textContent = clamped >= 1 ? 'Listo' : Math.round(clamped * 100) + '%';
    LMAP.p = clamped;
    if (LMAP.draw && !document.hidden) LMAP.draw();
    if (clamped >= 1 && !LMAP.doneAt) {
      LMAP.doneAt = performance.now();
      $('#loader')?.classList.add('done');
      LQUIP.end();
    }
  };

  const loaderSet = (t, p, opts) => {
    if (opts?.direct || !ctx.loaderPipeline) {
      applyLoaderDom(t, p);
      return;
    }
    ctx.loaderPipeline.reportLegacyProgress(t, p);
  };

  const tick0 = () => {
    if (ctx.loaderPipeline) {
      return ctx.loaderPipeline.yieldTask({ interactive: !!ctx.state.stage1Active });
    }
    if (!ctx.state.stage1Active || document.hidden) return Promise.resolve();
    return new Promise(r => requestAnimationFrame(() => r()));
  };

  // Cross-platform hardware profiler (Mac M1-M4, iPhone 15/16+, iPad Pro M-series, Android flagships, WebGPU probe)
  const GPU = detectHardware();
  GPU.name = GPU.raw;
  GPU.pk = GPU.storeKey;
  GPU.isAppleSilicon = GPU.isApple && !GPU.isIOS;
  GPU.isAppleM3Plus = GPU.profile === 'mac-m3-m4' || GPU.isAppleProMax;
  GPU.isHighDiscrete = GPU.profile === 'discrete-high';
  probeWebGPU(GPU); // Async non-blocking WebGPU adapter info enrichment

  const CFG = createConfig(GPU);
  const { T3, T4 } = CFG;

  Object.assign(ctx, {
    $, CFG, GPU, LMAP, MOBILE, REDUCED, T3, T4, applyLoaderDom, loaderSet, tick0, showErr,
  });
}

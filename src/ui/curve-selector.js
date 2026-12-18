import * as THREE from 'three';

/**
 * Slim Concentric Floating Corner Vernier Selector (A2-1 + Inner Ruler Ticks)
 * for Jakarta City Schedules & Calendar Events (JakSim).
 *
 * - Floating 10 px concentric air gap off #dock's top-right corner (#dockTog), zero sticking neck.
 * - Ultra-slim 34 px rounded-L ribbon matching #dockBg smoked glass + 1 px white hairline rim 1:1.
 * - True letter-by-letter curved SVG <textPath> typography + moving inner vernier ruler ticks.
 * - Strictly scroll-only selection (mouse wheel / trackpad / drag-scrub / Arrow keys; clicking
 *   items on the curve is intentionally disabled).
 * - Shares ctx.renderer (0 extra WebGL contexts, 0 patch() keys, 0 GPU calls when closed).
 * - Automatically adapts to a slim horizontal floating vernier bar above #dock on narrow phones.
 */

export const JAKARTA_SCHEDULE_MODES = Object.freeze([
  {
    id: 'weekday',
    label: 'Laborable',
    sub: 'Rutina',
    dayMode: 0,
    eventMode: 'none',
    title: 'Día laborable: tráfico en hora punta, puestos de almuerzo y vendedores al atardecer',
    svg: '<path d="M3 20V8h6v12m0 0V4h8v16m0-10h4v10M2 20h20M12 8h2m-2 4h2"/>',
  },
  {
    id: 'friday',
    label: 'Viernes',
    sub: 'Rutina',
    dayMode: 1,
    eventMode: 'none',
    title: 'Viernes al mediodía: los fieles van a la mezquita Istiqlal',
    svg: '<path d="M3 20V9m18 11V9M6 20v-7h12v7M7 13c-3-6 5-6 5-10 0 4 8 4 5 10m-7 7v-2a2 2 0 0 1 4 0v2"/>',
  },
  {
    id: 'cfd',
    label: 'CFD',
    sub: 'Domingo',
    dayMode: 2,
    eventMode: 'none',
    title: 'Día sin coches del domingo: Thamrin y Sudirman abiertos a peatones y ciclistas',
    svg: '<path d="M5 12a4 4 0 1 0 .01 0M19 12a4 4 0 1 0 .01 0M5 16l4-7h7l-5 7H5m6 0L8 6H6m13 10L15 5h3"/>',
  },
  {
    id: 'ramadan',
    label: 'Ramadán',
    sub: 'Evento',
    dayMode: null,
    eventMode: 'ramadan',
    title: 'Ramadán: sahur, takjil al atardecer (ngabuburit), avalancha de cenas de iftar y tarawih',
    svg: '<path d="M18.5 15.2A7.5 7.5 0 0 1 8.8 5.5a8 8 0 1 0 9.7 9.7Z"/>',
  },
  {
    id: 'lebaran',
    label: 'Lebaran',
    sub: 'Evento',
    dayMode: 2,
    eventMode: 'lebaran',
    title: 'Lebaran: oración de la mañana del Eid y arterias tranquilas por el mudik',
    svg: '<path d="M12 3 19 12 12 21 5 12Z M8.5 7.5 15.5 16.5 M15.5 7.5 8.5 16.5"/>',
  },
  {
    id: 'gbk_match',
    label: 'GBK',
    sub: 'Evento',
    dayMode: null,
    eventMode: 'gbk_match',
    title: 'GBK Senayan: avalancha de público por partido o concierto',
    svg: '<ellipse cx="12" cy="9" rx="9" ry="4"/><path d="M3 9v6c0 2.2 4 4 9 4s9-1.8 9-4V9"/><path d="M8 13v5m8-5v5"/>',
  },
  {
    id: 'sat_nightlife',
    label: 'Sáb. noche',
    sub: 'Evento',
    dayMode: 2,
    eventMode: 'sat_nightlife',
    title: 'Noche del sábado: cenas tardías y vida nocturna en SCBD y Blok M',
    svg: '<path d="M12 3v3m0 12v3M3 12h3m12 0h3M6.3 6.3l2.1 2.1m7.2 7.2 2.1 2.1M17.7 6.3l-2.1 2.1M8.4 15.6l-2.1 2.1"/><circle cx="12" cy="12" r="2.5"/>',
  },
]);

export function resolveScheduleIndex(dayMode, eventMode) {
  const ev = String(eventMode || 'none');
  if (ev !== 'none') {
    const idx = JAKARTA_SCHEDULE_MODES.findIndex(m => m.eventMode === ev);
    if (idx >= 0) return idx;
  }
  const code = Number(dayMode);
  const idx = JAKARTA_SCHEDULE_MODES.findIndex(m => m.eventMode === 'none' && m.dayMode === code);
  return idx >= 0 ? idx : 1;
}

const GAP_PX = 10;
const DOCK_CORNER_R = 14;
const HALF_W = 17; // 34 px ultra-slim ribbon
const SPINE_R = DOCK_CORNER_R + GAP_PX + HALF_W; // 41 px -> exact 10 px concentric gap everywhere!
const STEP_PX = 76;
const EXT_PX = 140;
const MIN_LEG_CORNER = 14; // Tight rounded padding past the -45 deg apex when no items exist on that side
const MIN_LEG_BAR = 42;    // Minimum half-pill around active label on flat mobile bar

/**
 * Pure adaptive leg-length curve: smoothly retracts an empty side when scrolling
 * toward either end (0 or count-1) and telescopes smoothly outward as items roll in.
 */
export function computeAdaptiveLegs(scrollPos, count, geom) {
  const maxIdx = Math.max(0, count - 1);
  const remBefore = Math.max(0, scrollPos);
  const remAfter = Math.max(0, maxIdx - scrollPos);
  const minLeg = geom.barMode ? MIN_LEG_BAR : MIN_LEG_CORNER;
  const evalSide = (rem, maxLeg) => {
    const floor = Math.min(maxLeg, minLeg);
    if (maxLeg <= floor) return maxLeg;
    const t = Math.max(0, Math.min(1, rem / 1.75));
    const ease = 1 - Math.pow(1 - t, 2.15);
    return floor + (maxLeg - floor) * ease;
  };
  return {
    legTop: evalSide(remBefore, geom.legTop),
    legRight: evalSide(remAfter, geom.legRight),
  };
}

/**
 * Pure geometry solver for the floating 34 px concentric corner vernier track (desktop)
 * or slim horizontal floating vernier bar above #dock (narrow phone viewports).
 */
export function computeCurveGeometry(dockRect, _btnRect, vpW, vpH) {
  const rightSpace = vpW - dockRect.right;
  const protrusion = GAP_PX + HALF_W * 2; // 44 px
  const barMode = rightSpace < protrusion + 14;

  if (!barMode) {
    // Concentric with #dockTog's 14 px top-right corner radius -> constant 10 px air gap!
    const cx = dockRect.right - DOCK_CORNER_R;
    const cy = dockRect.top + DOCK_CORNER_R;
    const maxTopLeg = Math.min(118, Math.max(64, dockRect.width * 0.42));
    const maxRightLeg = Math.min(118, Math.max(64, dockRect.height - DOCK_CORNER_R - HALF_W - 8));
    const legTop = Math.min(maxTopLeg, cx - HALF_W - 8);
    const legRight = Math.min(maxRightLeg, vpH - cy - HALF_W - 8);
    const arcLen = Math.PI * 0.5 * SPINE_R;

    const left = Math.max(0, Math.floor(cx - legTop - HALF_W - 6));
    const top = Math.max(0, Math.floor(cy - SPINE_R - HALF_W - 6));
    const right = Math.min(vpW, Math.ceil(cx + SPINE_R + HALF_W + 6));
    const bottom = Math.min(vpH, Math.ceil(cy + legRight + HALF_W + 6));

    return {
      barMode: false,
      cx,
      cy,
      R: SPINE_R,
      halfW: HALF_W,
      gap: GAP_PX,
      legTop,
      legRight,
      arcLen,
      visibleLen: legTop + arcLen + legRight,
      apexOffset: legTop + 0.5 * arcLen,
      stepPx: STEP_PX,
      bounds: { left, top, right, bottom, width: Math.max(1, right - left), height: Math.max(1, bottom - top) },
    };
  }

  // Narrow mobile viewport: slim 34 px floating horizontal vernier bar 10 px above #dock.
  const cx = dockRect.left + dockRect.width * 0.5;
  const cy = dockRect.top - GAP_PX - HALF_W;
  const halfLen = Math.max(76, Math.min(140, dockRect.width * 0.5 - HALF_W - 6));
  const left = Math.max(0, Math.floor(cx - halfLen - HALF_W - 6));
  const top = Math.max(0, Math.floor(cy - HALF_W - 6));
  const right = Math.min(vpW, Math.ceil(cx + halfLen + HALF_W + 6));
  const bottom = Math.min(vpH, Math.ceil(cy + HALF_W + 6));
  return {
    barMode: true,
    cx,
    cy,
    R: 0,
    halfW: HALF_W,
    gap: GAP_PX,
    legTop: halfLen,
    legRight: halfLen,
    arcLen: 0,
    visibleLen: halfLen * 2,
    apexOffset: halfLen,
    stepPx: STEP_PX,
    bounds: { left, top, right, bottom, width: Math.max(1, right - left), height: Math.max(1, bottom - top) },
  };
}

/**
 * Pure per-item arc-length projection along the concentric track (unit-testable in Node).
 * Uses independent asymmetric fade spans matching each side's adaptive leg length.
 */
export function evaluateCurveLayout(count, scrollPos, geom, openAnim = 1, activeLegs = null) {
  const out = new Array(count);
  const legs = activeLegs || computeAdaptiveLegs(scrollPos, count, geom);
  const legTopVis = legs.legTop * openAnim;
  const legRightVis = legs.legRight * openAnim;
  const topSpan = Math.max(1, legTopVis + 0.5 * geom.arcLen - 12);
  const rightSpan = Math.max(1, legRightVis + 0.5 * geom.arcLen - 12);
  const legExt = legTopVis + EXT_PX;
  const totalLen = legExt + geom.arcLen + legRightVis + EXT_PX;
  const midLen = legExt + 0.5 * geom.arcLen;

  for (let i = 0; i < count; i++) {
    const diff = i - scrollPos;
    const offset = diff * geom.stepPx;
    const s = midLen + offset;
    const sideSpan = offset < 0 ? topSpan : rightSpan;
    const u = Math.abs(offset) / sideSpan;
    const visible = u < 1.06 && openAnim > 0.06;
    const depth = visible ? Math.max(0, Math.cos(Math.min(1, u) * Math.PI * 0.5)) : 0;
    const opacity = visible ? Math.pow(depth, 0.72) * openAnim : 0;
    out[i] = {
      index: i,
      offset,
      startOffsetPct: (s / Math.max(1, totalLen)) * 100,
      depth,
      opacity,
      visible,
      focused: Math.abs(diff) < 0.45,
    };
  }
  return out;
}

/**
 * Compute bounded WebGL framebuffer crop in device pixels around curve bounds.
 */
export function curveCrop(bounds, ratio, bufW, bufH) {
  for (const pad of [12, 6, 0]) {
    const x = Math.max(0, Math.floor((bounds.left - pad) * ratio));
    const y = Math.max(0, Math.floor(bufH - (bounds.bottom + pad) * ratio));
    const w = Math.min(bufW, Math.ceil((bounds.right + pad) * ratio)) - x;
    const h = Math.min(bufH, Math.ceil(bufH - (bounds.top - pad) * ratio)) - y;
    if (w > 0 && h > 0 && w * h <= 768 * 768) {
      return { x, y, w, h, leftCss: x / ratio, topCss: (bufH - y - h) / ratio };
    }
  }
  return null;
}

/**
 * Build local-coordinate SVG paths for the curved <textPath> spine and adaptive ribbon clipPath.
 */
export function buildTrackSvgPaths(geom, openAnim = 1, activeLegs = null) {
  const ox = geom.bounds.left;
  const oy = geom.bounds.top;
  const hw = geom.halfW;
  const legTopVis = (activeLegs ? activeLegs.legTop : geom.legTop) * openAnim;
  const legRightVis = (activeLegs ? activeLegs.legRight : geom.legRight) * openAnim;

  if (geom.barMode) {
    const lx = geom.cx - ox;
    const ly = geom.cy - oy;
    const ext = EXT_PX;
    const dSpine = `M ${(lx - legTopVis - ext).toFixed(2)} ${ly.toFixed(2)} L ${(lx + legRightVis + ext).toFixed(2)} ${ly.toFixed(2)}`;
    const x0 = lx - legTopVis;
    const x1 = lx + legRightVis;
    const dClip = [
      `M ${x0.toFixed(2)} ${(ly - hw).toFixed(2)}`,
      `L ${x1.toFixed(2)} ${(ly - hw).toFixed(2)}`,
      `A ${hw} ${hw} 0 0 1 ${x1.toFixed(2)} ${(ly + hw).toFixed(2)}`,
      `L ${x0.toFixed(2)} ${(ly + hw).toFixed(2)}`,
      `A ${hw} ${hw} 0 0 1 ${x0.toFixed(2)} ${(ly - hw).toFixed(2)}`,
      'Z',
    ].join(' ');
    return {
      dSpine,
      dClip,
      totalLen: (legTopVis + EXT_PX) + (legRightVis + EXT_PX),
      midLen: legTopVis + EXT_PX,
    };
  }

  const cx = geom.cx - ox;
  const cy = geom.cy - oy;
  const R = geom.R;
  const rIn = R - hw;
  const rOut = R + hw;
  const legTopExt = legTopVis + EXT_PX;
  const legRightExt = legRightVis + EXT_PX;

  const dSpine = [
    `M ${(cx - legTopExt).toFixed(2)} ${(cy - R).toFixed(2)}`,
    `L ${cx.toFixed(2)} ${(cy - R).toFixed(2)}`,
    `A ${R} ${R} 0 0 1 ${(cx + R).toFixed(2)} ${cy.toFixed(2)}`,
    `L ${(cx + R).toFixed(2)} ${(cy + legRightExt).toFixed(2)}`,
  ].join(' ');

  const dClip = [
    `M ${(cx - legTopVis).toFixed(2)} ${(cy - rOut).toFixed(2)}`,
    `L ${cx.toFixed(2)} ${(cy - rOut).toFixed(2)}`,
    `A ${rOut} ${rOut} 0 0 1 ${(cx + rOut).toFixed(2)} ${cy.toFixed(2)}`,
    `L ${(cx + rOut).toFixed(2)} ${(cy + legRightVis).toFixed(2)}`,
    `A ${hw} ${hw} 0 0 1 ${(cx + rIn).toFixed(2)} ${(cy + legRightVis).toFixed(2)}`,
    `L ${(cx + rIn).toFixed(2)} ${cy.toFixed(2)}`,
    `A ${rIn} ${rIn} 0 0 0 ${cx.toFixed(2)} ${(cy - rIn).toFixed(2)}`,
    `L ${(cx - legTopVis).toFixed(2)} ${(cy - rIn).toFixed(2)}`,
    `A ${hw} ${hw} 0 0 1 ${(cx - legTopVis).toFixed(2)} ${(cy - rOut).toFixed(2)}`,
    'Z',
  ].join(' ');

  return {
    dSpine,
    dClip,
    totalLen: legTopExt + geom.arcLen + legRightExt,
    midLen: legTopExt + 0.5 * geom.arcLen,
  };
}

const curveVS = `
  in vec3 position;
  void main() { gl_Position = vec4(position.xy, 0., 1.); }
`;

// Exact #dockBg smoked olive-obsidian glass + 1 px white gradient rim + live moving
// inner vernier ruler ticks + conformal -45 deg corner active capsule & lime detent pip.
const curveFS = `
precision highp float;
uniform sampler2D city;
uniform vec2 origin, crop, cropOriginCss, cornerCss, legsCss;
uniform float ratio, openK, R, halfW, scrollPos, stepPx, barMode;
uniform vec3 accent;
out vec4 fragColor;

float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec3 sampleCity(vec2 uv) {
  vec2 lo = 0.5 / crop;
  return texture(city, clamp(uv, lo, vec2(1.0) - lo)).rgb;
}

// Returns vec3(signedDist, signedArcFromApex, onInnerRim)
vec3 evalTrack(vec2 px) {
  float legT = legsCss.x * openK;
  float legR = legsCss.y * openK;

  if (barMode > 0.5) {
    vec2 a = vec2(cornerCss.x - legT, cornerCss.y);
    vec2 b = vec2(cornerCss.x + legR, cornerCss.y);
    float d = sdSegment(px, a, b) - halfW;
    float s = clamp(px.x - cornerCss.x, -legT, legR);
    float onInner = step(cornerCss.y, px.y) * step(a.x, px.x) * step(px.x, b.x);
    return vec3(d, s, onInner);
  }

  vec2 topEnd = vec2(cornerCss.x - legT, cornerCss.y - R);
  vec2 topJoin = vec2(cornerCss.x, cornerCss.y - R);
  vec2 rightJoin = vec2(cornerCss.x + R, cornerCss.y);
  vec2 rightEnd = vec2(cornerCss.x + R, cornerCss.y + legR);

  float dTop = sdSegment(px, topEnd, topJoin);
  float dRight = sdSegment(px, rightJoin, rightEnd);
  vec2 q = px - cornerCss;
  bool inQuad = (q.x >= 0.0 && q.y <= 0.0);
  float dArc = inQuad
    ? abs(length(q) - R)
    : min(length(px - topJoin), length(px - rightJoin));

  float dMin = min(min(dTop, dRight), dArc);
  float halfArc = 0.78539816 * R; // PI/4 * R
  float sFromApex;
  float onInner = 0.0;

  if (inQuad && dArc <= dTop && dArc <= dRight) {
    float ang = atan(q.y, q.x); // -PI/2 .. 0
    sFromApex = (ang + 0.78539816) * R;
    onInner = step(length(q), R);
  } else if (dTop <= dRight) {
    sFromApex = -halfArc - clamp(cornerCss.x - px.x, 0.0, legT);
    onInner = step(cornerCss.y - R, px.y) * step(topEnd.x, px.x) * step(px.x, cornerCss.x);
  } else {
    sFromApex = halfArc + clamp(px.y - cornerCss.y, 0.0, legR);
    onInner = step(px.x, cornerCss.x + R) * step(cornerCss.y, px.y) * step(px.y, rightEnd.y);
  }
  return vec3(dMin - halfW, sFromApex, onInner);
}

void main() {
  vec2 uv = (gl_FragCoord.xy - origin) / crop;
  vec2 px = cropOriginCss + vec2(uv.x, 1.0 - uv.y) * (crop / ratio);

  vec3 tr = evalTrack(px);
  float d = tr.x;
  float sApex = tr.y;
  float onInner = tr.z;
  if (d > 16.0) discard;

  float sh = exp(-max(0.0, d) * 0.24) * 0.28 * openK;
  if (d > 1.25) {
    if (sh < 0.004) discard;
    fragColor = vec4(0.02, 0.03, 0.02, sh);
    return;
  }

  // Smooth 9-tap frosted city backdrop matching #dockBg (zero neon blur smear)
  vec2 stepUv = (3.8 * ratio) / crop;
  vec3 blur = vec3(0.0);
  for (int ix = -1; ix <= 1; ix++) {
    for (int iy = -1; iy <= 1; iy++) {
      blur += sampleCity(uv + vec2(float(ix), float(iy)) * stepUv);
    }
  }
  blur /= 9.0;

  // Exact #dockBg linear-gradient(165deg, rgba(19,22,18,0.84), rgba(11,13,11,0.78))
  float gradT = clamp(uv.x * 0.45 + (1.0 - uv.y) * 0.55, 0.0, 1.0);
  vec3 dockTint = mix(vec3(19.0, 22.0, 18.0), vec3(11.0, 13.0, 11.0), gradT) / 255.0;
  vec3 glass = mix(blur, dockTint, mix(0.84, 0.78, gradT));

  // Exact 1 px white gradient hairline rim matching #dockRim (0.24 -> 0.07)
  float rim = exp(-pow((d + 0.55) / 0.62, 2.0));
  glass += vec3(1.0) * rim * mix(0.24, 0.07, gradT);

  // Moving inner vernier ruler ticks (tucked cleanly inside the inner rim facing #dock!)
  float movedS = sApex + scrollPos * stepPx;
  float tickStep = stepPx * 0.125; // 8 sub-divisions per schedule step (~9.5 px)
  float minorTick = smoothstep(0.84, 0.98, cos(movedS * (6.2831853 / tickStep)));
  float majorTick = smoothstep(0.95, 0.996, cos(movedS * (6.2831853 / (tickStep * 4.0))));
  float tickDepth = smoothstep(-4.8, -1.6, d) * (1.0 - smoothstep(-1.35, -0.6, d));
  float majorDepth = smoothstep(-6.2, -1.6, d) * (1.0 - smoothstep(-1.35, -0.6, d));
  glass += vec3(1.0) * onInner * (minorTick * tickDepth * 0.15 + majorTick * majorDepth * 0.22);

  // Conformal -45 deg corner active pill + crisp lime focal rim & center pointer ticks
  float focalPill = (1.0 - smoothstep(28.0, 37.0, abs(sApex))) * (1.0 - smoothstep(-3.5, -1.8, d));
  glass = mix(glass, glass + accent * 0.12, focalPill);
  float pillRim = (1.0 - smoothstep(26.0, 36.0, abs(sApex))) * rim;
  glass += accent * pillRim * 0.36;
  float pointer = exp(-pow(sApex / 1.12, 2.0)) * smoothstep(-5.8, -1.5, d);
  glass += accent * pointer * 0.94;

  // Seamless composite of glass over drop shadow (zero 1 px halo seam)
  float glassMask = (1.0 - smoothstep(-0.95, 1.15, d)) * openK;
  float outA = glassMask + sh * (1.0 - glassMask);
  if (outA <= 0.002) discard;
  vec3 outRgb = (glass * glassMask + vec3(0.02, 0.03, 0.02) * sh * (1.0 - glassMask)) / outA;
  fragColor = vec4(outRgb, outA);
}
`;

const SVG_NS = 'http://www.w3.org/2000/svg';

export function createCurveSelector(ctx, { trigger, container, dock, onSelect }) {
  const scope = ctx.resources.createScope('hud-curve');
  const listen = scope.trackListener;
  const renderer = ctx.renderer;
  const reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion:reduce)') : { matches: false };

  let open = false;
  let openAnim = 0;
  let activeIdx = 1; // Friday default
  let scrollPos = 1;
  let scrollGoal = 1;
  let legTopAnim = -1;
  let legRightAnim = -1;
  let snapTimer = 0;
  let lastFrameMs = 0;
  let dragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragStartGoal = 1;
  let dragPointerId = -1;

  // WebGL2 state (lazily created on first open; 0 GPU cost when closed)
  let mesh = null, material = null, uniforms = null, cityTex = null;
  let cityW = 0, cityH = 0, failed = false;
  const viewport = new THREE.Vector4();
  const scissor = new THREE.Vector4();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const items = JAKARTA_SCHEDULE_MODES;
  let svgEl = null, spinePath = null, clipPathShape = null, hitPath = null, fallbackFill = null;
  const textEntries = [];

  function useWebGL() {
    return !failed && !reduced.matches && !document.hidden &&
      Boolean(renderer?.isWebGLRenderer) && !renderer.getContext?.().isContextLost?.();
  }

  function buildDom() {
    if (!container || typeof document === 'undefined' || !document.createElementNS) return;
    container.textContent = '';
    svgEl = document.createElementNS(SVG_NS, 'svg');
    svgEl.setAttribute('class', 'sched-curve-svg');

    const defs = document.createElementNS(SVG_NS, 'defs');
    spinePath = document.createElementNS(SVG_NS, 'path');
    spinePath.setAttribute('id', 'schedSpinePath');
    spinePath.setAttribute('fill', 'none');

    const clip = document.createElementNS(SVG_NS, 'clipPath');
    clip.setAttribute('id', 'schedRibbonClip');
    clipPathShape = document.createElementNS(SVG_NS, 'path');
    clip.appendChild(clipPathShape);

    defs.appendChild(spinePath);
    defs.appendChild(clip);
    svgEl.appendChild(defs);

    // Fallback smoked-glass shape (hidden when WebGL2 is active; shown only in CSS fallback)
    fallbackFill = document.createElementNS(SVG_NS, 'path');
    fallbackFill.setAttribute('class', 'sched-fallback-ribbon');
    svgEl.appendChild(fallbackFill);

    // Transparent hit-only path restricted strictly to the 34 px curved ribbon:
    // captures wheel & drag-scrub while letting clicks outside pass straight through to the 3D map!
    hitPath = document.createElementNS(SVG_NS, 'path');
    hitPath.setAttribute('class', 'sched-hit-ribbon');
    hitPath.setAttribute('fill', 'transparent');
    svgEl.appendChild(hitPath);

    // Curved typography group (pointer-events: none -> strictly scroll-only, click disabled!)
    const grp = document.createElementNS(SVG_NS, 'g');
    grp.setAttribute('clip-path', 'url(#schedRibbonClip)');
    grp.setAttribute('class', 'sched-curved-group');
    textEntries.length = 0;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const g = document.createElementNS(SVG_NS, 'g');
      const txt = document.createElementNS(SVG_NS, 'text');
      txt.setAttribute('class', 'sched-curved-txt');
      txt.setAttribute('role', 'option');
      txt.setAttribute('aria-selected', String(i === activeIdx));
      const tp = document.createElementNS(SVG_NS, 'textPath');
      tp.setAttribute('href', '#schedSpinePath');
      tp.setAttribute('startOffset', '50%');
      tp.textContent = item.label;
      txt.appendChild(tp);

      const dot = document.createElementNS(SVG_NS, 'circle');
      dot.setAttribute('r', '1.35');
      dot.setAttribute('class', 'sched-curved-dot');

      g.appendChild(txt);
      g.appendChild(dot);
      grp.appendChild(g);
      textEntries.push({ g, txt, tp, dot });
    }
    svgEl.appendChild(grp);
    container.appendChild(svgEl);
  }

  function getGeom() {
    if (!dock?.getBoundingClientRect) return null;
    const dr = dock.getBoundingClientRect();
    if (!dr.width || !dr.height) return null;
    const br = trigger?.getBoundingClientRect ? trigger.getBoundingClientRect() : null;
    return computeCurveGeometry(dr, br, innerWidth, innerHeight);
  }

  function currentLegs(geom) {
    const target = computeAdaptiveLegs(scrollPos, items.length, geom);
    if (legTopAnim < 0 || reduced.matches) {
      legTopAnim = target.legTop;
      legRightAnim = target.legRight;
    }
    return { legTop: legTopAnim, legRight: legRightAnim };
  }

  function syncSvg(geom, legs = null) {
    if (!container || !svgEl || !geom) return;
    const activeLegs = legs || currentLegs(geom);
    const b = geom.bounds;
    container.style.left = b.left + 'px';
    container.style.top = b.top + 'px';
    container.style.width = b.width + 'px';
    container.style.height = b.height + 'px';
    container.classList.toggle('bar-mode', geom.barMode);
    container.classList.toggle('fallback-glass', !useWebGL());

    svgEl.setAttribute('viewBox', `0 0 ${b.width} ${b.height}`);
    const { dSpine, dClip, totalLen, midLen } = buildTrackSvgPaths(geom, openAnim, activeLegs);
    spinePath.setAttribute('d', dSpine);
    clipPathShape.setAttribute('d', dClip);
    hitPath.setAttribute('d', dClip);
    fallbackFill.setAttribute('d', dClip);

    const slots = evaluateCurveLayout(items.length, scrollPos, geom, openAnim, activeLegs);
    const topHalfVis = Math.max(1, activeLegs.legTop * openAnim + 0.5 * geom.arcLen - 16);
    const rightHalfVis = Math.max(1, activeLegs.legRight * openAnim + 0.5 * geom.arcLen - 16);
    const hasPointAtLen = typeof spinePath.getPointAtLength === 'function';

    for (let i = 0; i < textEntries.length; i++) {
      const s = slots[i];
      const entry = textEntries[i];
      entry.txt.setAttribute('aria-selected', String(i === activeIdx));
      entry.txt.classList.toggle('active', s.focused);
      if (!s.visible) {
        entry.g.style.opacity = '0';
        continue;
      }
      entry.g.style.opacity = s.opacity.toFixed(3);
      entry.tp.setAttribute('startOffset', s.startOffsetPct.toFixed(3) + '%');

      const dotOffset = s.offset + geom.stepPx * 0.5;
      const dotLimit = (dotOffset < 0 ? topHalfVis : rightHalfVis) * 0.92;
      if (hasPointAtLen && i < items.length - 1 && Math.abs(dotOffset) < dotLimit) {
        const len = Math.max(0, Math.min(totalLen, midLen + dotOffset));
        const pt = spinePath.getPointAtLength(len);
        entry.dot.setAttribute('cx', pt.x.toFixed(1));
        entry.dot.setAttribute('cy', pt.y.toFixed(1));
        entry.dot.style.opacity = (s.opacity * 0.72).toFixed(3);
      } else {
        entry.dot.style.opacity = '0';
      }
    }
  }

  function commitIndex(idx, playAudio = true) {
    const clamped = Math.max(0, Math.min(items.length - 1, Math.round(idx)));
    const changed = clamped !== activeIdx;
    activeIdx = clamped;
    if (changed) {
      if (playAudio) ctx.audio?.playUiTick?.('seg');
      onSelect?.(items[clamped]);
    }
    const geom = getGeom();
    if (geom) syncSvg(geom);
  }

  function scheduleDetentSnap() {
    clearTimeout(snapTimer);
    snapTimer = setTimeout(() => {
      const target = Math.max(0, Math.min(items.length - 1, Math.round(scrollGoal)));
      scrollGoal = target;
      commitIndex(target, true);
    }, 110);
  }

  function initWebGL() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    uniforms = {
      city: { value: null },
      origin: { value: new THREE.Vector2() },
      crop: { value: new THREE.Vector2() },
      cropOriginCss: { value: new THREE.Vector2() },
      cornerCss: { value: new THREE.Vector2() },
      legsCss: { value: new THREE.Vector2() },
      ratio: { value: 1 },
      openK: { value: 0 },
      R: { value: SPINE_R },
      halfW: { value: HALF_W },
      scrollPos: { value: 1 },
      stepPx: { value: STEP_PX },
      barMode: { value: 0 },
      accent: { value: new THREE.Color('#c9f23b').convertLinearToSRGB() },
    };
    material = new THREE.RawShaderMaterial({
      name: 'HudCurveGlass',
      vertexShader: curveVS,
      fragmentShader: curveFS,
      uniforms,
      glslVersion: THREE.GLSL3,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      transparent: true,
      blending: THREE.NormalBlending,
    });
    mesh = new THREE.Mesh(geo, material);
    mesh.frustumCulled = false;
  }

  function ensureCityTex(w, h) {
    if (cityTex && cityW === w && cityH === h) return cityTex;
    cityTex?.dispose();
    cityTex = new THREE.FramebufferTexture(w, h);
    cityTex.minFilter = THREE.LinearFilter;
    cityTex.magFilter = THREE.LinearFilter;
    cityW = w;
    cityH = h;
    return cityTex;
  }

  function render() {
    if (!open && openAnim <= 0.002) {
      if (container && !container.hidden) container.hidden = true;
      lastFrameMs = 0;
      return;
    }
    const now = performance.now();
    const dt = lastFrameMs ? Math.min(0.05, Math.max(0.001, (now - lastFrameMs) / 1000)) : 0.016;
    lastFrameMs = now;

    const goal = open ? 1 : 0;
    if (reduced.matches) {
      openAnim = goal;
      scrollPos = scrollGoal;
    } else {
      openAnim += (goal - openAnim) * Math.min(1, dt * (open ? 13.5 : 15.5));
      if (Math.abs(goal - openAnim) < 0.003) openAnim = goal;
      scrollPos += (scrollGoal - scrollPos) * Math.min(1, dt * 15.0);
      if (Math.abs(scrollGoal - scrollPos) < 0.002) scrollPos = scrollGoal;
    }

    if (!open && openAnim <= 0.002) {
      openAnim = 0;
      if (container) container.hidden = true;
      return;
    }

    const geom = getGeom();
    if (!geom) return;
    if (container && container.hidden) container.hidden = false;

    const targetLegs = computeAdaptiveLegs(scrollPos, items.length, geom);
    if (legTopAnim < 0 || reduced.matches) {
      legTopAnim = targetLegs.legTop;
      legRightAnim = targetLegs.legRight;
    } else {
      const kLeg = Math.min(1, dt * 13.0);
      legTopAnim += (targetLegs.legTop - legTopAnim) * kLeg;
      legRightAnim += (targetLegs.legRight - legRightAnim) * kLeg;
      if (Math.abs(targetLegs.legTop - legTopAnim) < 0.08) legTopAnim = targetLegs.legTop;
      if (Math.abs(targetLegs.legRight - legRightAnim) < 0.08) legRightAnim = targetLegs.legRight;
    }
    const activeLegs = { legTop: legTopAnim, legRight: legRightAnim };

    syncSvg(geom, activeLegs);

    if (!useWebGL() || renderer.getRenderTarget()) return;

    const ratio = renderer.getPixelRatio();
    const bufW = renderer.domElement.width;
    const bufH = renderer.domElement.height;
    const box = curveCrop(geom.bounds, ratio, bufW, bufH);
    if (!box) return;

    const oldClear = renderer.autoClear;
    const oldTest = renderer.getScissorTest();
    renderer.getViewport(viewport);
    renderer.getScissor(scissor);
    try {
      if (!mesh) initWebGL();
      const tex = ensureCityTex(box.w, box.h);
      renderer.copyFramebufferToTexture(tex, box);

      const u = uniforms;
      u.city.value = tex;
      u.origin.value.set(box.x, box.y);
      u.crop.value.set(box.w, box.h);
      u.cropOriginCss.value.set(box.leftCss, box.topCss);
      u.cornerCss.value.set(geom.cx, geom.cy);
      u.legsCss.value.set(activeLegs.legTop, activeLegs.legRight);
      u.ratio.value = ratio;
      u.openK.value = openAnim;
      u.R.value = geom.R;
      u.halfW.value = geom.halfW;
      u.scrollPos.value = scrollPos;
      u.stepPx.value = geom.stepPx;
      u.barMode.value = geom.barMode ? 1 : 0;

      renderer.autoClear = false;
      renderer.setScissorTest(true);
      renderer.setViewport(box.x / ratio, box.y / ratio, box.w / ratio, box.h / ratio);
      renderer.setScissor(box.x / ratio, box.y / ratio, box.w / ratio, box.h / ratio);
      renderer.render(mesh, camera);
    } catch (err) {
      console.warn('[HUD] Curve WebGL unavailable, falling back to CSS glass', err);
      failed = true;
      container?.classList.add('fallback-glass');
    } finally {
      renderer.autoClear = oldClear;
      renderer.setViewport(viewport);
      renderer.setScissor(scissor);
      renderer.setScissorTest(oldTest);
    }
  }

  function openCurve() {
    if (open) return;
    if (dock?.inert || dock?.classList?.contains?.('collapsed')) return;
    open = true;
    scrollGoal = activeIdx;
    scrollPos = activeIdx;
    legTopAnim = -1;
    legRightAnim = -1;
    if (trigger) trigger.setAttribute('aria-expanded', 'true');
    if (container) {
      container.hidden = false;
      if (!useWebGL()) {
        openAnim = 1;
        const geom = getGeom();
        if (geom) syncSvg(geom);
      }
    }
    ctx.audio?.playUiTick?.('btn');
  }

  function close(immediate = false) {
    if (!open && openAnim <= 0) return;
    clearTimeout(snapTimer);
    open = false;
    dragging = false;
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
    if (immediate || !useWebGL() || reduced.matches) {
      openAnim = 0;
      if (container) container.hidden = true;
    }
  }

  function toggle() {
    if (open) {
      ctx.audio?.playUiTick?.('btn');
      close();
    } else {
      openCurve();
    }
  }

  function setSelection(dayMode, eventMode) {
    activeIdx = resolveScheduleIndex(dayMode, eventMode);
    scrollGoal = activeIdx;
    if (!open) scrollPos = activeIdx;
    const geom = getGeom();
    if (open && geom) syncSvg(geom);
  }

  buildDom();

  if (trigger) listen(trigger, 'click', (e) => { e.stopPropagation(); toggle(); });

  // Strictly scroll-only interaction on the curved ribbon (zero click selection!)
  if (hitPath) {
    listen(hitPath, 'wheel', (e) => {
      if (!open) return;
      e.preventDefault();
      e.stopPropagation();
      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      const step = Math.abs(delta) >= 35 ? Math.sign(delta) : delta * 0.014;
      const next = scrollGoal + step;
      // Subtle rubber-band resistance at either boundary (0 / N-1) that springs cleanly back.
      const maxIdx = items.length - 1;
      scrollGoal = next < 0 ? Math.max(-0.22, next * 0.32) : next > maxIdx ? Math.min(maxIdx + 0.22, maxIdx + (next - maxIdx) * 0.32) : next;
      commitIndex(Math.round(scrollGoal), true);
      scheduleDetentSnap();
    }, { passive: false });

    listen(hitPath, 'pointerdown', (e) => {
      if (!open) return;
      e.stopPropagation();
      dragging = true;
      dragPointerId = e.pointerId;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragStartGoal = scrollGoal;
      container?.classList.add('dragging');
    });

    listen(hitPath, 'click', (e) => {
      // Explicitly swallow clicks on the ribbon so items are never click-selected.
      e.stopPropagation();
    });

    listen(window, 'pointermove', (e) => {
      if (!dragging || e.pointerId !== dragPointerId) return;
      const geom = getGeom();
      const deltaPx = geom?.barMode
        ? (e.clientX - dragStartX)
        : ((e.clientX - dragStartX) * 0.7071 + (e.clientY - dragStartY) * 0.7071);
      const raw = dragStartGoal - deltaPx / 54;
      const maxIdx = items.length - 1;
      scrollGoal = raw < 0 ? Math.max(-0.24, raw * 0.30) : raw > maxIdx ? Math.min(maxIdx + 0.24, maxIdx + (raw - maxIdx) * 0.30) : raw;
      commitIndex(Math.round(scrollGoal), true);
    });

    const endDrag = (e) => {
      if (!dragging || (e.pointerId !== undefined && e.pointerId !== dragPointerId)) return;
      dragging = false;
      dragPointerId = -1;
      container?.classList.remove('dragging');
      const target = Math.max(0, Math.min(items.length - 1, Math.round(scrollGoal)));
      scrollGoal = target;
      commitIndex(target, true);
    };
    listen(window, 'pointerup', endDrag);
    listen(window, 'pointercancel', endDrag);
  }

  listen(window, 'pointerdown', (e) => {
    if (!open) return;
    if (e.target === hitPath || trigger?.contains(e.target)) return;
    close();
  }, true);

  listen(window, 'keydown', (e) => {
    if (!open || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key === 'Escape' || e.key === 'Enter') {
      close();
      trigger?.focus?.({ preventScroll: true });
      e.preventDefault();
      e.stopImmediatePropagation();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      scrollGoal = Math.min(items.length - 1, activeIdx + 1);
      commitIndex(scrollGoal, true);
      e.preventDefault();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      scrollGoal = Math.max(0, activeIdx - 1);
      commitIndex(scrollGoal, true);
      e.preventDefault();
    }
  }, true);

  listen(window, 'resize', () => {
    if (!open) return;
    const geom = getGeom();
    if (geom) syncSvg(geom);
  });

  ctx.renderHudCurve = render;
  ctx.closeScheduleCurve = close;

  scope.trackCleanup(() => {
    clearTimeout(snapTimer);
    close(true);
    ctx.renderHudCurve = undefined;
    ctx.closeScheduleCurve = undefined;
    mesh?.geometry.dispose();
    material?.dispose();
    cityTex?.dispose();
    cityTex = null;
  });

  return {
    open: openCurve,
    close,
    toggle,
    isOpen: () => open,
    setSelection,
    getActiveItem: () => items[activeIdx],
    getItems: () => items,
    render,
    dispose: scope.dispose,
  };
}

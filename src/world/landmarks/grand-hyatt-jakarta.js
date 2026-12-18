import { put3DStackedText } from './text-3d.js';
import { buildSpaceframeSkylight, buildLouveredMepYard } from './tectonic-grammar.js';

// Local coordinates in metres. See docs/research/grand-hyatt-jakarta.md for
// the photographed elevations and which dimensions are interpretations.
const GUEST_BASE = 24.3;
const PITCH = 4.05;
const CROWN = 125;
const STEP = 12.5;
export function hyattWingFrames(frame) {
  // Quarter turn down the SW wing reverses the plaza-facing normal.
  return [frame(-602.5, 1130.5, Math.PI / 2), frame(-581.5, 1109.5, 0)];
}

export function buildHyattTower(ctx, m, fid, left, right) {
  const { LMK, LK, state, FT } = ctx;
  const { frame, box, cyl, ext, hollowParapet, recessedBayGrid } = LK;
  const put = (mat, geom) => LMK.put(mat, geom, fid);
  const shrubs = window.__EXTRA_SHRUBS;
  const roofGlass = { curb: m.light, frame: m.dark, glass: m.skylight };

  function terrace(f, y, side) {
    // Glass awning and paired seats at the high wall. Keep the middle of the
    // terrace open between the end rail and the access door.
    put(m.glass, box(f, -6.21, 0, y, 0.23, 3.45, 9));
    put(m.skylight, box(f, -4.28, 0, y + 3.34, 4, 0.15, 10.1));
    for (const v of [-5, -2.5, 0, 2.5, 5]) {
      put(m.silver, box(f, -4.28, v, y + 3.43, 4.15, 0.18, 0.13));
      if (v % 5 === 0) put(m.light, box(f, -2.37, v, y, 0.22, 3.44, 0.22));
    }
    put(m.light, box(f, -2.37, 0, y + 3.07, 0.25, 0.39, 10.2));
    for (const s of [-1, 1]) {
      put(m.teak, box(f, -5.32, s * 2.65, y, 1.08, 0.49, 2.35));
      put(m.cushion, box(f, -5.32, s * 2.65, y + 0.49, 1.02, 0.19, 2.26));
      put(m.cushion, box(f, -5.75, s * 2.65, y + 0.62, 0.22, 0.59, 2.26));
      put(m.teak, box(f, -3.69, s * 2.65, y, 0.78, 0.44, 1.27));
      put(m.light, box(f, 0, s * 6.22, y, 10.95, 0.58, 1.78));
      put(m.soil, box(f, 0, s * 6.22, y + 0.58, 10.63, 0.04, 1.47));
      for (let u = -4.8; u < 5; u += 1.2) {
        const [x,z] = f.P(u, s * 6.22);
        shrubs.push([x,y + 0.58,z,u,1.02,1.1,1.03,0.14,0.43,0.16]);
      }
    }
    // The palm-topped suite is visible at photo left; its exact placement
    // and fountain dimensions are inferred, not duplicated on both ends.
    if (side === -1) {
      put(m.light, box(f, 2.45, 0, y, 2.95, 0.65, 8.2));
      put(m.pool, box(f, 2.45, 0, y + 0.65, 2.64, 0.06, 7.84));
      put(m.light, box(f, 3.15, 0, y + 0.65, 1.16, 0.84, 5.55));
      put(m.pool, box(f, 3.15, 0, y + 1.49, 1.0, 0.055, 5.35));
      for (const s of [-1, 1]) {
        const [x,z] = f.P(2.9, s * 6.22);
        state.EXTRA_TREES.push([x,z,3,0.38,s,3,y + 0.58]);
      }
    }
  }

  for (const [wing, front] of [[left, -1], [right, 1]]) {
    const yaw = wing.a;
    for (let i = 0; i < 3; i++) {
      const f = frame(...wing.P((i + 0.5) * STEP, 0), yaw);
      const floors = 22 - 2 * i;
      const top = GUEST_BASE + floors * PITCH;
      const roof = top + 5.1;
      const half = STEP / 2, depth = 10.5 - i * 0.9;
      // Keep the opaque plate *inside* BOTH window lines. A full-depth slab
      // here used to hide every pane of the guest floors and the atrium.
      put(m.stone, box(f, 0, 0, -0.2, STEP, roof + 0.2, 2 * (depth - 0.78)));
      for (const s of [-1, 1]) {
        put(m.stone, box(f, 0, s * (depth - 0.42), -0.2, STEP, GUEST_BASE + 0.2, 0.84));
        put(m.stone, box(f, 0, s * (depth - 0.42), top, STEP, roof - top, 0.84));
        if (s !== front) {
          recessedBayGrid(LMK, f, {
            u0: -half + 0.35, u1: half - 0.35, y0: GUEST_BASE, y1: top + 0.76,
            vFace: s * depth, outDir: s, cols: 4, floors, pierW: 0.68, spandrelH: 0.76,
            recessD: 0.65, sillD: 0, wallMat: m.stone, glassMat: m.rooms, fid,
          });
          continue;
        }
        // The bays facing the roundabout bow outward. Continuous folded glass
        // behind the spandrels keeps the room count independent of mesh count.
        const bay = STEP / 4;
        for (let c = 0; c < 4; c++) {
          const u = (c - 1.5) * bay;
          const pane = [[-1.24,-0.83],[1.24,-0.83],[1.24,-0.39],[0,0.036],[-1.24,-0.39]];
          put(m.rooms, ext([pane.map(([dx,d]) => f.P(u + dx, s * (depth + d)))], GUEST_BASE, top));
          put(m.bronze, box(f, u, s * (depth + 0.045), GUEST_BASE, 0.074, top - GUEST_BASE, 0.09));
        }
        for (let c = 0; c <= 4; c++) {
          const outer = c === 0 || c === 4;
          const u = (c - 2) * bay + (outer ? (c === 0 ? 0.17 : -0.17) : 0);
          put(m.stone, box(f, u, s * (depth - 0.38), GUEST_BASE, outer ? 0.39 : 0.72, roof - GUEST_BASE, 0.96));
          if (!outer) put(m.jamb, box(f, u, s * (depth + 0.102), GUEST_BASE, 0.37, roof - GUEST_BASE, 0.12));
        }
        for (let n = 0; n <= floors; n++) {
          put(m.stone, box(f, 0, s * (depth - 0.32), GUEST_BASE + n * PITCH, STEP, 0.86, 0.8));
        }
      }
      const ring = [[-half,-depth],[half,-depth],[half,depth],[-half,depth]].map(p => f.P(...p));
      put(i === 2 ? m.paving : m.roof, box(f, 0, 0, roof - 0.08, STEP - 0.42, 0.2, 2 * depth - 0.42));
      put(m.light, hollowParapet(ring, roof - 0.12, roof + 1.25, 0, 0.45));
      put(m.silver, hollowParapet(ring, roof + 1.25, roof + 1.4, 0.04, 0.18));
      if (i === 0) {
        buildLouveredMepYard(LMK, LK, f, {
          u: 0, v: 0, yRoof: roof + 0.1, w: 8.7, d: 11.2, h: 2.25, nFans: 2, withDucts: true,
        }, { pad: m.concrete, screen: m.light, dark: m.dark, pipe: m.silver }, fid);
      } else if (i === 1) {
        buildSpaceframeSkylight(LMK, LK, { kind: 'barrel', cx: f.cx, cz: f.cz, yRoof: roof + 0.1,
          ang: yaw, len: 10.1, span: 11.4, rise: 3.85, curbH: 1.4, nRibs: 8 }, roofGlass, fid);
      } else {
        terrace(f, roof + 0.12, front);
        // At the end of each wing the photo shows one narrow recessed
        // glazed return facing Bundaran HI, not bands across the solid wall.
        const end = half + 3.1, endFace = end + 3.1;
        const v0 = front === 1 ? 1.0 : -4.25, v1 = v0 + 3.25;
        put(m.stone, box(f, end - 0.19, 0, -0.2, 5.82, roof + 1.44, 2 * depth));
        for (const [a,b] of [[-depth,v0],[v1,depth]]) {
          put(m.stone, box(f, endFace - 0.19, (a+b)/2, -0.2, 0.38, roof + 1.44, b-a));
        }
        put(m.stone, box(f, endFace - 0.19, (v0+v1)/2, -0.2, 0.38, GUEST_BASE + 0.2, v1-v0));
        put(m.stone, box(f, endFace - 0.19, (v0+v1)/2, top, 0.38, roof + 1.24 - top, v1-v0));
        put(m.rooms, box(f, endFace - 0.27, (v0+v1)/2, GUEST_BASE, 0.16, top - GUEST_BASE, v1-v0));
        for (const v of [v0 + 0.09, (v0+v1)/2, v1 - 0.09]) {
          put(m.bronze, box(f, endFace - 0.13, v, GUEST_BASE, 0.13, top - GUEST_BASE, 0.10));
        }
        for (let n = 0; n < floors; n++) {
          const y = GUEST_BASE + n * PITCH;
          put(m.stone, box(f, endFace - 0.1, (v0+v1)/2, y, 0.19, 0.39, v1-v0));
        }
      }
    }
  }

  // The core has a flat SE facet, not a square hidden behind the V joint.
  const core = frame(-599.5, 1112.5, -Math.PI / 4);
  const face = 25.5 * Math.SQRT1_2;
  const ring = [[-613.5,1098.4],[-581.5,1098.4],[-581.5,1120],
    [-592,1130.5],[-613.5,1130.5]];
  put(m.stone, ext([ring], -0.2, CROWN));
  put(m.roof, ext([ring], CROWN, CROWN + 0.13));
  put(m.light, hollowParapet(ring, CROWN + 0.08, CROWN + 1.04, 0.04, 0.53));
  put(m.rooms, box(core, 0, face + 0.04, GUEST_BASE, 5.22, 22 * PITCH, 0.2));
  for (const s of [-1,1]) {
    put(m.jamb, box(core, 2.72 * s, face + 0.07, GUEST_BASE, 0.48, 22 * PITCH, 0.49));
    put(m.stone, box(core, 5.04 * s, face + 0.23, GUEST_BASE, 4.25, 22 * PITCH, 0.6));
  }
  for (let n = 0; n <= 22; n++) {
    put(m.light, box(core, 0, face + 0.12, GUEST_BASE + n * PITCH, 5.15, 0.4, 0.22));
  }
  buildSpaceframeSkylight(LMK, LK, {
    kind: 'octagonal', cx: -599.5, cz: 1112.5, yRoof: CROWN + 0.1, ang: Math.PI / 8,
    radius: 7.4, rise: 2.2, curbH: 0.75,
  }, { ...roofGlass, frame: m.silver, glow: m.glow }, fid);
  for (const u of [-7.8,7.8]) {
    const [x,z] = core.P(u,-7.8);
    put(m.silver, cyl(x,z,CROWN + 0.12,7.22,0.14,0.06,6));
    put(m.beacon, cyl(x,z,CROWN + 7.34,0.32,0.15,0.15,6));
  }
  const [x,z] = core.P(0, face);
  put3DStackedText(LMK, ['GRAND','HYATT'].map(text => ({
    text, mat: m.crown, charH: 2.06, depth: 0.48, track: 0.22,
  })), x, CROWN - 3.2, z, ...core.v, fid, { maxWidth: 12.5, lineGap: 0.82, embed: 0.12 });
  if (fid >= 0) Object.assign(FT[fid], { top: CROWN + 8, hTxt: '±125 m · 26 plantas',
    hSrc: 'Grand Hyatt Jakarta · sayap berundak, Penthouse Glass Terrace, Fountain Lounge, dan taman laguna Club Olympus di atas podium barat.' });
}


import * as THREE from 'three';
import { computeWallAlignedOBB, PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { putProfiledHipRoof } from './tectonic-grammar.js';
import { put3DText } from './text-3d.js';

// Plaza BII and Bawaslu face each other across the Thamrin axis. +v always
// faces the avenue, +u goes to the viewer's right. Both atlas variants use
// the same measured walls, but not the same vertex order. See research notes.
function site(ctx, { ring, fid }, eastBank) {
  const b = computeWallAlignedOBB(ring);
  const a = b.a + Math.round((Math.PI / 2 - b.a) / (Math.PI / 2)) * Math.PI / 2;
  const f = ctx.LK.frame(b.boxCx, b.boxCz, eastBank ? a : a - Math.PI);
  const put = (m, g) => ctx.LMK.put(m, g, fid);
  const block = (m, ...args) => put(m, ctx.box(f, ...args));
  const slab = (m, points, lo, hi) => put(m, ctx.ext([points.map(([u,v]) => f.P(u,v))], lo, hi));
  const drum = (m, u, v, y, h, rb, rt = rb, n = 12) => put(m, ctx.cyl(...f.P(u,v), y, h, rb, rt, n));
  const letters = (m, text, u, v, y, size, depth) => {
    const [x, z] = f.P(u, v);
    put3DText(ctx.LMK, m, text, x, y, z, ...f.v, size, depth, fid, 0.09, 0.06);
  };
  const curb = (m, points, y, h) => {
    const r = points.map(([u,v])=>f.P(u,v));
    put(m, ctx.LK.hollowParapet(ctx.orient([r])[0], y-.03, y+h, 0, .34));
  };
  return { f, put, block, slab, drum, letters, curb };
}

// A shallow vestibule, paired sliding leaves, and a sheltered, unobstructed
// walk up to the entrance. The drop-off itself belongs to the road network.
function door({ block }, m, u, v, h) {
  block(m.glass, u, v + .12, .16, 7.6, h, .36);
  block(m.metal, u, v + .36, h + .05, 7.9, .22, .65);
  block(m.stone, u, v + .72, .10, 7.85, .10, 1.52);
  for (const x of [-3.76, -1.88, 0, 1.88, 3.76])
    block(m.metal, u + x, v + .33, .2, .11, h - .15, .15);
  for (const x of [-.25, .25]) block(m.metal, u + x, v + .42, 1.02, .07, 1.04, .11);
}

function arrival(s, m) {
  const { block, slab, drum } = s;
  // The westward 19.5 m nib in the atlas is a low arrival, not 39 floors.
  block(m.dark, 3, 17.5, .11, 20.6, 6.9, 11);
  door(s, m, 3, 23, 3.85);
  for (const u of [-6, -3, 9, 12]) block(m.metal, u, 23.05, .11, .16, 5.1, .18);
  // Rounded outer corners cut back clear of both returns of the service loop.
  const canopy = d => {
    const p = [[-7.9+d, 21], [13.9-d, 21]];
    for (const side of [1, -1]) for (let i=0; i<=6; ++i) {
      const t = (side > 0 ? i : 6-i) * Math.PI/12;
      p.push([3 + side*(7.4+(3.5-d)*Math.cos(t)), 32+(3.5-d)*Math.sin(t)]);
    }
    return p;
  };
  slab(m.cream, canopy(0), 5.12, 5.8);
  slab(m.stone, canopy(.45), 5.79, 5.87);
  s.curb(m.cream, canopy(.11), 5.8, .24);
  for (const v of [26,29,32]) block(m.metal, 3, v, 5.86, 20.36, .035, .08);
  block(m.granite, 3, 18.2, 6.98, 21.2, .52, 10.8);
  for (const u of [-4.55,10.55]) {
    drum(m.stone, u, 31.6, .1, .5, .52);
    drum(m.metal, u, 31.6, .57, 4.57, .32);
    drum(m.cream, u, 31.6, 4.67, .47, .33, .82);
  }
  for (const u of [-6.5, -3, 1, 5, 9, 12.5]) for (const v of [24.9, 27.4, 30.1, 32.8])
    drum(m.white, u, v, 5.06, .08, .18, .18, 8);
}

// One penthouse and pad, in the shaft frame and under the tower's own FID.
// The old CFD overlay used the centroid of the arrival + tower together.
function crown(s, m) {
  const { f, block, drum, put, letters } = s;
  block(m.granite, 0, -9.5, 149.95, 41.6, 5.25, 46.6);
  for (const side of [-1,1]) {
    block(m.cream, side*18.97, 13.8, 150, 2.03, 5.28, 1.55);
    block(m.granite, side*17.2, 11.14, 155.13, 1.52, 1.92, 1.88);
    block(m.cream, side*16.63, -9.5, 157.26, .39, .56, 40.51);
  }
  letters(m.red, 'SINAR MAS', 0, 13.8, 150.92, 3.24, .38);
  block(m.dark, 0, -9.5, 155.18, 36.4, 1.66, 40.8);
  block(m.cream, 0, -9.5, 156.82, 37.2, .48, 41.6);
  drum(m.granite, 0, -9.5, 157.26, 1.76, 14.3, 15.5, 32);
  drum(m.metal, 0, -9.5, 158.98, .66, 15.6, 15.6, 32);
  drum(m.green, 0, -9.5, 159.61, .59, 14.9, 14.9, 32);
  const [x,z] = f.P(0,-9.5);
  put(m.white, new THREE.RingGeometry(10.1,10.62,40).rotateX(-Math.PI/2).translate(x,160.27,z));
  for (const u of [-2.45,2.45]) block(m.white, u, -9.5, 160.19, 1.1, .11, 7.9);
  block(m.white, 0, -9.5, 160.19, 3.8, .11, 1.1);
}

function shaft(s, m) {
  const { block, slab } = s;
  // Deep shoulders and narrower returns on the side elevations. Stone
  // courses follow the profile instead of terminating inside corner columns.
  const shell = d => {
    const half = [[-16+d,14.9-d],[16-d,14.9-d],[16-d,13.6-d],[21.6-d,13.6-d],
      [21.6-d,7.1-d],[20.5-d,7.1-d],[20.5-d,-26.1+d],[21.6-d,-26.1+d],
      [21.6-d,-32.6+d],[16-d,-32.6+d],[16-d,-33.9+d],[-16+d,-33.9+d]];
    return half.concat(half.slice(2,-2).reverse().map(([u,v]) => [-u,v]));
  };
  block(m.dark, 0, -9.5, .1, 39.6, 6.95, 44.5);
  arrival(s,m);
  slab(m.glass, shell(.57), 7, 149.6);
  for (let level = 1; level <= 38; ++level) {
    const y = 7 + (level-1) * 142 / 38;
    slab(m.granite, shell(0), y, y + (level === 1 ? 1.58 : 1.79));
  }
  for (const side of [-1,1]) {
    for (const v of [-29.6,10.6]) {
      block(m.granite, side*19.75, v, .12, 2.4, 149.2, 6.3);
      block(m.cream, side*21.25, v, 7, .96, 142.6, 2.6);
    }
    for (const v of [-33.36,14.36])
      block(m.granite, side*15.15, v, 7.05, 1.19, 142.3, 1.37);
  }
  slab(m.cream, shell(-.16), 149.32, 150);
  crown(s,m);
}

function wings(s, m, north) {
  const { block, slab } = s;
  // North building returns around an open court, south one runs at an
  // independent angle. Resolve both in the actual frame of their own lot.
  const profile = d => north ?
    [[-2+d,37.8-d],[28.6-d,37.8-d],[28.6-d,-37.5+d],[-28.7+d,-37.5+d],
     [-28.7+d,-3.3-d],[-2+d,-3.3-d]] :
    [[-13+d,29-d],[13-d,29-d],[13-d,-29+d],[-13+d,-29+d]];
  const u = north ? 13.3 : 0;
  const v = north ? 37.8 : 29;
  const top = north ? 47.5 : 44.5;
  slab(m.dark, profile(3), .1, 5.68);
  door(s, m, u, v-3, 3.3);
  block(m.cream, u, v-1.5, 3.93, 13.4, .42, 3.58);
  for (const side of [-1,1]) {
    block(m.stone, u+side*5.8, v-.65, .1, .48, 3.85, .48);
    block(m.granite, u+side*(north ? 13.65 : 11.4), v-1.6, .08, 1.94, top, 3.4);
    for (const dv of [12, 26, 41, 53])
      block(m.cream, u+side*(north ? 14.46 : 12.14), v-dv, .1, 1.56, top-.42, 1.48);
  }
  slab(m.glass, profile(.55), 5.6, top-.18);
  for (let i=0; i<11; ++i) {
    const y = 5.6 + i * (top-5.8) / 11;
    slab(north ? m.granite : m.cream, profile(0), y, y + (north ? 1.65 : 1.52));
  }
  if (!north) {
    block(m.glass, 0, v, 5.62, 7.7, top-5.82, .46);
    for (const x of [-4,-2,0,2,4]) block(m.cream, x, v+.18, 5.62, .28, top-5.82, .43);
  }
  slab(m.cream, profile(-.14), top-.25, top+.32);
  slab(m.deck, profile(.55), top+.29, top+.37);
  s.curb(m.cream, profile(.08), top+.32, .64);
  const depth = north ? 4.5 : 3.5;
  const x = north ? 1 : 0;
  const z = north ? -20 : -5.4;
  block(m.granite, x, z, top+.34, north ? 34 : 15.4, depth-1.24, 21.6);
  block(m.dark, x, z, top+depth-.93, north ? 32.5 : 14.2, .65, 20.4);
  block(m.cream, x, z, top+depth-.32, north ? 33.2 : 14.8, .32, 21);
  for (const side of [-1,1]) {
    const width = north ? 12.6 : 5.6;
    const offset = north ? 8.1 : 3.55;
    block(m.charcoal, x+side*offset, z+10.83, top+.74, width, 1.28, .14);
    for (let i=0;i<4;i++)
      block(m.metal, x+side*offset, z+10.94, top+.86+i*.29, width, .11, .17);
  }
}

export function buildPlazaBII(ctx, b, m, tower) {
  const s = site(ctx,b,true);
  s.put(m.stone, ctx.ext([ctx.LK.safeInset(b.ring,.22)], PLINTH_EMBED_Y, .14));
  if (tower === 2) shaft(s,m);
  else wings(s, m, tower === 3);
}

// Relief from the existing public/logos/bawaslu.png ballot-box mark. The
// ballot and two folded faces project from the spandrel, with no billboard.
function ballot({ put, f }, m, u, v, y) {
  const [x,z] = f.P(u,v-.045);
  function face(mat, vertices) {
    const shape = new THREE.Shape(vertices.map(([a,b]) => new THREE.Vector2(a,b)));
    put(mat, new THREE.ExtrudeGeometry(shape,{depth:.18,bevelEnabled:false})
      .rotateY(f.ry).translate(x,y,z));
  }
  for (const side of [-1,1]) {
    const fold = [[.08,0],[1.06,.54],[1.13,.66],[1.13,1.83],[1.05,1.96],
      [.35,2.34],[.32,2.19],[.86,1.87],[.86,1.72],[.12,1.29]];
    face(side===1 ? m.red : m.gold, fold.map(([a,b]) => [a*side,b]));
  }
  face(m.red,[[-.4,1.9],[.16,1.9],[.43,2.61],[-.13,2.61]]);
}

// The street face is a detached GRC sun screen. Keep the actual openings
// between the fins (also in depth, shadows and picking), not a box texture.
// Three full screens and one half screen leave the roof gallery exposed.
function grcWrap({ block }, m) {
  const u = 31.87, v = 8.42;
  const bottom = 3.92, dy = 3.7, top = bottom + dy * 3.5;
  for (let j=0; j<4; ++j) {
    const y = bottom + j*dy;
    block(m.orange, 0, 0, y-.09, 64.08, .2, 17.20);
    // Separate the ring courses from the orange spandrel caps.
    const n = j===3 ? 6 : 12;
    for (let i=1; i<=n; ++i) {
      if (j<3 && i===n) continue;
      const yy = y + i*dy/12;
      for (const side of [-1,1]) {
        block(m.cream, 0, side*v, yy, 63.96, .102, .24);
        block(m.cream, side*u, 0, yy, .24, .102, 16.62);
      }
    }
  }
  // Coarser than the real vent blocks at diorama scale. Continuous vertical
  // webs avoid emitting a separate solid for each of several thousand cells.
  for (const side of [-1,1]) {
    for (let k=-40; k<=40; k++)
      block(m.cream, k*(u/40), side*(v-.04), bottom, .126, top-bottom+.08, .22);
    for (let k=-10; k<=10; k++)
      block(m.cream, side*(u-.04), k*(v/11), bottom, .22, top-bottom+.08, .126);
  }
}

export function buildBawaslu(ctx, b, m) {
  const s = site(ctx,b,false);
  const { block, f, letters } = s;
  // LMAN 2023 p. 2: five occupied floors (including ground) + roof. The
  // old model gave it eight, the raw OSM estimate ten. Height is inferred.
  block(m.stone, 0,0,PLINTH_EMBED_Y,64.78,.29,18.2);
  block(m.dark, 0,-1.03,.10,62.4,3.82,12.7);
  door(s,m,0,5.32,3.17);
  block(m.metal, 0,7.86,.10,8.4,.075,2.4);
  for (const side of [-1,1]) {
    for (let i=1;i<=5;i++)
      block(m.cream, side*i*6,7.45,.10,.82,3.8,1.06);
    // Light pickets on the street edge without crossing the center walk.
    block(m.stone,side*18.15,8.78,PLINTH_EMBED_Y,27.0,.52,.28);
    for (const y of [.49,1.76]) block(m.metal,side*18.15,8.75,y,27,.09,.08);
    for (let i=0;i<=84;i++) {
      const h = 1.68 + .13*Math.cos(i*Math.PI/6);
      block(m.metal,side*(4.76+.318*i),8.8,.32,.124,h,.135);
    }
  }
  block(m.dark, 0,0,3.81,62.2,11.20,15.2);
  // One recessed upper storey with deep bays and a projected soffit.
  block(m.cream, 0,0,14.99,62.2,1.25,14.68);
  block(m.dark, 0,0,16.18,62,2.42,14.3);
  for (const side of [-1,1]) {
    for (let i=-5;i<=5;i++) {
      block(m.cream, i*6.1,side*7.58,15,.34,3.74,1.4);
      block(m.cream, i*6.1,side*7.78,18.26,.35,.43,1.7);
    }
    for (let i=-9;i<=9;i++)
      block(m.metal, i*3.08, side*7.17,16.18,.11,2.5,.16);
  }
  grcWrap(s,m);
  // Relief and letters mounted on the screen itself, not a blind sign box.
  ballot(s,m,-6.7,8.565,11.8);
  letters(m.charcoal,'BAWASLU',1.52,8.575,12.4,1.86,.19);
  // Northern end of the east elevation carries an information display.
  // Model the cabinet and dormant panel, not a dated campaign.
  block(m.charcoal,21.6,8.69,9.7,9.12,5.1,.49);
  block(m.dark,21.6,8.965,9.97,8.64,4.58,.105);
  // Orthophoto: one shallow, pale green hipped roof the length of the host.
  block(m.cream,0,0,18.54,64.43,.28,18.01);
  putProfiledHipRoof(ctx.LMK, ctx.LK, {roof:m.zinc, soffit:m.orange}, f,
    -31.75,31.75,-8.55,8.55,19.00,2.56,b.fid,{eaveOut:.52});
}

// The slender, notched neighbour is not a generic shop with a planted roof.
// Keep its own FID, short return and court-facing openings. No tenant claim.
export function buildBawasluNeighbour(ctx, b, m) {
  const { put, block, curb } = site(ctx,b,false);
  const plate = (mat,d,lo,hi) => put(mat,ctx.ext([ctx.LK.safeInset(b.ring,d)],lo,hi));
  plate(m.stone,.06,PLINTH_EMBED_Y,.18);
  plate(m.dark,.93,.16,3.55);
  plate(m.dark,.72,3.47,17.12);
  for (let j=0;j<5;j++) {
    const y=3.46*(j+1);
    plate(m.cream,.10,y-.44,y);
    if (j<4) plate(m.white,.21,y-.07,y+.57);
  }
  for(let i=-6;i<=6;i++) {
    block(m.cream,3.56*i,4.90,.15,.60,17.1,.77);
    if(i>-6) block(m.cream,3.56*i,-4.90,.15,.58,17.1,.58);
  }
  // Projected roof ends follow the notch in the recorded OSM outline.
  plate(m.metal,.18,17.24,17.38);
  put(m.white,ctx.LK.hollowParapet(b.ring,17.25,17.88,-.14,.24));
  block(m.cream,4.55,-.5,17.36,30.1,.58,5.58);
  block(m.deck,4.55,-.5,17.91,29.86,.09,5.19);
  curb(m.stone,[[-10.54,-3.34],[19.64,-3.34],[19.64,2.34],[-10.54,2.34]],17.93,.24);
  block(m.white,0,2.89,17.36,42.4,.85,2.7);
  block(m.cream,0,2.89,18.16,42.72,.19,3.02);
}

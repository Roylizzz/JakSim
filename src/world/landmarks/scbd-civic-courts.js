import { PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { put3DText } from './text-3d.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';
import { buildLouveredMepYard } from './tectonic-grammar.js';

// Tulodong Bawah X & Lot 21. See docs/research/scbd-civic-courts.md.
// The two pads are datums, not detached slabs. Carry the paved ground
// to the actual doors and make physical cuts in the street edge.
export function buildCivicCourts(ctx, sites, pads, m) {
  const { LMK, LK } = ctx;
  const { box, frame, edges, ext, safeInset, hip, hollowParapet, cyl } = LK;
  const { rock, white, lime, metal, glass, dark, terra, blue, paving, soil } = m;
  const shrubs = [];
  const base = PLINTH_EMBED_Y;
  for (const [role, { fid, ring }] of sites) {
    const put = (mat, g) => LMK.put(mat, g, fid);
    const B = (mat, f, ...args) => put(mat, box(f, ...args));
    const slab = (mat, r, y0, y1) => put(mat, ext([r], y0, y1));
    const edgeFrame = e => frame(...e.fr.P(e.l / 2, 0), e.fr.a + Math.PI);
    const word = (mat, f, v, y, text, h) => {
      const [x, z] = f.P(0, v);
      put3DText(LMK, mat, text, x, y, z, ...f.v, h, .085, fid, .105, .04);
    };
    const claim = (x, z, w, d) =>
      registerParcelExclusion(ctx, x, z, w / 2, d / 2, 0, 'senayan-' + role);
    function bed(f, u, v, y, len) {
      B(rock, f, u, v, y - .03, len, .37, .78);
      B(soil, f, u, v, y + .31, len - .13, .08, .64);
      const count = Math.ceil(len / .64);
      for (let i = 0; i < count; i++) {
        const [x, z] = f.P(u + ((i + .5) / count - .5) * len, v);
        shrubs.push([x, y + .38, z, f.a + .72 * i, .62, .45 + i % 3 * .075, .57,
          .26, .48, .15, i % 3 ? 'shrub' : 'shrubPucuk']);
      }
    }
    // Glazed double doors at grade. The projecting soffit has two jambs
    // outside the opening, not one post across the pedestrian line.
    function portal(f, color, w, d) {
      B(dark, f, 0, -.17, .22, 3.25, 2.85, .88);
      B(glass, f, 0, .31, .235, 2.93, 2.65, .13);
      for (const s of [-1, 1]) {
        B(metal, f, s * .12, .42, .99, .06, .76, .10);
        B(white, f, s * (w / 2 - .30), d - .33, .2, .23, 2.94, .28);
      }
      B(metal, f, 0, .37, .23, .076, 2.68, .087);
      B(white, f, 0, d / 2 - .29, 3.03, w, .17, d + .58);
      B(color, f, 0, d - .08, 3.01, w + .08, .5, .21);
      B(rock, f, 0, .92, .163, 3.7, .077, 1.79);
    }

    if (role === 'campus') {
      // U-shaped school. Independently inset the three floors of glass;
      // keep the low passage facing the courtyard between the wings.
      slab(rock, ring, base, .24);
      slab(glass, safeInset(ring, .56), .24, 10.15);
      for (const y of [.235, 3.65, 7.05]) slab(white, ring, y, y + 1.09);
      for (const e of edges(ring, 3)) {
        const count = Math.max(2, Math.round(e.l / 4.4));
        for (let i = 0; i < count; i++) {
          B(m.trav, e.fr, (i + .5) * e.l / count, .13, .22, .42, 9.99, .74);
        }
      }
      const roofY = 10.55, a = LK.dominantWallAngle(ring);
      slab(m.rib, ring, 10.03, roofY);
      put(white, hollowParapet(ring, 10.11, 11.28, 0, .42));
      const spine = frame(-1583, 4791.5, a);
      B(metal, spine, 0, 0, roofY - .06, 21, .26, 4.2);
      B(glass, spine, 0, 0, roofY + .17, 19.6, .56, 3.4);
      for (let i = -4; i <= 4; i++) B(metal, spine, i * 2.14, 0, roofY + .18, .095, .62, 3.51);
      buildLouveredMepYard(LMK, LK, frame(-1595.5,4804,a),
        { yRoof: roofY, w: 6.2, d: 8.6, h: 1.25, nFans: 2, withDucts: false },
        { pad: m.slate, screen: metal, dark, pipe: white }, fid);
      const east = frame(-1569.5,4801.5,a);
      for (let v = -6; v <= 6; v += 3) {
        B(dark,east,0,v,roofY-.03,6.4,.28,1.8);
        B(blue,east,0,v,roofY+.235,6,.095,1.5);
      }
      const front = edges(ring, 10).find(e => e.n[1] > .95 && e.a[1] < 4800);
      const f = edgeFrame(front);
      // One U-shaped arrival and planted court with a continuous centre path.
      slab(paving,[f.P(-5.7,-.04), f.P(5.7,-.04), f.P(5.7,19.3),
        [-1577.5,4819.9],[-1577.5,4824.1],[-1608.7,4824.1],[-1608.7,4813.0],
        [-1623.56,4813.0],[-1625.52,4808.7],[-1603.4,4808.7],[-1603.4,4819.9],
        [-1587.5,4819.9], f.P(-5.7,19.3)],base,.21);
      claim(-1583.1,4809.5,11.9,22);
      claim(-1593.1,4822,31.2,4.2);
      claim(-1606.05,4816.3,5.3,7);
      claim(-1614.5,4810.85,22.2,4.3);
      portal(f,blue,5.61,2.42);
      word(white,f,2.45,3.10,'JIHS',.32);
      for (const side of [-1,1]) {
        bed(f,side*3.93,3.8,.21,2.80);
        bed(f,side*3.93,16.26,.21,2.84);
        // Keep both parasols, tables and stools off the walk to the door.
        const u = side * 3.79, v = side < 0 ? 8 : 11.8;
        const [x,z] = f.P(u,v);
        put(m.bronze,cyl(x,z,.20,2.42,.065,.049,8));
        put(m.timber,cyl(x,z,.88,.095,.77,.77,12));
        put(m.tan,cyl(x,z,2.40,.41,1.51,.06,10));
        for(const s of [-1,1]) {
          const p = f.P(u,v+s*1.10);
          put(dark,cyl(...p,.21,.41,.11,.088,6));
          put(m.timber,cyl(...p,.59,.09,.30,.30,8));
        }
      }

      // Gate aligned across the lane, not a 12 m planter THROUGH its opening.
      const pad = pads[2], g = frame(pad.cx,pad.cz,pad.ang);
      B(rock,g,0,-4.6,base,3.58,.46,3.50);
      B(white,g,0,-4.6,.30,3.38,1.02,3.23);
      B(glass,g,0,-4.6,1.30,3.15,1.5,3.01);
      B(dark,g,0,-4.6,2.74,4.07,.24,3.89);
      for (const s of [-1,1]) {
        for (const t of [-1,1]) B(white,g,s*1.61,-4.6+t*1.53,1.28,.20,1.49,.20);
        B(dark,g,0,.85+s*2.31,base,.28,4.46,.28);
      }
      B(blue,g,0,.85,3.78,.48,.69,5.01);
      const west = frame(...g.P(0,.85), Math.PI/2);
      word(white,west,.244,3.915,'JIHS',.411);
      const guardBed = frame(...g.P(2.57,-4.63),Math.PI/2);
      bed(guardBed,0,0,0,4.19);
      bed(g,-7.32,3.64,0,6.73);
      bed(g,-9.1,-1.96,0,8.1);
      for(const side of [-1,1]) {
        B(rock,g,-9.76,.85+side*2.12,base,10.5,.45,.15);
      }
      continue;
    }

    // Preserve source rings. The NE clinic corner crosses the asphalt on
    // w457859771 by almost 1 m. Retract that wall and keep the two hip
    // ridges separate across the narrow office/clinic party line.
    const office = role === 'office';
    const shape = office ? ring : ring.map(([x,z]) =>
      x > -1625 ? [z < 4870 ? -1623.89 : -1622.65,z] : [x,z]);
    const south = edges(shape, 5).find(e => e.n[1] > .99);
    const f = edgeFrame(south), wall = office ? lime : white;
    const eave = office ? 8.29 : 4.31, top = office ? 11.4 : 6.4;
    slab(rock,shape,base,.24);
    slab(glass,safeInset(shape,.58),.24,eave-.11);
    if (office) slab(lime,shape,3.52,4.85);
    slab(wall,shape,eave-.93,eave-.09);
    for (const e of edges(shape, 4)) {
      const face = edgeFrame(e), n = Math.round(e.l/3.28);
      for (let i = 0; i <= n; i++) {
        // Leave a full central landing rather than a column on the threshold.
        const u = (i/n-.5)*(e.l-.42);
        if (e.n[1] > .99 && Math.abs(u) < 1.8) continue;
        B(wall,face,u,-.31,.23,.43,eave-.42,.77);
      }
      for (const y of office ? [.24,4.83] : [.24]) {
        if(e.n[1] < .99 || y>1) B(wall,face,0,-.31,y,e.l-.21,.97,.74);
        else for (const s of [-1,1]) {
          const width = e.l/2-1.78;
          B(wall,face,s*(1.74+width/2),-.29,y,width,.94,.7);
        }
        for (let i=0; i<n; i++) {
          const u = ((i+.5)/n-.5)*(e.l-.42);
          if(e.n[1]>.99 && y<1 && Math.abs(u)<2.06) continue;
          for (const offset of [1.77,2.06]) B(metal,face,u,-.46,y+offset,(e.l-.42)/n-.34,.056,.29);
        }
      }
    }
    // A closed soffit; the clinic ridge runs N/S and clear of the bend.
    const r = office ? frame(-1642.61,4874.05,0) : frame(-1628.05,4872.36,Math.PI/2-.041);
    const len = office ? 18.22 : 17.94, depth = office ? 13.54 : 9.45;
    B(white,r,0,0,eave-.205,len,.205,depth);
    put(terra,hip(r,-len/2,len/2,-depth/2,depth/2,eave,top));
    B(m.brick,r,0,0,top-.08,len-depth+.13,.08,.15);

    portal(f,office?lime:m.emerald,office?5.72:5.21,office?2.66:2.35);
    if(office) {
      B(lime,f,0,.19,3.64,10.64,1.16,.49);
      word(white,f,.435,3.905,'KANTOR LURAH',.62);
    } else word(white,f,2.38,3.113,'PUSKESMAS',.30);

    const pad = pads[1], court = frame(pad.cx,pad.cz,pad.ang);
    const u = office ? -7.39 : 6.54, width = office ? 18.28 : 9.58;
    const v = office ? -.57 : -.04, depthYard = office ? 9.97 : 8.95;
    B(paving,court,u,v,base,width,.35,depthYard);
    claim(...court.P(u,v),width,depthYard);
    // Continuous, low pedestrian threshold at both doors, two side grates
    // per entrance. Neither a planter nor a parked vehicle blocks the cut.
    for (const s of [-1,1]) {
      const span = office? (s<0?6.58:6.75) : 2.37;
      const center = u+s*(span/2+2.21);
      B(rock,court,center,4.25,.17,span,.135,.28);
      B(dark,court,center,3.96,.197,span,.038,.24);
      const n = Math.floor(span/.29);
      for(let i=0;i<n;i++) B(metal,court,center+((i+.5)/n-.5)*span,3.96,.225,.054,.027,.24);
    }
    if(office) {
      // Green-roof covered motorcycle bays along the west side, away
      // from the civic doors. The old temporary tent had no supports.
      const x = -13.13;
      for(const du of [-2.63,2.63]) for(const dv of [-1.71,1.71]) {
        B(dark,court,x+du,dv,.19,.129,2.44,.14);
      }
      for (let i=-2; i<=2; i++) B(white,court,x+i*1.09,.47,.193,.046,.025,2.77);
      B(metal,court,x,0,2.59,5.74,.135,3.66);
      B(lime,court,x,0,2.70,5.98,.16,3.83);
      for(let i=-4;i<=4;i++) B(m.emerald,court,x+i*.65,0,2.84,.056,.068,3.79);
      bed(court,-2.05,3.05,.20,4.80);
      bed(court,-13.05,-3.05,.20,4.72);
      B(rock,court,-1.65,-.56,.19,.89,.38,.89);
      const [x0,z0] = court.P(-1.65,-.56);
      put(metal,cyl(x0,z0,.55,7.3,.076,.044,8));
      B(m.red,court,-.89,-.56,7.27,1.52,.46,.04);
      B(white,court,-.89,-.56,6.81,1.52,.46,.04);
    } else {
      bed(court,3.25,2.86,.20,2.11);
      bed(court,9.97,2.58,.20,2.37);
      const u0 = 9.81;
      for (const off of [-.74,.74]) B(dark,court,u0+off,.28,.18,.13,.43,.39);
      B(m.timber,court,u0,.28,.58,1.95,.125,.57);
      B(m.timber,court,u0,.025,.65,1.95,.43,.105);
    }
  }
  submitScbdPlanting(ctx,'tulodong-civic',shrubs);
}


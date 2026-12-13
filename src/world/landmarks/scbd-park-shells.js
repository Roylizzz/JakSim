import * as THREE from 'three';
import { PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { put3DText } from './text-3d.js';

/* Lot 6 / Lot 7 and the two venues across Southway.
 * Coordinates and pedestrian edges from the local atlas, not traced photos.
 * Verified tenant/host pairs and the ambiguous units are listed in
 * docs/research/scbd-park-shells.md. All measurements above grade are design
 * estimates. The short ends of the two retail rows face the internal walk. */
export function createScbdParkShells(ctx, palette) {
  const { LMK } = ctx;
  const { frame, edges, box, cyl, ext, safeInset, offR, hollowParapet } = ctx.LK;
  const { glass, stone, silver, cream, roof, charcoal, black, timber, tile,
    redBrick, letter, light, yellow, water, cool } = palette;
  const enamel = (color, key) => ctx.archSolidPBR(new THREE.MeshStandardMaterial({
    color, metalness: .12, roughness: .46,
  }), key, { scale: .42, wetK: .16 });
  const mint = enamel(0x37bdb5, 'park7Mint'), coral = enamel(0xd65983, 'park7Coral');

  return function emit(id, { fid, ring }, height) {
    const put = (mat, geometry) => LMK.put(mat, geometry, fid);
    const slab = (mat, boundary, y, top) => put(mat, ext([boundary], y, top));
    const block = (mat, f, ...args) => put(mat, box(f, ...args));
    const skin = (mat, f, points, v, depth) => {
      const shape = new THREE.Shape(points.map(([u, y]) => new THREE.Vector2(u, y)));
      put(mat, new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
        .translate(0, 0, v).rotateY(f.ry).translate(f.cx, 0, f.cz));
    };
    const sign = (body, f, u, v, y, h, material = letter, track = .12, italic = 0) => {
      const [x, z] = f.P(u, v);
      put3DText(LMK, material, body, x, y, z, ...f.v, h, .095, fid, track, .055, { italic });
    };
    // Local +V is outward, +U is right as seen from the approach.
    // The existing south-west corner of the Kinokawa host crosses the
    // filleted service drive by 19 cm. Pull only its back wall inside
    // the parcel; do not move the public entrance or edit the atlas.
    if (id === 'w557560305') ring = ring.map(([x,z])=>[Math.max(x,-2000.10),z]);
    const walls = edges(ring).map(e => ({
      f: frame(...e.fr.P(e.l / 2, 0), e.fr.a + Math.PI), length: e.l,
    }));
    const face = (nx, nz) => walls.filter(({ f }) => f.v[0] * nx + f.v[1] * nz > .92)
      .sort((a,b) => b.length - a.length)[0];
    const series = (n, fn) => { for (let i = 0; i < n; ++i) fn(i); };
    const entry = (f, u, w, base = .23, high = 2.88) => {
      block(black, f, u, -.38, base, w + .30, high + .17, .63);
      block(glass, f, u, -.06, base, w, high, .07);
      for (const s of [-1, 1]) {
        block(silver, f, u + s * .13, .009, base + .66, .052, 1.02, .09);
        block(stone, f, u, s < 0 ? .57 : .20, PLINTH_EMBED_Y, w + .76, base - PLINTH_EMBED_Y - (s < 0 ? .10 : 0), .38);
      }
    };
    const flat = (material, y, setback = .24) => {
      slab(material, ring, y - .80, y - setback);
      put(charcoal, hollowParapet(ring, y - setback - .04, y, .045, .20));
    };
    // Retreat the glazed wall, not the sill; supports return into the slab.
    const framed = (y, mat, bay, { level = 0, base = .25, timberShade = false, skip } = {}) => {
      slab(stone, ring, PLINTH_EMBED_Y, base);
      slab(glass, safeInset(ring, .63), base, y - .65);
      if (level) slab(mat, offR(ring, .04), level - .26, level + .14);
      for (const side of walls) {
        const { f, length: w } = side;
        if (side === skip || w < 1.6) continue;
        const bays = Math.max(1, Math.round(w / bay));
        block(mat, f, 0, -.27, base, w - .10, .31, .84);
        series(bays + 1, i => {
          const u = (i / bays - .5) * (w - .42);
          block(mat, f, u, -.27, base, .24, y - .77 - base, .84);
        });
        if (timberShade && w > 12) {
          for (const v of [-.05, .18]) block(timber, f, 0, v, y - 1.42, w - .15, .15, .26);
        }
      }
    };
    const standingSeams = (f, width, depth, high, spacing) => {
      const count = Math.floor(width / spacing);
      series(count - 1, i => block(silver, f, ((i + 1) / count - .5) * width, -depth / 2,
        high - .03, .075, .09, depth - .9));
    };
    // Opposite façades serve different contexts: the motor showroom faces
    // service lane 1244186474, the public annexe looks into the dining walk.
    if (id === 'w228375703') {
      // One footprint, two public addresses; see docs/research/scbd-west-hall.md.
      // West frame +U runs south. The west POI is 3m north of the wall
      // midpoint, not 3m south. The coffee/workshop is to the right on entry.
      const f = face(-1, 0).f, south = face(0, 1).f, east = face(1, 0).f;
      const at = (wall, u) => frame(...wall.P(u, 0), wall.a);
      const threshold = (wall, u, span, top) => {
        block(black,wall,u,-.22,.4,span+.24,top-.28,.71);
        block(glass,wall,u,.14,.41,span,top-.41,.09);
        for(const s of [-1,1]) block(silver,wall,u+s*.13,.20,1.07,.055,1.03,.10);
        for (const [v,y] of [[.19,.32],[.57,.23]])
          block(stone,wall,u,v,PLINTH_EMBED_Y,span+.76,y-PLINTH_EMBED_Y,.38);
      };
      slab(stone, ring, PLINTH_EMBED_Y, .41);
      slab(glass, safeInset(ring,.69), .40, 7.69);
      slab(charcoal, ring, 7.61, 8.12);

      // A narrow pale roof runs *along* the west glazing. Behind it the
      // dark hall has a shallow pitched cross-section and stepped service
      // strip, not a second matching showroom or a single 45m flat slab.
      const ridge = height - .01;
      skin(roof, south, [[-8.35,8.03],[-8.35,8.43],[7, ridge],[22.5,8.43],[22.5,8.03]], -48.12, 48.3);
      block(silver, south, 7,-24,ridge-.065,.35,.073,48.4);
      block(charcoal, f,0,-5.27,8.08,47.99,.70,10.58);
      block(cream, f,0,-5.3,8.74,47.65,.19,10.13);
      for(const u of [-16,-8,0,8,16]) block(silver,f,u,-5.3,8.89,.082,.10,10.12);
      block(roof, f,-2,-12.34,8.07,24,.28,3.35);
      block(silver, f,9.2,-12.34,8.30,7.9,.34,3.49);

      // Two-storey charcoal shell. Open cells in the carrier divide glazing
      // into lower windows and a distinct upper ribbon below the sign.
      block(charcoal, f,0,-.18,5.56,48,3.46,.88);
      block(black, f,0,.23,8.76,48.04,.14,.24);
      block(charcoal, f,0,-.26,3.48,47.92,.62,1.06);
      for(const u of [-23.6,-16.4,-9.7,-5.6,-.4,5.6,9.8,14.2,19.6,23.6]) {
        block(charcoal,f,u,-.20,.38,.59,5.24,1.13);
      }
      // Glass canopy grid below the clerestory. The shader's opaque glass
      // is only used for the top panes; the lip and joists project beyond it.
      block(glass,f,0,.81,3.64,47.84,.11,2.69);
      for(const v of [1.02,2.18]) block(black, f,0,v,3.54,47.89,.24,.13);
      series(17,i=>block(black,f,(i-8)*2.97,.84,3.51,.122,.28,2.79));
      block(light,f,-3,1.95,3.49,5.35,.08,.11);
      threshold(f,-3,3.80,3.37);

      // Left display return and a charging pedestal clear of the main path.
      block(black, f,-19.4,.61,.20,.83,1.60,.52);
      block(silver, f,-19.4,.86,.76,.68,.95,.18);
      block(mint, f,-19.4,.96,1.33,.44,.21,.06);
      for(const u of [-19.7,-19.1]) block(charcoal,f,u,.97,.57,.08,.56,.10);
      // Workshop threshold slopes into the separate service link. The
      // profile is built in the outward direction, extruded across the door.
      const bay=frame(...f.P(12,0), f.a + Math.PI/2);
      skin(stone,bay,[[-.12,.41],[0,.41],[2.45,.275],[2.45,PLINTH_EMBED_Y],[-.12,PLINTH_EMBED_Y]],-1.7,3.4);
      block(black,f,12,-.29,.40,3.69,3.05,.93);
      block(glass,f,12,.16,.41,3.40,2.88,.22);
      block(silver,f,12,.27,.43,.095,2.84,.11);
      block(timber,f,17,.0,.38,5.48,.54,1.57);
      block(cream,f,17,.26,.90,5.57,.11,1.23);
      for(const u of [15.13,18.86]) block(charcoal,f,u,.35,1,.09,2.61,.16);

      // Physical folded ALVA letters and bolt, centered over the entrance.
      const lobby=at(f,-2.07), y=6.35, v=.24;
      for (const u of [-2.25, 2.25]) {
        skin(letter, lobby, [[u-.86,y],[u-.18,y+1.6],[u+.18,y+1.6],[u+.86,y],[u+.46,y],
          [u,y+1.09],[u-.46,y]], v, .15);
      }
      sign('LV', lobby, 0, .262, y, 1.6, letter, .02);
      put(letter, new THREE.TorusGeometry(.91,.075,4,20)
        .rotateY(lobby.ry).translate(...lobby.P3(-4.55,.305,7.15)));
      skin(letter,lobby,[[-4.6,7.77],[-4.21,7.77],[-4.54,7.25],[-4.29,7.25],
        [-4.71,6.52],[-4.62,7.03],[-4.86,7.03]],v,.13);

      // D2: south-facing MGP Space. Pale corrugated top over grey masonry;
      // the angular M and its GP insert share a small base, no event banners.
      block(stone,south,7.05,-.39,.36,30.72,3.51,.92);
      block(silver,south,7.05,-.24,3.76,30.77,4.65,1.05);
      series(33, i=>block(cream,south,7.05+(i-16)*.94,.27,3.79,.135,4.61,.16));
      const portal=at(south,8.5), mark=at(south,13.45);
      threshold(portal,0,3.20,3.48);
      block(black,portal,0,.48,3.49,5.09,.28,1.81);
      for(const s of [-1,1]) block(charcoal,portal,s*1.85,.23,.39,.32,3.13,.58);
      skin(coral,mark,[[-1.19,1.4],[-1.19,3.26],[-1.06,3.31],[0,2.45],[0,1.4]],.045,.18);
      skin(yellow,mark,[[0,1.4],[0,2.45],[1.06,3.31],[1.19,3.26],[1.19,1.4]],.045,.18);
      sign('GP',mark,.52,.232,1.47,.54,black,.01);
      sign('Space',mark,0,.085,.93,.40);
      block(stone,mark,0,.47,.02,3.67,.22,1.12);

      // Separate circulation on the park side. Keep the pedestrian landing
      // aligned, but no second ALVA billboard and no guessed dining tenant.
      threshold(east,0,4,3.54);
      block(timber,east,0,.56,3.74,14.42,.34,2.57);
      for (const u of [-23.7,-17.5,-11.6,-6.6,-2.66,2.66,6.6,11.6,17.5,23.7])
        block(charcoal,east,u,-.26,.38,.36,7.36,1.02);
      block(silver,east,0,-.11,4.09,47.9,.52,1.23);
      block(charcoal,east,0,-.28,7.21,47.9,1.18,1.24);
      const north=face(0,-1).f;
      block(stone,north,0,-.35,.40,45.36,3.49,.91);
      block(silver,north,-7,-.28,3.81,31.07,4.57,1.06);
      block(charcoal,north,15.61,-.21,5.56,14.1,3.37,1.08);
      block(charcoal,south,-15.49,-.21,5.56,14.19,3.37,1.08);
      return;
    }

    if (id === 'w228375704' || id === 'w1047093428') {
      const market = id === 'w228375704', { f, length: w } = face(-1, 0);
      const depth = market ? 55.4 : 53.1;
      framed(height, market ? cream : timber, market ? 5.75 : 4.8, { level: 4.50 });
      flat(roof, height, .55);
      // Serial stepped metal roof sheds over the different rooms, not PV
      // arrays or a leisure garden. Break the depth as well as the span.
      const spans = market ? [[0,.38,.72, cream],[.38,.70,1,silver],[.70,1,.51,cream]]
        : [[0,.40,.66,stone],[.40,1,.96,silver]];
      for (const [a,b,t,m] of spans) {
        const u = ((a+b)/2-.5)*(w-1.55), width = (b-a)*(w-1.55)-.22;
        const len = depth * t - .5, high = height - .34 + a*.37;
        block(m, f, u, -.70-len/2, height-.6, width, high-height+.6, len);
        const r = frame(...f.P(u,-.70), f.a);
        standingSeams(r, width, len, high, 3.1);
      }
      const bay = w / (market ? 3 : 2);
      series(market ? 3 : 2, i => {
        const u = bay*(i+.5)-w/2;
        block(market ? charcoal : cream, f,u,.45,3.91,bay-.32,.34,1.85);
        entry(f,u,3.2,.25,3.24);
        for (const s of [-1,1]) {
          const c = u+s*(bay/2-1.3);
          block(timber,f,c,.23,.24,.21,3.7,.52);
          series(4,j=>block(timber,f,c+s*j*.29,.62,2.65,.12,1.31,1.17));
        }
      });
      if (market) {
        // Lot 6 Galeria / ChanChan. OSM host agrees with the geo-located
        // listing; 2023 exterior shows the round flag over a dark glazing
        // frame and a distinct Galeria entrance next to it.
        const u = (4768 - f.cz) * f.u[1];
        block(charcoal, f, u, .03, 2.34, 4.12, .23, .16);
        const disk = new THREE.CylinderGeometry(.78, .78, .144, 32)
          .rotateX(Math.PI*.5).rotateY(f.ry).translate(...f.P3(u-.88,.43,3.53));
        block(black, f, u-.88, .20, 3.51, .086, .12, .40);
        put(black,disk);
        sign('CHAN',f,u-.88,.505,3.52,.30,letter,.07);
        sign('CHAN',f,u-.88,.505,3.19,.30,letter,.07);
        sign('GALERIA',f,u+3.02,.10,2.76,.40,letter,.095);
      }
      return;
    }

    if (id === 'w498977779') {
      // .TEMU: Platform's open tropical house. The gable faces the street
      // rather than the long promenade; allow the rear notch of the L.
      const { f } = face(-1,0);
      slab(cream, ring, PLINTH_EMBED_Y,.24);
      slab(glass, safeInset(ring,1.46),.24,3.76);
      slab(cream, ring,3.61,4.02);
      block(cream,f,2.34,-.69,.22,10.72,3.43,1.48);
      block(cream,f,-7.72,-.68,.22,2.07,3.46,1.48);
      sign('TEMU',f,4.75,.06,2.06,.5,black,.19);
      // West face: U points south; the last ~4m of the southern corner is
      // cut away. The main gable stops short of that return.
      const u0=-5.6, ridge=.5, u1=7.9, rise=height-.10;
      const profile=[[u0,5.72],[ridge,rise],[u1,5.41],[u1,5.19],[ridge,rise-.24],[u0,5.5]];
      skin(tile,f,profile,-13.40,13.73);
      block(tile,f,ridge,-6.56,rise-.03,.24,.13,13.82);
      // Return gable over the rear lounge, stepped down below the main ridge.
      skin(tile,f,[[-7.7,5.22],[-1.6,7.26],[3.45,5.15],[3.45,4.95],[-1.6,7.04],[-7.7,5.02]],-18.9,5.56);
      for (const v of [-.74,-6.55,-12.55]) {
        for(const [u,h] of [[u0+.66,5.94],[u1-.80,5.67]]) block(silver,f,u,v,4,.19,h-4,.19);
        skin(cream,f,profile.map(([u,y])=>[u,y-.18]),v-.08,.17);
      }
      for(const u of [-7.05,2.93]) block(silver,f,u,-18.33,4,.22,1.25,.22);
      // Suspended porch screen with a visible top rail and two hangers.
      block(silver,f,.35,-1.45,4.72,6.8,2.01,.20);
      for (const u of [-1.52,2.22]) block(silver,f,u,-1.45,6.71,.12,1.48,.13);
      block(cream,f,0,-.18,4,15.91,.58,.20);
      // Timber amphitheatre seats on the gallery + rail facing the court.
      series(4,i=>block(timber,f,-.62,-9.2-i*.89,4,9,.40+i*.37,.91));
      block(cream,f,-6.75,-9.44,4,.18,.96,15.85);
      const north=face(0,-1).f;
      block(cream,north,0,-.14,.21,11.3,3.43,.42);
      entry(north,6.61,2.3,.24);
      series(3,i=>block(timber,north,-3.7+i*2.3,.44,.22,1.42,.49,.61));
      return;
    }

    if (id === 'w492281468') {
      // The dark screen is on the arc toward 457856827, not on the flat
      // back toward Tulodong. Order by world position to tolerate ring rotation.
      const arc = walls.filter(({ f }) => f.v[0] < -.28 && f.v[1] < -.28)
        .sort((a,b)=>b.f.cx-a.f.cx);
      height -= .55; // the highest folded roof ridge reaches the registered height
      slab(stone, ring, PLINTH_EMBED_Y, .30);
      slab(black, safeInset(ring, .71), .30, height-.52);
      slab(cream, ring, height-.60,height-.029);
      put(black,hollowParapet(ring,height-.71,height,.16,.24));
      // Folded pale roof vent above the service wing.
      const east=face(1,0).f;
      skin(silver,east,[[-24,height-.07],[-14,height+.55],[23,height+.15],[23,height-.07]],-19.2,15.8);
      for(const { f, length:w } of walls) {
        if (arc.some(s=>s.f===f)) continue;
        block(charcoal,f,0,-.28,.29,w,height-.90,.91);
        if (w>20) series(Math.floor(w/3),i=>block(black,f,i*3-w/2+1.22,.17,.30,.17,height-1.01,.18));
      }
      const length=arc.reduce((sum,s)=>sum+s.length,0);
      let start=0;
      const sweep = t=>.40+5.34*Math.sin(Math.PI*t*.71);
      for(const { f,length:w } of arc) {
        const left=-w/2, right=w/2;
        const y0=sweep(start/length), y1=sweep((start+w)/length);
        skin(black,f,[[left,y0],[right,y1],[right,height-.51],[left,height-.51]],-.79,.86);
        skin(charcoal,f,[[left,y0],[right,y1],[right,y1+.36],[left,y0+.36]],-.66,1.24);
        const n=Math.ceil(w/1.04);
        series(n,i=>{
          const t=(i+.5)/n, y=y0+(y1-y0)*t+.25;
          block(cool,f,left+w*t,.11,y,.064,height-.82-y,.17);
        });
        if (start===0) {
          // One left-aligned stacked white mark, double tapered strokes.
          const u=-.06*w;
          sign('THE',f,u,.24,10.92,1.05,letter,.36);
          sign('CLUB',f,u,.24,5.38,.93,letter,.15);
          for(const side of [-1,1]) {
            const a=u+1.9*side,b=u+1.24*side;
            skin(letter,f,[[a,6.54],[b,6.86],[b,10.33],[a,10.69]],.15,.23);
            for(let j=0;j<5;j++) {
              const y=6.92+j*.66;
              skin(black,f,[[a-side*.09,y-.22],[b+side*.12,y+.12],[b+side*.11,y+.29]],.365,.038);
            }
          }
          block(letter,f,u,.25,8.39,2.52,.43,.23);
        }
        if (start<=length*.5 && start+w>length*.5) {
          block(light,f,0,-.45,.30,w-.04,3.44,.66);
          entry(f,0,3.88,.30,2.82);
          for(const s of [-1,1])for (const t of [2.6,3.64,4.66]) block(black,f,s*t,-.10,.30,.07,3.38,.16);
          // Move the fountain into the center of the actual drop-off loop.
          const court=frame(-1840.7,4840.8,f.a);
          for(let i=0;i<3;i++) {
            const r=4.4-i*.92,y=.19+i*.26;
            put(stone,cyl(court.cx,court.cz,i?y-.26:PLINTH_EMBED_Y,i?.25:.34,r,r,18));
            put(water,cyl(court.cx,court.cz,y-.01,.04,r-.19,r-.19,18));
          }
        }
        start+=w;
      }
      return;
    }

    if (id==='w528667349') {
      // Long brick loft: shed ridge runs parallel to Southway; steel grid
      // framed across tall bays rather than a four-sided residential hip.
      const { f, length:w }=face(-1,0), eave=height-2.25;
      framed(eave,redBrick,4.75);
      slab(black,ring,eave-.84,eave);
      const north=face(0,-1).f;
      const gable=[[-6.64,eave-.08],[0,height-.07],[6.64,eave-.08],[6.64,eave-.27],[0,height-.27],[-6.64,eave-.27]];
      skin(charcoal,north,gable,-w-.06,w+.12);
      block(black,north,0,-w/2,height-.17,.32,.17,w+.16);
      for(const v of [-w,-.23]) skin(redBrick,north,[[-6.48,eave-.16],[0,height-.22],[6.48,eave-.16]],v,.23);
      block(black,f,0,.08,4.33,w-.18,.17,.31);
      block(black,f,0,.35,3.83,11.6,.44,2.2);
      block(redBrick,f,0,-.11,5.66,11.2,1.66,1.08);
      sign('BEER HALL',f,0,.43,5.99,.98);
      entry(f,0,3.45);
      return;
    }

    if (id==='w528667325') {
      // Separate southern host, not the main hall. Service side nearly
      // touches Lot 8: no north eave, roof garden, or extra Stalk logo.
      const { f } = face(0,1);
      framed(height,stone,4.9,{level:4.15});
      flat(roof,height);
      block(stone,f,-3.05,.21,.18,8.68,6.45,.54);
      block(black,f,-3.05,.62,.20,7.78,5.80,.41);
      block(glass,f,-3.05,.84,.43,6.14,3.54,.20);
      for (const side of [-1,1]) block(silver,f,-3.05+side*.11,1,1.3,.06,1.26,.14);
      for(let i=0;i<3;i++) block(stone,f,-3.05,1.14+i*.34,PLINTH_EMBED_Y,6.78,.47-PLINTH_EMBED_Y-i*.14,.36);
      sign('MR PARK',f,-3.05,.83,4.78,.93);
      sign('KOREAN BBQ',f,-3.05,.83,4.12,.38,light,.28);
      return;
    }

    const isK3=id==='w557560303', imperial=id==='w498977780', ramen=id==='w557560306';
    const backRow=['w498977778','w528667329','w528667395','w528667396'].includes(id);
    const front=face(backRow?-1:1,0), { f,length:w }=front;
    const mat=imperial?timber:isK3?mint:ramen?black:backRow?cream:charcoal;
    framed(height,mat,imperial?4.20:3.55,{ level:height>=7.2?3.94:0, skip:front, timberShade:ramen });
    flat(id==='w528667396'||id==='w528667328'?silver:cream,height,.33);
    if(id==='w528667395') {
      block(stone,f,0,-.22,.25,w,3.54,.98);
      block(black,f,0,.23,.25,1.64,2.70,.21);
      return;
    }
    const fascia = isK3?3.64:3.23;
    for(const s of [-1,1]) {
      block(mat,f,s*(w/2-.41),-.18,.24,.82,height-.91,1.12);
      block(mat,f,s*(w/2-1.24),-.28,.24,.12,fascia-.24,.87);
    }
    block(mat,f,0,.14,fascia,w-.08,isK3?1.22:1.05,1.82);
    entry(f,0,2.39,.25,2.77);
    if(isK3) {
      block(mint,f,0,-.08,height-1.24,w,.66,1.32);
      block(coral,f,-2.66,-.2,.25,2.48,3.4,1.27);
      for(const s of [-1,1]) for(const [i,c] of [yellow,coral,mint].entries())
        block(c,f,s*3.81,1.1,3.85+i*.255,2.06,.235,.14);
      sign('K3MART',f,0,1.05,3.82,.86,letter,.02,.13);
    } else if(imperial) {
      sign('IMPERIAL',f,0,1.04,3.47,.64);
      for(const side of walls.filter(o=>Math.abs(o.f.v[1])>.93)) {
        const n=Math.floor(side.length/3.2);
        series(n,i=>block(timber,side.f,(i-(n-1)/2)*3.2,.05,3.98,.17,.52,1.26));
      }
    } else if(ramen) {
      sign('RAMEN 38',f,0,1.05,3.45,.69);
      for(const s of [-1,1]) series(7,i=>block(timber,f,s*(1.72+i*.30),-.06,.28,.105,2.95,.52));
    } else {
      // Unknown tenancies remain unlettered; use shopfront types instead.
      const panel=id==='w557560305'?timber:id==='w528667329'?redBrick:stone;
      for(const s of [-1,1]) series(id==='w557560305'?6:3,i=>
        block(panel,f,s*(1.92+i*.34),.02,.24,.19,fascia-.24,.79));
      if (height>7.2) block(panel,f,0,.08,4.86,w-.47,.28,1.56);
      if (id==='w528667329' || id==='w528667328') {
        // Ribbed awning over the threshold. Supports sit beside the door.
        for(const s of [-1,1]) block(panel,f,s*(w/2-.64),.71,.14,.14,3.11,.17);
        series(7,i=>block(panel,f,(i-3)*(w-.7)/6,.28,4.28,.091,.11,1.6));
      } else if (id==='w498977778' || id==='w528667396') {
        // Shallow service counter on the other side of the path.
        block(timber,f,-w*.29,.31,.18,2.38,.86,.52);
        block(cream,f,-w*.29,.31,1.04,2.54,.11,.75);
      }
    }
  };
}

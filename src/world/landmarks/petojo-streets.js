import { petojoPlanting, petojoOccupancy } from './petojo-planting.js';
import { effectiveCrownRadius, resolveTreeSpeciesIndex } from '../vegetation/tree-clearance.js';
import { MeshStandardMaterial, Shape, ShapeGeometry, DoubleSide } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { solveRoadCrossSection } from '../arch/network-interconnect.js';
import { FENCE_Z, GATE, PYLON_Z, roadX } from './dinkes-site-plan.js';

/* Public right of way only. OSM way IDs + runtime polylines, X east/Z south.
   VERIFIED 2026-12-13: Apr 2025 Dinkes frontage (see dinkes-site-plan); drains on
   Melintang https://dsda.jakarta.go.id/agenda-kegiatan-detail/298 ; Enclek XIV
   paving-block repair, 60 cm x 33 m https://www.antaranews.com/berita/4177950/penataan-kawasan-unggulan-di-petojo-selatan-rampung-pekan-ini
   Street View Apr 2025 Kesehatan, Melintang at Enclek VI, Persatuan Guru:
   https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.172333,106.815305
   https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.172939,106.816019
   https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.173409,106.815016
   Apr 2025, around Realta: jointed concrete cover slabs and worn thresholds
   https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.17245,106.81665&heading=270
   https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.17210,106.81667&heading=90
   Enclek IV looking east from Melintang, Apr 2025: planted pots along both
   verges and a low blue floral school wall with coral piers on the south.
   https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.17261,106.81667&heading=87
   INFERRED: repair chainage, cover dimensions, contrast palette, trellis dimensions, individual joints and planting. No new gates,
   crossings, tenant signs or road geometry. Base asphalt + walk + grates + kerbs
   and PJU remain owned by roads.js / street-furniture.js. */
const corridors = new Map([
  ['w31295290', 'kesehatan'], ['w1485127572', 'kesehatan'],
  ['w1108814698', 'melintang'], ['w749501463', 'melintang'],
  ['w758720477', 'guru'], ['w1485128220', 'guru'], ['w758720476', 'guru'],
  ['w28934604_w0', 'enclek14'], ['w28934604', 'enclek14'],
  ['w1108814697', 'gang'], ['w732439637', 'gang'], ['w28934603_w0', 'gang'],
  ['w28934603', 'gang'], ['w35312089', 'gang'], ['w35312086', 'gang'],
]);
const isEnclekIV = id => id === 'w28934603' || id === 'w28934603_w0';
const melintangFrontage = z => z >= -1322 && z <= -1219;
const inZone = (x, z) => x >= -1497 && x <= -1067 && z >= FENCE_Z[0] && z <= -906;

function inSterileRect(r, x, z) {
  if (!r) return false;
  if (Array.isArray(r)) return x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3];
  if (Number.isFinite(r.cx) && Number.isFinite(r.cz) && r.hx > 0 && r.hz > 0) {
    const c = Math.cos(r.ang || 0), s = Math.sin(r.ang || 0);
    const dx = x - r.cx, dz = z - r.cz;
    return Math.abs(dx*c + dz*s) <= r.hx && Math.abs(-dx*s + dz*c) <= r.hz;
  }
  return x >= (r.x0 ?? r.minX) && x <= (r.x1 ?? r.maxX)
    && z >= (r.z0 ?? r.minZ) && z <= (r.z1 ?? r.maxZ);
}

export function planPetojoStreets(ctx, otherRoad, occupied = petojoOccupancy(ctx)) {
  if (!ctx.REC?.b?.length || !ctx.ROADS?.length) return [];
  const pieces = [], plants = [];
  const existing = (ctx.state?.EXTRA_TREES || []).filter(([x,z]) => inZone(x,z));
  for (const { r, pl, y0 } of ctx.ROADS) {
    const street = corridors.get(r.id);
    if (!street || r.y || r.underpass || !r.w) continue;
    const { sidewalkW, carriagewayW } = solveRoadCrossSection({ cls: r.c, widthM: r.w });
    const half = carriagewayW / 2;
    let chain = 0;
    for (let i = 1; i < pl.p.length; i++) {
      const [ax, az] = pl.p[i-1], [bx,bz] = pl.p[i];
      const length = Math.hypot(bx-ax,bz-az), from = chain;
      chain += length;
      if (length < 3) continue;
      const tx = (bx-ax)/length, tz = (bz-az)/length, yaw = Math.atan2(tz,tx);
      // One open steel trellis on the mapped Enclek VI throat. Posts outside
      // both asphalt edges; no leaf or obstruction in the shared traffic lane.
      if (r.id === 'w1108814697' && i === pl.p.length-1 && length >= 4.5) {
        const x = bx-4*tx, z = bz-4*tz, offset = half+0.62;
        if ([-1,1].every(side => {
          const px=x-tz*offset*side, pz=z+tx*offset*side;
          return !otherRoad(px,pz,r.id,0.5) && !occupied(px,pz,0.25);
        })) pieces.push({kind:'trellis', street, id:r.id, x,z,yaw,len:0.42,width:2*offset});
      }
      for (const side of [-1, 1]) {
        // +side is the right-hand verge looking along this way in world space.
        const at = (u, offset) => [ax + tx*u - tz*side*offset, az + tz*u + tx*side*offset];
        const place = (kind, u, offset, len, width, pad = 0.45) => {
          const [x,z] = at(u,offset);
          if (!inZone(x,z)) return;
          if (street === 'kesehatan' && x < roadX(z) && z > GATE.z0-2 && z < PYLON_Z+3) return;
          const radius = width / 2;
          const n = Math.ceil(len / 1.25);
          for (let k = 0; k <= n; k++) {
            const [px,pz] = at(u + len*(k/n - 0.5), offset);
            if (otherRoad(px,pz,r.id,radius+pad) || occupied(px,pz,radius+0.18)) return;
            if ((kind === 'coverwalk' || kind === 'gangcover') && [-radius,radius].some(v => {
              const [ex,ez] = at(u + len*(k/n - 0.5),offset+v);
              return otherRoad(ex,ez,null,0.02);
            })) return;
          }
          const planted = kind === 'tree' || kind === 'pot' || kind === 'alleyPot' || kind === 'bed';
          if (planted) {
            if (existing.some(([a,b]) => Math.hypot(a-x,b-z) < (kind === 'tree' ? 4 : 1.2))) return;
            if (plants.some(t => Math.hypot(t.x-x,t.z-z) < (kind === 'tree' && t.kind === 'tree' ? 6 : 1 + (t.len+len)/2))) return;
            if (ctx.CUSTOM_STERILE_RECTS?.some(r => inSterileRect(r, x, z))) return;
          }
          const piece = { kind, ...(kind==='tree' && {verge:offset-half}), street, id:r.id, side, x,z,yaw,len,width,y0 };
          pieces.push(piece);
          if (planted) plants.push(piece);
        };
        // Finish only the relevant part of the existing sidewalk. Stay back from
        // pavement seams and split each run at bends, side streets and driveways.
        const bays = Math.ceil(length / 6), step = length/bays;
        for (let j=0; j<bays; j++) {
          const u = (j+0.5)*step, span = step-0.1, s = from+u;
          const [,z] = at(u,half+1);
          if (street === 'kesehatan') {
            const dinkes = side > 0 && z >= FENCE_Z[0] && z <= FENCE_Z[1];
            if (!dinkes) {
              if (z < -1125 && z > -1265) place('pattern',u,half+1.1,span,1.52);
              else place('guide',u,half+1.05,span,0.27);
            }
            if (side > 0 && z > -1250 && z < -1070 && j%3 === 1) place('bed',u,half+sidewalkW+0.56,1.9,0.8,2);
          } else if (street === 'melintang') {
            // Covered drainage joints at the street edge, not a second sidewalk.
            if (r.id === 'w1108814698') place('pattern',u,half+1.1,span,1.52);
            else if (melintangFrontage(z)) {
              // A whole bay used to disappear if a single end brushed a building
              // or side street. Resolve short bays so access gaps stay local.
              const n = Math.ceil(step / 2.1);
              for (let k = 0; k < n; k++) {
                const sub = u+step*((k+0.5)/n-0.5);
                place('coverwalk',sub,half+0.81,step/n-0.045,1.34,0.22);
              }
            } else place('channel',u,half+0.53,span,0.4);
            if (side < 0 && j%4 === 2) place('pot',u,half+sidewalkW+0.36,0.64,0.64,2);
          } else if (street === 'enclek14') {
            if (r.id === 'w28934604_w0' && side > 0 && s > 8 && s < 41) place('pavers',u,half+0.66,span,0.6);
            if (side > 0 && j%4 === 3) place('bed',u,half+sidewalkW+0.43,1.5,0.7,2);
          } else if (street === 'guru') {
            if (j%3 === (side > 0 ? 0 : 1)) place('pot',u,half+sidewalkW+0.32,0.6,0.6,2);
            else if (j%4 === (side > 0 ? 2 : 0)) place('apron',u,half+1.02,Math.min(3.4,span),1.98,1);
          } else if (isEnclekIV(r.id)) {
            // The shared lane keeps a flush cover, not a raised sidewalk.
            for (const du of [-step/4,step/4]) {
              place('gangcover',u+du,half+0.46,step/2-0.085,0.52,0.26);
            }
            const nearMouth = r.id === 'w28934603_w0';
            if (s > (nearMouth ? 4 : 0) && s < (nearMouth ? 17 : 25)) {
              if (side === 1 || j%2===0) place('alleyPot',u,half+(side===1?1.01:0.79),0.42,0.44,0.47);
              if (side === 1 && s < (nearMouth ? 16 : 12)) {
                place('muralWall',u,half+1.23,span-0.12,0.18,0.5);
              }
            }
          } else if (j%5 === (side > 0 ? 1 : 3)) {
            // A narrow shared gang gets planted thresholds, never a kerb or tactile ribbon.
            place('pot',u,half+Math.max(1.35, sidewalkW+0.3),0.48,0.48,1.7);
          }
        }
        if (street === 'gang') continue;
        const spacing = street === 'kesehatan' ? 11 : street === 'melintang' ? 16 : 21;
        for (let u = side > 0 ? 7 : 10; u < length-4; u += spacing) {
          const [,z] = at(u,half);
          if (street === 'kesehatan' && side > 0 && z <= FENCE_Z[1]) continue;
          if (street === 'melintang' && side > 0 && r.id === 'w1108814698') continue; // temple wall and its own frangipani
          if (r.id === 'w749501463' && side > 0 && z >= -1307 && z <= -1219) continue; // Melintang east aprons
          if (street === 'enclek14' && side > 0) continue;
          place('tree',u,half+sidewalkW+0.95,1.4,1.6,2.6);
        }
      }
    }
  }
  return pieces;
}

export function initPetojoStreets(ctx, otherRoad) {
  const { LMK, LK, box, cyl, matAndesite, matTerra, stoneLM, spbuYel, matWhiteClean } = ctx;
  const species = ['ketapang_tier','glodokan','tabebuya','ketapang_tier','tabebuya_yel'];
  const occupied = petojoOccupancy(ctx);
  const planting = petojoPlanting(ctx,'petojo-streets',occupied);
  const covers = new Map();
  // Original stylized brush shapes, not imagery or a decal from Street View.
  const mural = Object.fromEntries(Object.entries({
    sky:0x61a9c2, stem:0x326a4e, leaf:0x73953c, petal:0xdd7461, rail:0x69aebc, pier:0xb9644d
  }).map(([key,color]) => [key,new MeshStandardMaterial({color,roughness:0.88,side:DoubleSide})]));
  function collectCover(p, mat, geometry) {
    const cell = [Math.floor(p.x/12), Math.floor(p.z/12)].join(',');
    if (!covers.has(cell)) covers.set(cell,new Map());
    const bucket = covers.get(cell);
    if (!bucket.has(mat)) bucket.set(mat,[]);
    bucket.get(mat).push(geometry);
  }
  for (const p of planPetojoStreets(ctx,otherRoad,occupied)) {
    const {kind,x,z,yaw,len,width} = p;
    if (kind === 'tree') {
      const index = Math.abs(Math.round(x*7+z*13)) % species.length;
      const sp = p.verge<2.15 ? 'glodokan' : species[index];
      const cap = p.street==='kesehatan' ? 0.96 : 0.8;
      planting.tree([x,z],0.08,sp,Math.min(cap,(p.verge-0.1)/effectiveCrownRadius(resolveTreeSpeciesIndex(sp),1)));
      continue;
    }
    const f = LK.frame(x,z,yaw);
    const slab = (mat,y,h,w=width,l=len,u=0) => LMK.put(mat,box(f,u,0,y,l,h,w),-1);
    if (kind === 'trellis') {
      // Galvanised green portals, open diamonds, no second gate across the lane.
      const green = ctx.matBpGrn;
      for (const v of [-width/2,width/2]) {
        LMK.put(stoneLM,box(f,0,v,-0.06,0.36,0.76,0.36),-1);
        for (const u of [-0.13,0.13]) LMK.put(green,box(f,u,v,0.7,0.09,3.92,0.09),-1);
        for (const h of [1.1,2.3,3.5]) LMK.put(green,box(f,0,v,h,0.34,0.06,0.08),-1);
      }
      for (const u of [-0.13,0.13]) {
        for (const h of [4.1,4.56]) slab(green,h,0.08,width+0.2,0.09,u);
        for (let i=0;i<8;i++) {
          const bar = LK.frame(...f.P(u,-width/2+width*(i+0.5)/8),yaw);
          const g = box(LK.frame(0,0,0),0,0,-0.032,0.065,0.064,Math.hypot(width/8,0.46));
          g.rotateX((i%2 ? 1 : -1)*Math.atan2(0.46,width/8)).rotateY(-yaw).translate(...bar.P3(0,0,4.37));
          LMK.put(green,g,-1);
        }
      }
    } else if (kind === 'apron') {
      const y = p.y0 ?? 0.36;
      LMK.put(stoneLM,ctx.slopedPrism(f.P(0,-p.side*width/2),f.P(0,p.side*width/2),0.15,y,0.1,0.264,len),-1);
    } else if (kind === 'pattern') {
      slab(stoneLM,0.21,0.055);
      const n = Math.ceil(len/1.6);
      for (let i=0; i<n; i++) slab(i%2 ? matWhiteClean : matTerra,0.263,0.016,width,0.42,((i+0.5)/n-0.5)*len);
      slab(spbuYel,0.264,0.03,0.28);
    } else if (kind === 'guide') {
      slab(spbuYel,0.215,0.052);
    } else if (kind === 'muralWall') {
      slab(mural.sky,0.22,0.83);
      const V = -p.side*(width/2+0.007);
      const art = (mat,draw) => {
        const shape=new Shape();
        draw(shape);
        const g=new ShapeGeometry(shape,3), pos=g.attributes.position;
        for (let i=0;i<pos.count;i++) {
          const [xx,zz]=f.P(pos.getX(i),V);
          pos.setXYZ(i,xx,pos.getY(i),zz);
        }
        g.computeVertexNormals();
        collectCover(p,mat,g);
      };
      const groups=Math.max(1,Math.floor(len));
      for (let j=0;j<groups;j++) {
        const u=((j+0.5)/groups-0.5)*len;
        const d=j%2===0?1:-1;
        art(mural.leaf,a=>{
          a.moveTo(u,0.27); a.quadraticCurveTo(u-0.43*d,0.46,u-0.37*d,0.78);
          a.quadraticCurveTo(u+0.06*d,0.74,u,0.27);
        });
        art(mural.stem,a=>{
          a.moveTo(u,0.27); a.quadraticCurveTo(u+0.08*d,0.69,u+0.36*d,0.61);
          a.quadraticCurveTo(u+0.4*d,0.43,u,0.27);
        });
        art(mural.petal,a=>{
          a.moveTo(u+0.2*d,0.78); a.quadraticCurveTo(u+0.03*d,0.97,u+0.18*d,0.95);
          a.quadraticCurveTo(u+0.32*d,1.02,u+0.33*d,0.86); a.lineTo(u+0.2*d,0.78);
        });
      }
      slab(mural.rail,1.06,0.045,0.065);
      slab(mural.rail,1.60,0.045,0.065);
      for (let u=-len/2+0.12;u<len/2;u+=0.18) collectCover(p,mural.rail,box(f,u,0,1.10,0.035,0.52,0.04));
      slab(mural.pier,0.22,1.47,0.19,0.16,-len/2+0.13);
    } else if (kind === 'alleyPot') {
      const potMat=(Math.round(x+z)%3===0) ? matTerra : stoneLM;
      LMK.put(potMat,cyl(x,z,0.253,0.34,0.14,0.22,9),-1);
      LMK.put(potMat,cyl(x,z,0.573,0.05,0.22,0.23,9),-1);
      LMK.put(matAndesite,cyl(x,z,0.615,0.014,0.195,0.195,9),-1);
      planting.shrub([x,z],0.629,0.38,0.43,p.side>0?'shrubPucuk':'shrubGrass');
    } else if (kind === 'coverwalk' || kind === 'gangcover') {
      const main = kind === 'coverwalk';
      const stride = main ? 0.66 : 0.82;
      const n = Math.max(1, Math.round(len/stride));
      const tile = len/n;
      const depth = main ? 0.91 : width;
      const inner = main ? -p.side*(width-depth)/2 : 0;
      const y = main ? 0.268 : 0.252;
      // Dark socket below the slabs keeps joints legible at isometric scale.
      collectCover(p,matAndesite,box(f,0,0,y-0.019,len,0.021,width));
      for(let i=0;i<n;i++) {
        const u=((i+0.5)/n-0.5)*len;
        const variant = (Math.floor(Math.abs(x)*2 + Math.abs(z)*3)+i)%9;
        const mat = variant === 0 ? matAndesite : stoneLM;
        collectCover(p,mat,box(f,u,inner,y+0.002,tile-0.038,0.017,depth-0.04));
      }
      if (main) {
        // Continuous concrete backing to the forecourt side, not a kerb
        // across any gate; flush enough for both wheels and pedestrians.
        const w = width-depth;
        collectCover(p,stoneLM,box(f,0,p.side*(width-w)/2,y-0.001,len-0.026,0.016,w-0.033));
      }
    } else if (kind === 'channel') {
      slab(matAndesite,0.215,0.05);
      slab(stoneLM,0.264,0.012,width-0.07,len-0.09);
    } else if (kind === 'pavers') {
      slab(stoneLM,0.2,0.08);
      const n = Math.ceil(len/0.8);
      for (let i=0;i<n;i++) slab(i%3 ? matWhiteClean : matTerra,0.278,0.018,width-0.04,len/n-0.02,((i+0.5)/n-0.5)*len);
    } else {
      if (kind === 'pot') {
        LMK.put(matTerra,cyl(x,z,-0.06,0.55,width*0.32,width*0.46,8),-1);
        LMK.put(stoneLM,cyl(x,z,0.46,0.09,width/2,width/2,8),-1);
      } else {
        slab(matAndesite,-0.08,0.5);
        slab(matTerra,0.42,0.04,width-0.12,len-0.12);
      }
      // The Stage-0 shrub buffer is already consumed by the time West streams.
      const n = kind === 'pot' ? 1 : 3;
      for (let i=0;i<n;i++) {
        const [px,pz] = f.P(((i+0.5)/n-0.5)*len,0);
        const single = kind==='pot';
        const variant = single ? (p.side<0?'shrubBloom':'shrubPalm') : i===1?'shrubPucuk':'shrubGrass';
        planting.shrub([px,pz],single?0.55:0.46,width*0.85,single?0.58:i===1?0.59:0.47,variant);
      }
    }
  }
  // Locally batch repeating lids by material without a mesh per lid.
  for (const bucket of covers.values()) for (const [mat, parts] of bucket) {
    const merged=mergeGeometries(parts);
    LMK.put(mat,merged,-1,{role:'ground',owner:'petojo-public-drainage'});
    for (const part of parts) part.dispose();
  }
  planting.flush();
}

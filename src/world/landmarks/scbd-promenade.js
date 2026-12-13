import { tubeBetween } from '../arch/tectonic-kernel.js';
import { parkSpine, PARK_APPROACHES } from './scbd-promenade-plan.js';

/**
 * Lot 6–8 public realm. The footways, transverse crossing and curb cuts are
 * atlas anchors. The paired walking lanes, dark metal ribs, membrane, curved
 * seat/planter section and contrasting paving refer to the 2023 street photo
 * https://mbtech.info/asset/uploads/gallery/2023/11/scbd-park-1.jpg
 * Spacings, heights, shrub species, colours and joints are model estimates.
 * Do not extend the boulevard through the Lot 8 market. The southern alley
 * is a separate narrow link, visible between buildings on the satellite view:
 * https://www.google.com/maps/@-6.228289,106.809789,278m/data=!3m1!1e3
 */
export function buildScbdPromenade(ctx, fid, palette) {
  const { frame, ext, tris, quad, cyl } = ctx.LK;
  const { stone, paving, timber, green, iron, steel, light, cream } = palette;
  const put = (m, g) => ctx.LMK.put(m, g, fid);
  const batches = new Map(), shrubs = [];
  function surface(m, pts) {
    if (!batches.has(m)) batches.set(m, []);
    batches.get(m).push(...pts);
  }

  // Paved apron plus a dark edge course, all coplanar neighbours, not
  // stacked decals. Fan from the actual step toe, including the ALVA ramp.
  const between = (a,b,t) => a.map((n,i) => n+(b[i]-n)*t);
  for (const {corners:[a,b,c,d],way} of PARK_APPROACHES) {
    const service = way==='w1244186474' || way==='w453680652';
    const at = t => [between(a,d,t),between(b,c,t)];
    let [left, tip] = [a,b];
    for (const [end,mat] of [[.055,stone],[.945,service?cream:paving],[1,stone]]) {
      const [right, far] = at(end);
      surface(mat,quad(left,tip,far,right));
      left=right; tip=far;
    }
  }

  // Fill between (not over) the two OSM strips. The roads pass already
  // draws both walks at .262 and the crossbar at z=4813; keep those clear.
  const section = z => {
    const [a,b] = parkSpine(z), w = (b-a)/2;
    return [a+.92,a+1.16,a+1.34,a+w,b-1.34,b-1.16,b-.92].map(x=>[x,.239,z]);
  };
  let before = section(4755.65);
  for (const z of [4757.5,4813,4813.5,4898.9]) {
    const after = section(z);
    [stone,cream,paving,paving,cream,stone].forEach((m,i)=>
      surface(m,quad(before[i],before[i+1],after[i+1],after[i])));
    before = after;
  }
  // Do not add a new pedestrian cut through SESA or invent a southern
  // plaza. The two kerb courses flank only the existing narrow footpath.
  for (const s of [-1,1]) {
    const side = (z,d) => [-1971+(z-4990)/79+s*d,.231,z];
    surface(stone,quad(side(4991.84,.94),side(5029.5,.94),side(5029.5,1.45),side(4991.84,1.45)));
  }

  // A swept, bolted stalk, rim and radial spars are separate from the
  // membrane. The crown rises *over* a path, never planted in its centre.
  function leaf(f, sign, offset, length) {
    const P = (u,v,y) => f.P3(sign*(1.94-u),offset+v,y);
    const pipe = (a,b,r) => put(steel,tubeBetween(a,b,r,5));
    const origin = f.P(sign*1.94,offset);
    put(iron,cyl(...origin,.232,.12,.23,.23,8));
    const stalk = [[0,.32],[.10,1.65],[.31,2.56],[.68,3.18],[1.25,3.62]];
    let prev=P(0,0,.32);
    for (let i=1;i<stalk.length;i++) {
      const [u,h]=stalk[i], p=P(u,0,h);
      pipe(prev,p,.131-i*.012);
      prev=p;
    }
    // Each rib starts at the heel or on the spine. A concave camber at
    // the centre seam and an upswept tip give the fabric a leaf silhouette.
    const root = prev;
    let ridge = root, left = root, right = root;
    for (let i=1;i<=8;i++) {
      const t = i/8, h=3.62+.94*t+.48*Math.sin(Math.PI*t);
      const r = 1.80 * Math.sin(Math.PI*t)**.76;
      const mid = P(1.25+t*length,.22*t,h);
      const a=P(1.25+t*length,.22*t-r,h+.18*r);
      const b=P(1.25+t*length,.22*t+r,h+.18*r);
      surface(light,quad(ridge,left,a,mid));
      surface(light,quad(ridge,right,b,mid));
      pipe(left,a,.044); pipe(right,b,.044); pipe(ridge,mid,.061);
      if (i%2===0 && i<8) { pipe(ridge,a,.034); pipe(ridge,b,.034); }
      ridge=mid; left=a; right=b;
    }
  }

  // The islands sit between the measured walks. Leave the shop axes and
  // the full east-west footway open. Some islands carry a tree, not a shade.
  for (const [z,side,len] of [
    [4763,1,4.4],[4776,0,0],[4792,-1,4.92],[4805,1,4.55],
    [4820,0,0],[4832,-1,4.65],[4851,1,4.52],[4866,0,0],[4881,-1,5.1],[4895,1,4.32],
  ]) {
    const [w,e]=parkSpine(z), x=(w+e)/2, f=frame(x,z,.017);
    const capsule = r => {
      const out=[];
      for (let j=0;j<2;j++) for (let k=0;k<=6;k++) {
        const a=(j+k/6)*Math.PI;
        out.push(f.P(Math.cos(a)*r, (j?-1:1)*1.67+Math.sin(a)*r));
      }
      return out;
    };
    // Recessed stone plinth, timber return seat, raised plant curb and
    // visible soil. Keep the seat band clear of the nursery instances.
    put(stone,ext([capsule(1.34)],.221,.608));
    put(timber,ext([capsule(1.50),capsule(.97)],.597,.693));
    put(iron,ext([capsule(.99),capsule(.88)],.592,.894));
    put(green,ext([capsule(.89)],.602,.842));
    for (const s of [-1,1]) {
      const [sx,sz] = f.P(s*1.25,0);
      ctx.WORLD_ANCHORS?.seats?.push({x:sx,z:sz,y:.693,dir:f.a+(s<0?Math.PI:0)});
    }
    for (let i=-2;i<=2;i++) for (const s of [-1,1]) {
      if (!side && i===0) continue;
      const [sx,sz]=f.P(s*.38,i*.91);
      shrubs.push([sx,.824,sz,i*1.7+s,.76,.63+.08*Math.cos(i+z),.80,.39,.53,.12,'shrubPucuk']);
    }
    if (!side) {
      (ctx.state.EXTRA_TREES ||= []).push([x,z,'ketapang_tier',.69,.9,2,.831]);
    } else {
      leaf(f,side,-1.32,len);
      if (z===4792 || z===4851 || z===4881) leaf(f,-side,1.39,len*.85);
    }
  }
  for (const [mat,pts] of batches) put(mat,tris(pts,mat===light));
  if (ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs('scbd-promenade',shrubs);
  else (globalThis.__EXTRA_SHRUBS ||= []).push(...shrubs);
}

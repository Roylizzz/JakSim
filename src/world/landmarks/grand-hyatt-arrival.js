import { put3DStackedText } from './text-3d.js';
import { measureSerifCaps, put3DSerifCaps } from './plaza-indonesia-mark.js';
import { buildSpaceframeSkylight } from './tectonic-grammar.js';

// World-space cross-sections: west/inside edge, east/outside edge, top Y.
// The OSM drive ends at the north portal. The graded private return to
// the raised lobby is scenic; do not add a duplicate traffic centreline.
const ARRIVAL = 6.6;
export const HYATT_SHOULDER = Object.freeze({ x:-537.37, z:1125.43, w:16.2 });
export const HYATT_GALLERY = Object.freeze({ u:22.2, v:12.4, length:11.15, span:4.05, y:13.87 });
export const HYATT_APPROACH = [
  [-529.25,1122.6,-522.15,1122.6,0.32],
  [-529.25,1147.5,-522.15,1147.5,4.45],
  [-529.65,1148.75,-523.24,1151.83,4.86],
  [-530.5,1149.5,-526.5,1155.56,5.36],
  [-531.6,1149.95,-529.65,1156.95,5.74],
  [-532.7,1150,-532.7,1157.1,6.01],
  [-536.01,1150,-536.01,1157.1,ARRIVAL],
];

export function buildHyattArrival(ctx, m, gh, hotel, mall, panels) {
  const { LMK, LK, state } = ctx;
  const { frame, box, cyl, ext, tris, curvedCornerHousing, tectonicVideotronHousing } = LK;
  const put = (mat, geom, id = hotel) => LMK.put(mat, geom, id);
  const poly = (pts,y0,y1) => ext([pts.map(p => gh.P(...p))], y0,y1);
  const tree = (u,v,y,s) => state.EXTRA_TREES.push([...gh.P(u,v),3,s,u * 0.73,3,y]);
  const hedge = (f,u,v,y,r,h) => {
    const [x,z] = f.P(u,v);
    window.__EXTRA_SHRUBS.push([x,y,z,x * 0.35,r,h,r,0.14,0.43 + 0.045 * Math.sin(u),0.18]);
  };
  const segment = (a,b) => {
    const [x,z] = gh.P(...a), [x1,z1] = gh.P(...b);
    return [frame((x+x1)/2,(z+z1)/2,Math.atan2(z1-z,x1-x)), Math.hypot(x1-x,z1-z)];
  };
  const panel = (f,w,h,y0,vWall,nm,sd) => {
    const housing = tectonicVideotronHousing(LMK,f,{
      uMid: 0, vWall, outDir: 1, y0, w, h, embed: 0.25, protrude: 0.34,
      frameT: 0.15, chassisMat: m.dark, browMat: m.light, fid: mall,
    });
    panels.push({ ...housing, sd, fid: mall, nm });
  };

  // One bearing deck. The folds follow the south wall, the HI chamfer and
  // the east wall; keep the ramp mouth clear of the LED casing & parapet.
  const footprint = [[-32,-10],[0,-36],[32,-10],[32,9],[12.5,28.5],[-12.5,28.5],[-32,9]];
  put(m.shop, poly(footprint,-0.16,3.3),mall);
  put(m.light,poly(footprint,3.3,ARRIVAL - 0.18),mall);
  put(m.drive,poly(footprint,ARRIVAL - 0.18,ARRIVAL),mall);
  for (const [a,b,name] of [
    [[-32,9],[-12.5,28.5],'Left'],[[-12.5,28.5],[12.5,28.5],'Center'],
    [[18.6,22.4],[32,9],'Right'],
  ]) {
    const [f,len] = segment(a,b);
    put(m.light,box(f,0,-0.13,ARRIVAL,len,0.76,0.28),mall);
    panel(f,len - 0.42,2.81,3.11,0,'PI-Ribbon-' + name,2.6);
    for (let u = -len/2 + 1.5; u < len/2; u += 3.2) {
      put(m.bronze,box(f,u,0,0.24,0.21,2.73,0.3),mall);
    }
  }
  // Raised serif name on a bevel above, not a white name in the LED plane.
  const sign = [[-11,28.46],[11,28.46],[10,29.15],[-10,29.15]];
  put(m.light,poly(sign,5.91,7.94),mall);
  const [px,pz] = gh.P(0,29.15);
  const caps = Math.min(1.34,18.5 / measureSerifCaps('PLAZA INDONESIA',1,0.16));
  put3DSerifCaps(LMK,m.lettering,'PLAZA INDONESIA',px,6.89 - caps/2,pz,...gh.v,caps,0.35,mall,0.16,0.11);

  // The ramp and its two low retaining walls use the exact same stations.
  // Each strip is a single continuous mesh. Avoid floating horizontal treads.
  const rampStrip = (mat,t0,t1,dy0,dy1) => {
    const pts = [];
    function point([x,z,X,Z,h],t,dy) {
      return [x + (X-x)*t,dy === null ? 0.12 : h + dy,z + (Z-z)*t];
    }
    for (let i=1;i<HYATT_APPROACH.length;i++) {
      const a = HYATT_APPROACH[i-1], b = HYATT_APPROACH[i];
      const p = point(a,t0,dy0), q = point(b,t0,dy0), r = point(b,t1,dy1), s = point(a,t1,dy1);
      pts.push(p,q,r,p,r,s);
    }
    put(mat,tris(pts,t0 === t1),mall);
  };
  rampStrip(m.drive,0,1,0,0);
  rampStrip(m.light,0.49,0.51,0.021,0.021);
  for (const [edge,inset] of [[0,0.045],[1,0.955]]) {
    rampStrip(m.light,edge,edge,null,0.73);
    rampStrip(m.concrete,inset,inset,0,0.73);
    rampStrip(m.light,edge,inset,0.73,0.73);
  }

  // Arrival porch and stepped glass canopy, set back from the vehicle loop.
  const lobby = [[-30,-5],[0,-34],[30,-5],[19,0],[12,4],[-12,4],[-19,0]];
  put(m.shop,poly(lobby,ARRIVAL,12.0));
  put(m.light,poly(lobby,12,12.94));
  const landing = [[-15,2],[15,2],[12,7.4],[9,8.3],[-9,8.3],[-12,7.4]];
  put(m.paving,poly(landing,ARRIVAL,ARRIVAL + 0.17));
  for (let u=-11;u<=11;u+=2) {
    put(m.brass,box(gh,u,4.08,ARRIVAL,0.14,5.4,0.25));
    if (Math.abs(u)<6) put(m.glass,box(gh,u + 0.17,4.15,ARRIVAL + 0.18,1.6,3.45,0.14));
  }
  for (const u of [-8.85,-6.68,6.68,8.85]) {
    put(m.brass,cyl(...gh.P(u,7.64),ARRIVAL + 0.17,4.26,0.12,0.1,8));
  }
  for (let n=0;n<4;n++) {
    const v=10.25 - 1.72*n, y=10.82 + n*0.58, w=18.8 - n*0.95;
    put(m.skylight,box(gh,0,v,y,w,0.22,1.84));
    put(m.glow,box(gh,0,v + 0.68,y - 0.18,w - 0.15,0.12,0.25));
    put(m.brass,box(gh,0,v + 0.88,y - 0.12,w + 0.12,0.37,0.19));
    for (const s of [-1,1]) put(m.brass,box(gh,s*w/2,v,y - 0.36,0.13,0.6,1.94));
    if(n) put(m.skylight,box(gh,0,v + 0.83,y - 0.56,w,0.56,0.14));
  }

  // Green-glass lounge above the check-in doors. Glazing, frieze and roof
  // share chamfer vertices rather than three disconnected rectangular boxes.
  const lounge = [[-29,-4],[0,-33],[29,-4],[24,2],[11,9],[-11,9],[-24,2]];
  put(m.light,poly(lounge,12.73,13.24));
  put(m.rooms,poly(lounge,13.24,18.14));
  for (const [a,b] of [[[-24,2],[-11,9]],[[-11,9],[11,9]],[[11,9],[24,2]]]) {
    const [f,len] = segment(a,b);
    for (let u=-len/2;u<len/2;u+=2.14) put(m.bronze,box(f,u,0,13.24,0.08,4.9,0.23));
    put(m.brass,box(f,0,0,14.55,len,0.12,0.18));
  }
  const cols = [[-28,4],[-21.2,8.5],[-12.3,12],[-5.8,12],[5.8,12],[12.3,12],[21.2,8.5],[28,4]];
  for (const [u,v] of cols) {
    const [x,z] = gh.P(u,v);
    put(m.light,cyl(x,z,ARRIVAL,0.45,0.93,0.82,12));
    put(m.light,cyl(x,z,ARRIVAL + 0.45,10.72,0.73,0.63,12));
    put(m.light,cyl(x,z,17.77,0.29,0.77,0.91,12));
  }
  const rim = [[-31,4.2],[-12.7,13.8],[12.7,13.8],[31,4.2]];
  const drum = [[-31,-5],[0,-34],[31,-5],...rim.slice().reverse()];
  put(m.bronze,poly(drum,17.99,18.16));
  put(m.light,poly(drum,18.16,23.35));
  put(m.concrete,poly(drum,23.35,23.48));
  // Two shallow planted returns follow the wing walls. Keep a service
  // walk around the pitched light instead of an unbroken flat roof.
  for (const s of [-1,1]) {
    const [bed,len]=segment([s*3,-24],[s*23,-4]);
    put(m.light,box(bed,0,0,23.48,len,0.42,2.44));
    put(m.soil,box(bed,0,0,23.90,len-0.35,0.09,2.1));
    for (let u=-len/2+0.9;u<len/2;u+=1.45) hedge(bed,u,0,23.96,1.92,1.47);
  }
  for (let i=0;i<3;i++) {
    const [f,len] = segment(rim[i],rim[i+1]);
    const n = Math.round(len / 2.23);
    for (let j=0;j<n;j++) {
      const u=((j + 0.5)/n - 0.5)*len;
      if(i === 1 || Math.abs(u)>6.8) put(m.stone,box(f,u,0.1,18.16,0.85,5.21,0.47));
    }
    put(m.glow,box(f,0,-0.15,17.89,len-0.3,0.12,0.21));
    put(m.brass,box(f,0,0.1,23.35,len,0.17,0.56));
    put(m.soil,box(f,0,-1.37,23.48,len-1.55,0.36,2.24));
    for (let u=-len/2+1.22;u<len/2-0.7;u+=1.07) hedge(f,u,-1.32,23.75,2.15,2.34);
    if(i!==1) {
      const [x,z] = f.P(0,0);
      put3DStackedText(LMK,[{ text:'GRAND HYATT',mat:m.lettering,charH:1.24,depth:0.36,track:0.14 }],
        x,20.74,z,...f.v,hotel,{ maxWidth:12.6,embed:0.12 });
      put(m.lettering,box(f,0,0.07,19.73,0.09,2.02,0.23));
    }
  }

  // A raised median carries the palm trunks and all nine flag footings.
  const median = [[-12,22.7],[-10.4,20.2],[10.4,20.2],[12,22.7],[10.4,26.9],[-10.4,26.9]];
  put(m.light,poly(median,ARRIVAL,6.99));
  put(m.soil,box(gh,0,22.34,6.99,19.7,0.08,3.18));
  for (const u of [-8,0,8]) tree(u,22.35,7.01,0.87);
  for (let u=-9.2;u<10;u+=1.12) hedge(gh,u,23.4,7.01,1.35,1.1);
  for (let k=-4;k<=4;k++) {
    const u=k*2.38, v=25.4, height=k===0 ? 12.55 : 10.82;
    const [x,z]=gh.P(u,v);
    put(m.dark,cyl(x,z,6.99,0.49,0.31,0.23,8));
    put(m.silver,cyl(x,z,7.46,height,0.09,0.06,8));
    put(m.brass,cyl(x,z,7.46+height,0.19,0.13,0.1,6));
    const tip=7.4+height;
    for (const [offset,dy,mat] of [[0,0.49,m.red],[0.49,0.49,k===0?m.light:m.red]]) {
      put(mat,box(gh,-0.69+u,v,tip-offset-dy,1.38,dy,0.06));
    }
  }

  // Shoulder screens: both housings physically intersect their backing walls.
  const west = frame(-604.5,1168.8,0);
  put(m.light,box(west,0,0,-0.13,17.25,22.9,13.6),mall);
  const curved = curvedCornerHousing(LMK,-603.5,1168.2,10.05,12.1,0.06,1.49,11.74,
    { radialDepth:5.6,segs:12,chassisMat:m.dark,browMat:m.light,fid:mall });
  panels.push({ ...curved,sd:7.2,fid:mall,nm:'PI-The-Curved' });
  const east = frame(HYATT_SHOULDER.x,HYATT_SHOULDER.z,-Math.PI/2);
  put(m.light,box(east,0,-3.02,-0.11,HYATT_SHOULDER.w,23.42,6.58),mall);
  panel(east,14.65,11.6,10.37,0.27,'PI-Shoulder-NE',8.1);
  // The short green barrel sits in front of (not inside) the screen wall.
  // Ground it on the stepped deck; leave the column and return lane clear.
  const g = HYATT_GALLERY;
  const gallery = frame(...gh.P(g.u,g.v),gh.a);
  put(m.light,box(gallery,0,0,ARRIVAL,11.35,g.y-ARRIVAL,5.14));
  for (let u = -5.2; u <= 5.2; u += 0.8) {
    put(m.stone,box(gallery,u,2.58,ARRIVAL,0.11,g.y-ARRIVAL,0.09));
  }
  buildSpaceframeSkylight(LMK,LK,{ kind:'barrel',cx:gallery.cx,cz:gallery.cz,ang:gh.a,
    len:g.length,span:g.span,yRoof:g.y,curbH:0.16,rise:2.1,nRibs:10 },
  { curb:m.light,frame:m.bronze,glass:m.galleryGlass ?? m.skylight },hotel);

  // Pitched conservatory with two smaller hipped lights; paired banks of
  // architectural uplights live on the garden roof, not on the forecourt.
  const [cx,cz] = gh.P(0,-6.4);
  buildSpaceframeSkylight(LMK,LK,{kind:'pitched',cx,cz,ang:gh.a,yRoof:23.46,
    len:23.4,span:9.3,rise:2.25,curbH:0.74,nRibs:9 },
  { curb:m.light,frame:m.dark,glass:m.skylight },hotel);
  for (const s of [-1,1]) {
    const u=18.5*s;
    put(m.light,box(gh,u,-3,23.48,5.4,0.6,5.4));
    put(m.skylight,LK.hip(gh,u-2.9,u+2.9,-5.7,-0.3,24.08,25.87));
  }
  put(m.lawn,box(gh,0,4.91,23.48,30.4,0.23,9.75));
  for (let u=-12;u<=12;u+=2) {
    put(m.dark,box(gh,u,2.22,23.71,0.52,0.56,0.58));
    put(m.glow,box(gh,u,1.93,23.9,0.44,0.33,0.09));
  }
  for (const u of [-22,-17,-12,-8,-4,0,4,8,12,17,22]) {
    const v=10 - Math.max(0,Math.abs(u)-10)*0.49;
    tree(u,v,23.48,0.58 + 0.055 * Math.sin(u));
    for (let d=-1;d<=1;d++) hedge(gh,u+d,v,23.48,2.27,2.9);
  }
}


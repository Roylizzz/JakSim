import * as THREE from 'three';
import { put3DText } from './text-3d.js';
import { registerWorldSeat, registerWorldInteraction, registerWorldVenue } from '../../sim/citywide-world-intelligence.js';

// Gedung Jaya w155111929, not the former Sarinah outlet. Survey and image
// references: docs/research/thamrin-jaya.md. Local +u = Thamrin, +v = Wahid Hasyim.
export function jayaFrame(frame, ring) {
  const se = ring.reduce((a,b) => a[0]+a[1] > b[0]+b[1] ? a : b);
  const sw = ring.reduce((a,b) => a[1]-a[0] > b[1]-b[0] ? a : b);
  return frame(...se, Math.atan2(se[1]-sw[1], se[0]-sw[0]));
}

// A single continuous channel, including the shallower centre foot. No second
// superimposed glow mesh or planar badge competing for the same depth.
function goldenArches(w,h,depth) {
  const shape = new THREE.Shape();
  shape.moveTo(-.5,0);
  shape.bezierCurveTo(-.49,.52,-.38,1,-.235,1);
  shape.bezierCurveTo(-.132,1,-.052,.81,0,.56);
  shape.bezierCurveTo(.052,.81,.132,1,.235,1);
  shape.bezierCurveTo(.38,1,.49,.52,.5,0);
  shape.lineTo(.368,0);
  shape.bezierCurveTo(.361,.45,.309,.919,.235,.919);
  shape.bezierCurveTo(.147,.919,.073,.49,.066,.056);
  shape.lineTo(-.066,.056);
  shape.bezierCurveTo(-.073,.49,-.147,.919,-.235,.919);
  shape.bezierCurveTo(-.309,.919,-.361,.45,-.368,0);
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape,{depth,curveSegments:5,bevelEnabled:false}).scale(w,h,1);
}

// One unbroken wrap. The skin and its recess use concentric end points, so
// even a grazing view of the return has no backwards ad, floating plate or seam.
function wrap(radius,steps=10) {
  const path = [[-6.8,radius-1.2]];
  for (let i=0; i<=steps; i++) {
    const a = Math.PI*i/(2*steps);
    path.push([-1.25+radius*Math.sin(a),-1.2+radius*Math.cos(a)]);
  }
  path.push([radius-1.25,-8.8]);
  return path;
}

// Unroll by arc length so a letter stays the same width around the corner.
export function jayaDisplay(f) {
  const path=wrap(2.365,24).map(p=>f.P(...p)), lengths=[0], pos=[], uv=[];
  for (let i=1;i<path.length;i++) {
    const [x,z]=path[i], [a,b]=path[i-1];
    lengths.push(lengths[i-1]+Math.hypot(x-a,z-b));
  }
  for (let i=1;i<path.length;i++) {
    for (const [j,v] of [[i-1,0],[i,0],[i,1],[i-1,0],[i,1],[i-1,1]]) {
      pos.push(path[j][0],7.93+2.23*v,path[j][1]);
      uv.push(lengths[j]/lengths.at(-1),v);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  return g;
}

// Original house creative, not a claim about the campaign playing today.
function paintDisplay(c,w,h) {
  c.fillStyle='#cc1021'; c.fillRect(0,0,w,h);
  c.fillStyle='#fff0ce'; c.fillRect(262,0,510,h);
  c.fillStyle='#ffbd13'; c.fillRect(0,h-7,w,7);
  c.textAlign='center';
  c.fillStyle='#af101b'; c.font='900 78px sans-serif';
  c.fillText("McDonald's",517,96,446);
  c.font='bold 38px sans-serif'; c.fillText('THAMRIN JAYA',517,150);
  for (const x of [130,900,1130]) {
    c.fillStyle='#ffca20';
    if (x===900) {
      for (let k=0;k<9;k++) c.fillRect(x-58+k*13,12+(k%3)*9,10,109);
      c.fillStyle='#9b101a'; c.fillRect(x-65,77,130,74);
      c.fillStyle='#ffcc23'; c.fillRect(x-44,103,88,11);
      continue;
    }
    c.beginPath(); c.ellipse(x,73,92,55,0,Math.PI,2*Math.PI); c.fill();
    c.fillStyle='#fff4cd';
    for (let j=-3;j<=3;j++) c.fillRect(x+j*19,35+j*j*2,7,4);
    for (const [y,col,width] of [[73,'#82ad26',190],[84,'#58241b',180],[99,'#ffcb24',192],[111,'#66281a',180],[129,'#ffa531',170]]) {
      c.fillStyle=col; c.fillRect(x-width/2,y,width,16);
    }
  }
}

// The service way separates the open court from the tower. This is a
// visual reconstruction envelope, not an assertion of cadastral ownership.
export const JAYA_COURT=[[-542,351],[-519,351],[-519,355],[-524,360.5],[-542,360]];

function buildJayaCourt(ctx,m,fid) {
  const f=ctx.LK.frame(-542,351,0);
  const put=(mat,g)=>ctx.LMK.put(mat,g,fid);
  const box=(mat,...a)=>put(mat,ctx.box(f,...a));
  const post=(mat,u,v,...a)=>put(mat,ctx.cyl(...f.P(u,v),...a));
  put(m.litStone??m.paving,ctx.ext([JAYA_COURT],-.08,.19));
  for (let i=1;i<9;i++) box(m.grey,9.1,i,.19,18,.012,.042);
  for (const u of [1,5,9,13,17]) box(m.grey,u,4.5,.19,.04,.014,8.9);

  // Two clusters leave a walk-through from the south door to the public path.
  const courtTables = [[3,2.38],[7,2.38],[11,2.38],[3,6.5],[7,6.5],[11,6.5],[18.5,2.38]];
  for (let ti = 0; ti < courtTables.length; ti++) {
    const [u,v] = courtTables[ti];
    const [txW, tzW] = f.P(u, v);
    const tableId = `jaya_court_t${ti}`;
    post(m.rib,u,v,.19,.72,.19,.10,8);
    box(m.wood,u,v,.91,1.28,.085,.88);
    post(m.bronze,u,v,.995,1.94,.045,.045,6);
    post(m.litFabric??m.white,u,v,2.54,.47,1.78,.09,8);
    post(m.litFabric??m.white,u,v,2.45,.09,1.78,1.78,8);
    post(m.bronze,u,v,3.01,.085,.067,.046,6);
    for (const d of [-1,1]) for (const dx of [-.36,.36]) {
      box(m.rib,u+dx,v+d*.79,.19,.32,.43,.31);
      box(m.red,u+dx,v+d*.79,.62,.46,.07,.44);
      box(m.red,u+dx,v+d*.98,.69,.46,.46,.074);
      const [sxW, szW] = f.P(u + dx, v + d * 0.79);
      registerWorldSeat(ctx, {
        x: sxW, y: 0.62, z: szW,
        yaw: Math.atan2(-(tzW - szW), txW - sxW),
        kind: 'cafe_chair', tableId, tableX: txW, tableZ: tzW,
        venueOsmId: 'w155111929:mcd', elevated: false,
      });
    }
  }
  for (const [u,v,w,d] of [[.51,4.45,.72,8.6],[6.9,8.54,11.96,.72],[13.44,6.98,.75,3.84],
    [16.81,8.49,2.26,.76],[21.85,2.12,.82,3.86]]) {
    box(m.bronze,u,v,.19,w,.54,d);
    box(m.leaf,u,v,.73,w+.06,.47,d+.06);
    const count=Math.ceil(Math.max(w,d)/1.12);
    for (let i=0;i<count;i++) {
      const t=(i+.5)/count-.5;
      post(m.leaf,u+(w>d?t*w:0),v+(w>d?0:t*d),1.18,.22+.14*(i%2),.37,.22,6);
    }
  }
  for (const v of [.38,4.44,8.5]) {
    for (const u of [.5,13.45]) post(m.rib,u,v,.19,3.52,.044,.044,6);
    for (let j=0;j<12;j++) {
      const step=12.95/12, height=i=>3.65-.41*Math.sin(Math.PI*i/12);
      const u=.5+step*(j+.5), y=(height(j)+height(j+1))/2;
      const [x,z]=f.P(u,v);
      put(m.rib,new THREE.BoxGeometry(step+.018,.024,.024)
        .rotateZ(Math.atan2(height(j+1)-height(j),step)).translate(x,y,z));
      post(m.rib,u,v,y-.13,.13,.023,.023,5);
      put(m.light,new THREE.OctahedronGeometry(.088).translate(x,y-.185,z));
    }
  }
  box(m.rib,16.96,6,.19,.52,.13,1.06);
  box(m.bronze,16.96,6,.32,.13,1.36,.96);
  for (let i=0;i<5;i++) box(i?m.white:m.red,17.04,6,1.4-i*.18,.035,i?.045:.22,.72);
  const [qbX, qbZ] = f.P(16.1, 6.0);
  registerWorldInteraction(ctx, {
    kind: 'venue_counter', x: qbX, y: 0.24, z: qbZ,
    yaw: Math.atan2(0, 1), capacity: 6, venueOsmId: 'w155111929:mcd', label: "McD Thamrin Court Counter",
  });
}

export function buildThamrinJaya(ctx, site, m) {
  const {ring, fid, cx, cz, scaleR} = site;
  const {LMK, box, cyl, ext} = ctx;
  const f = jayaFrame(ctx.LK.frame,ring);
  const put = (mat,geo) => LMK.put(mat,geo,fid);
  const b = (mat,...dims) => put(mat,box(f,...dims));
  const slab = (mat,points,y0,y1) => put(mat,ext([points.map(p=>f.P(...p))],y0,y1));
  const post = (mat,u,v,...dims) => put(mat,cyl(...f.P(u,v),...dims));
  const mark = (u,v,y,w,h,d,side) => {
    const [x,z] = f.P(u,v);
    put(m.litArches??m.gold,goldenArches(w,h,d).rotateY(f.ry+(side ? Math.PI/2 : 0)).translate(x,y,z));
  };

  // The early modernist office is a pale wall with narrow horizontal windows
  // behind dark blades. Its opaque shaft must NOT descend through the terrace.
  const H = 46, sill = 8.05, floor = (H-sill)/11;
  put(m.glass,ext([scaleR(ring,.986)],sill,H-.4));
  for (let i=0;i<11;i++) {
    const y = sill+i*floor;
    put(m.stone,ext([ring],y,y+floor*.57));
  }
  put(m.stone,ext([ring],H-.54,H-.16));
  for (const e of ctx.edges(ring,2)) {
    const [mx,mz] = e.fr.P(e.l/2,0);
    const side = Math.sign((mx-cx)*e.fr.v[0]+(mz-cz)*e.fr.v[1]);
    const n = Math.round(e.l/1.85);
    for (let j=0;j<n;j++) {
      put(m.rib,box(e.fr,(j+.5)*e.l/n,side*.055,sill,.135,H-sill,.33),fid);
    }
  }
  m.parapet(m.bronze,ring,H-.24,H+.52,fid,.26);
  for(const side of [false,true]) {
    const [x,z]=side?f.P(.13,-24):f.P(-6,.32);
    put3DText(LMK,m.rib,'JAYA',x,H-1.85,z,...(side?f.u:f.v),1.34,.08,fid,.085,.045,{carrierMat:m.alu});
  }
  m.roof(ring,cx,cz,H-.12,fid,{pentH:3.8,pentMat:m.bronze,antenna:true});

  // Stepped glazing below the office plate. The southeast corner is genuinely
  // hollow on both levels; solid glass ends behind the open bays.
  const rear = [[-22.04,0],[-22.42,-57.1],[-.38,-57.1],[-.15,-23],[-14,-23],[-14,0]];
  slab(m.glass,rear,.05,sill);
  for (let i=0;i<10;i++) b(m.bronze,-.15-i*.022,-24-i*3.5,.15,.34,7.9,.24);
  b(m.bronze,-.21,-40,3.6,.38,.38,34);
  b(m.bronze,-18,.01,3.6,8,.38,.28);
  b(m.bronze,-18,.01,6.8,8,1.25,.28);
  const ground = [[-14,-23],[-1.85,-23],[-1.85,-1.45],[-6.8,-1.45],[-6.8,0],[-14,0]];
  slab(m.lobbyGlass??m.warm,ground,.2,3.51);
  b(m.wood,-9.2,-2.55,.28,.33,2.83,3.8);
  b(m.wood,-8.0,-10.0,.28,1.0,.86,8.2);
  b(m.bronze,-7.24,-11.49,.04,13.55,.21,23.6);
  b(m.bronze,-1.73,-1.7,.25,.57,3.25,.68);
  for (const v of [-4.64,-8.02,-10.8,-13.6,-16.4,-19.2,-22.84]) b(m.alu,-1.82,v,.25,.12,3.23,.085);
  for (const u of [-13.95,-11.55,-9.15,-6.86]) b(m.alu,u,.02,.25,.08,3.23,.12);
  // Door reveals, pull bars and overhead blade at the public entrance.
  b(m.rib,-1.81,-6.32,.25,.17,3.18,3.24);
  for (const s of [-1,1]) {
    b(m.lobbyGlass??m.glass,-1.7,-6.32+s*.765,.27,.1,2.54,1.47);
    b(m.alu,-1.615,-6.32+s*.14,.96,.085,.97,.052);
  }
  b(m.rib,-1.25,-6.32,2.84,1.22,.65,.15);
  mark(-1.23,-6.255,2.92,.53,.46,.058,false);
  mark(-1.88,-3.27,.26,2.34,2.14,.24,true);

  // Mirrored fascia, mitred at the corner; slatted soffit underneath. No
  // extruded office shell, café umbrellas or free-floating bulbs in the lane.
  const apron = [[-14,-23],[.96,-23],[.96,.8],[-14,.8]];
  slab(m.rib,apron,3.49,3.66);
  slab(m.blue,apron,3.66,5.05);
  slab(m.alu,apron,5.05,5.17);
  for (let i=0;i<9;i++) b(m.wood,-1.6+i*.29,-11.14,3.43,.105,.065,23.64);
  for (let i=0;i<5;i++) b(m.light,-.35,-2.6-4.55*i,3.4,1.35,.06,.09);
  for (let i=0;i<9;i++) b(m.alu,.97,-1.83-i*2.62,3.62,.075,1.45,.052);
  for (let i=0;i<5;i++) b(m.alu,-1.45-i*2.72,.82,3.62,.052,1.45,.075);
  mark(-1.72,.795,3.55,2.79,2.38,.235,false);

  const upper = [[-14,-23],[.96,-23],[.96,-14],[-2.45,-14],[-2.45,-2.3],
    [-6.8,-2.3],[-6.8,.8],[-14,.8]];
  slab(m.lobbyGlass??m.warm,upper,5.17,7.95);
  b(m.wood,-6.9,-6.3,5.18,.19,2.65,7.9);
  for (let i=0;i<6;i++) b(m.alu,-2.44,-2.34-i*2.31,5.17,.12,2.71,.066);
  for (const u of [-13.95,-11.55,-9.15,-6.86]) b(m.alu,u,.8,5.17,.08,2.7,.105);
  // L2 rail: fine aluminium stanchions above a shallow smoked kick panel.
  // Keep the top open rather than rendering an opaque 'glass' wall.
  for (const [east,span,bays] of [[false,7.64,5],[true,14.7,9]]) {
    const rail = (mat,s,y,len,h,t) => east ? b(mat,.84,.68-s,y,t,h,len) : b(mat,.84-s,.68,y,len,h,t);
    rail(m.blue,span/2,5.17,span,.35,.07);
    rail(m.alu,span/2,6.14,span,.075,.083);
    for (let j=east?1:0;j<=bays;j++) rail(m.alu,j*span/bays,5.17,.068,.98,.068);
  }
  const l2Tables = [[-5.45,-.32],[-3.01,-.32],[-.35,-.32],[-.35,-3.4],[-.35,-6.28],[-.35,-9.15],[-.35,-12]];
  for (let ti = 0; ti < l2Tables.length; ti++) {
    const [u,v] = l2Tables[ti];
    const [txW, tzW] = f.P(u, v);
    const tableId = `jaya_l2_t${ti}`;
    post(m.rib,u,v,5.17,.72,.095,.065,6);
    b(m.wood,u,v,5.89,.75,.075,.69);
    for (const side of [-1,1]) {
      b(m.rib,u,v+side*.56,5.17,.34,.44,.3);
      b(m.wood,u,v+side*.56,5.61,.43,.06,.39);
      b(m.wood,u,v+side*.74,5.65,.43,.36,.06);
      const [sxW, szW] = f.P(u, v + side * 0.56);
      registerWorldSeat(ctx, {
        x: sxW, y: 5.61, z: szW,
        yaw: Math.atan2(-(tzW - szW), txW - sxW),
        kind: 'terrace_chair', tableId, tableX: txW, tableZ: tzW,
        venueOsmId: 'w155111929:mcd', elevated: true,
      });
    }
  }
  slab(m.rib,apron,7.91,8.14);
  for (const v of [-2.4,-5.5,-8.6,-11.7]) b(m.light,-.57,v,7.85,1.54,.065,.088);
  b(m.alu,-10.4,.34,8.14,7.2,1.8,.97);
  b(m.alu,.38,-15.9,8.14,1.22,1.8,14.2);
  slab(m.rib,[...wrap(2.32),[-3.1,-8.8],[-3.1,-3.1],[-6.8,-3.1]],7.81,10.28);
  const display=ctx.mkCanvasPBR?.(1280,170,'jayaCorner',paintDisplay,
    {emissive:0xffffff,emissiveIntensity:.84,alwaysLit:true,roughness:.46}) ?? m.screen;
  put(display,jayaDisplay(f));
  for (const y of [7.82,10.16]) slab(m.alu,[...wrap(2.39),...wrap(2.29).reverse()],y,y+.1);
  for (const u of [-5.9,-4.4,-2.9,-1.4,.1]) {
    b(m.wood,u,-.25,3.4,1.43,.08,1.98);
    for (const v of [-.82,.3]) post(m.light,u,v,3.36,.05,.086,.086,8);
  }
  // A queue board and narrow planters stay on the shop side of the tactile path.
  for (const v of [-9.2,-12.6,-15.8]) {
    b(m.bronze,-1.26,v,.184,.78,.56,1.88);
    b(m.rib,-1.26,v,.74,.82,.065,1.93);
    for (const d of [-.57,0,.57]) post(m.leaf,-1.26,v+d,.805,.45,.33,.25,7);
  }
  b(m.rib,-.55,-4.06,.19,.44,.1,.85);
  b(m.bronze,-.55,-4.06,.29,.08,1.36,.79);
  for (let i=0;i<4;i++) b(i===0?m.gold:m.white,-.5,-4.06,1.42-i*.19,.025,i===0?.14:.045,.56);

  // East sidewalk follows the rotated edge all the way to the north end.
  // Service way w458636896 passes just south; paving and trees stop before it.
  const walk = [[-.42,-57],[4.38,-57],[4.54,.97],[-14.4,.97],[-14.4,0],[-.42,0]];
  slab(m.paving,walk,.025,.182);
  b(m.gold,2.54,-28,.182,.32,.022,57.7);
  b(m.stone,4.29,-28,.182,.2,.048,57.7);
  for (let i=0;i<13;i++) b(m.grey,1.985,-1-i*4.48,.182,4.35,.01,.065);
  for (const v of [-10.7,-24.7,-36.7,-48.7]) {
    b(m.grey,3.63,v,.182,.99,.025,1.38);
    ctx.state.EXTRA_TREES.push([...f.P(3.63,v),11,.72,.78,2]);
  }
  for (const [u,v] of [[3.72,-1.35],[3.72,-4.15],[-5.56,.54]]) {
    b(m.rib,u,v,.182,.37,.058,.37);
    post(m.orange,u,v,.24,.63,.165,.038,8);
    post(m.white,u,v,.56,.106,.109,.086,8);
  }
  const shrubs = [];
  for (const u of [-8.06,-9.12,-10.18,-11.24,-12.3,-13.36]) {
    const [x,z] = f.P(u,.48);
    post(m.grey,u,.48,.182,.59,.305,.45,8);
    shrubs.push([x,.745,z,-f.a,.82,.88,.77,.22,.49,.17,'shrubPucuk']);
  }
  if (ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs('thamrin_jaya',shrubs);
  else if (globalThis.window) (window.__EXTRA_SHRUBS ||= []).push(...shrubs);
  // The photographed directory is a JAYA pylon, not another McDonald's pole.
  b(m.grey,-17.4,1.09,0,3.44,.31,.85);
  b(m.stone,-17.4,1.09,.31,2.92,6.98,.38);
  for (let i=0;i<6;i++) b(m.bronze,-17.4,1.285,1.03+i*.93,2.9,.066,.04);
  const [x,z] = f.P(-17.4,1.28);
  put3DText(LMK,m.rib,'JAYA',x,6.41,z,...f.v,.59,.079,fid,.11,.035);
  buildJayaCourt(ctx,m,fid);
  // Publish McDonald's Thamrin Jaya real East public entrance, patio hub, ojol pickup & Gedung Jaya security post
  const [mcdDoorX, mcdDoorZ] = f.P(-1.35, -6.32);
  const [mcdOjolX, mcdOjolZ] = f.P(2.45, -4.60);
  const [jayaGuardX, jayaGuardZ] = f.P(-16.2, 0.25);
  const [jayaOffDoorX, jayaOffDoorZ] = f.P(0.45, -34.0);
  registerWorldVenue(ctx, {
    osmId: 'w155111929:mcd',
    parentOsmId: 'w155111929',
    x: mcdDoorX, y: 0.24, z: mcdDoorZ,
    outX: f.u[0], outZ: f.u[1],
    kind: 'cafe',
    name: "McDonald's Thamrin Jaya",
    capacity: 95,
    openH: 0, closeH: 24,
    patioX: -533.0, patioZ: 355.4,
    hasShelter: true, shelterRadius: 5.5,
  });
  registerWorldVenue(ctx, {
    osmId: 'w155111929:office',
    parentOsmId: 'w155111929',
    x: jayaOffDoorX, y: 0.24, z: jayaOffDoorZ,
    outX: f.u[0], outZ: f.u[1],
    kind: 'office',
    name: 'Gedung Jaya Thamrin',
    capacity: 180,
    openH: 7, closeH: 20,
    hasShelter: true, shelterRadius: 5.0,
  });
  registerWorldInteraction(ctx, {
    kind: 'ojol_pickup', x: mcdOjolX, y: 0.24, z: mcdOjolZ,
    yaw: Math.atan2(-f.u[1], f.u[0]), capacity: 5, venueOsmId: 'w155111929:mcd', label: "McD Thamrin GoFood/GrabFood",
  });
  registerWorldInteraction(ctx, {
    kind: 'guard_post', x: jayaGuardX, y: 0.24, z: jayaGuardZ,
    yaw: Math.atan2(-f.v[1], f.v[0]), capacity: 2, venueOsmId: 'w155111929', label: 'Pos Satpam Gedung Jaya',
  });
  if (fid>=0) Object.assign(ctx.FT[fid],{top:H+4,hTxt:'46 m · Gedung Jaya',
    hSrc:'Gedung Jaya, Jl. M.H. Thamrin 12. McDonald’s: area makan luar dan balkon lantai dua. Tata letak meja dan payung merupakan estimasi.'});
}

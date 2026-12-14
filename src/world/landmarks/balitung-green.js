// South detailed pass. Geometry and photographic limits: docs/research/balitung-green.md.
import * as THREE from 'three';
import { PLINTH_EMBED_Y, tubeBetween } from '../arch/tectonic-kernel.js';
import { ownsBalitungPark } from '../streetscape/residential-amenities.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';

const Y = .19; // interior promenade. Only the two landings rise to the .46 sidewalk.
const wells = [[-2114.1,5330.6],[-2102.8,5330.6]];
const outer = [
  [-2127.3,5337.7],[-2117,5337.7],[-2115.9,5336.6],
  [-2115.9,5326],[-2114.4,5324.5],[-2102.6,5324.5],[-2101,5325.9],
  [-2097,5325.9],[-2094,5326.15],[-2065.3,5336.05],[-2062.8,5337.7],
  [-2062.8,5339.9],[-2064,5340.6],[-2092,5340.6],[-2093.3,5341.9],
  [-2093.3,5344],[-2095.7,5344],
  [-2095.7,5342.4],[-2096.8,5341.3],[-2127.3,5341.3],
];
const garden = [
  [-2101,5328],[-2096.5,5328],[-2094.5,5328.2],[-2066.6,5337.7],
  [-2066.9,5338.6],[-2099.9,5338.6],[-2101,5337.4],
];
const play = [
  [-2112.75,5328.4],[-2112.2,5327],[-2110.8,5326.55],[-2106.2,5326.55],
  [-2104.85,5327],[-2104.25,5328.4],[-2104.25,5333.8],[-2104.8,5335.2],
  [-2106.2,5335.8],[-2110.8,5335.8],[-2112.2,5335.2],[-2112.75,5333.8],
];

function promenade({put,ext,m}) {
  const holes = wells.map(([x,z]) => [[x-.71,z-.71],[x+.71,z-.71],[x+.71,z+.71],[x-.71,z+.71]]);
  // One top surface: no overlapping ribbons at the island fork, play apron, tree pits or tactile turn.
  put('promenade',m.concrete,ext([outer,garden,play,...holes],PLINTH_EMBED_Y,Y));
  put('play-court',m.sand,ext([play],PLINTH_EMBED_Y,Y-.012));
  for (const hole of holes) put('tree-well',m.soil,ext([hole],PLINTH_EMBED_Y,Y-.055));
  // Yellow guidance leading to the junction, not a painted strip across the play surface.
  const turn = [[-2127.3,5339.95],[-2113.6,5339.95],
    [-2113.6,5334],[-2113.29,5334],[-2113.29,5339.95],
    [-2094.34,5339.95],[-2094.34,5344],
    [-2094.66,5344],[-2094.66,5340.26],
    [-2127.3,5340.26]];
  put('guidance',m.tactile,ext([turn],Y-.02,Y+.018));

  // Cut each grade break explicitly. Triangulating the full polygon before
  // applying the slope would interpolate its height across the flat court.
  function landing(ring,bars,dist) {
    const grade = (g,isTape) => {
      const p=g.attributes.position;
      for(let i=0;i<p.count;i++) {
        const t=dist(p.getX(i),p.getZ(i));
        if(isTape || p.getY(i)>0) p.setY(i,p.getY(i)+(.46-Y)*t);
      }
      g.computeVertexNormals();
      return g;
    };
    put('promenade',m.concrete,grade(ext([ring],PLINTH_EMBED_Y,Y),false));
    put('guidance',m.tactile,grade(ext([bars],Y-.02,Y+.018),true));
  }
  landing([[-2131.016,5337.7],[-2127.3,5337.7],[-2127.3,5341.3],[-2130.988,5341.3]],
    [[-2130.96,5339.95],[-2127.3,5339.95],[-2127.3,5340.26],[-2130.96,5340.26]],
    (x,z)=>(-2127.3-x)/(3.702-(z-5339.5)*.5/63.5));
  landing([[-2093.3,5344],[-2093.3,5347.761],[-2095.7,5347.798],[-2095.7,5344]],
    [[-2094.34,5344],[-2094.34,5347.70],[-2094.66,5347.70],[-2094.66,5344]],
    (x,z)=>(z-5344)/(3.7795-(x+2094.5)*2/130.5));
}

function playground({put,m,frame,box,rod}) {
  const y=Y-.012, f=frame(-2110.25,5331.8,0);
  // Arched side frames around the moulded platform, with an open crawl-through underneath.
  for (const dx of [-.53,.53]) {
    const shape=new THREE.Shape();
    shape.moveTo(-.58,0); shape.lineTo(-.58,1.65);
    shape.bezierCurveTo(-.55,2.45,.55,2.45,.58,1.65);
    shape.lineTo(.58,0); shape.lineTo(.37,0); shape.lineTo(.37,.56);
    shape.bezierCurveTo(.36,.99,-.36,.99,-.37,.56); shape.lineTo(-.37,0);
    const arch=new THREE.Path();
    arch.moveTo(-.32,1.51); arch.lineTo(.32,1.51);
    arch.bezierCurveTo(.32,2.06,-.32,2.06,-.32,1.51);
    shape.holes.push(arch);
    const panel=new THREE.ExtrudeGeometry(shape,{depth:.09,bevelEnabled:false,curveSegments:6});
    put('play-turret',m.sand,panel.rotateY(Math.PI/2).translate(f.cx+dx-.045,y,f.cz));
    rod('ladder',m.red,f.P3(dx,.50,y+1.34),f.P3(dx,1.27,y+.02),.058);
  }
  put('play-turret',m.brick,box(f,0,0,y+1,.985,.13,1.17));
  for(let i=1;i<=4;i++) put('ladder',m.red,box(f,0,1.27-i*.133,y+i*.225,.99,.061,.17));
  // Sweep a U-channel along the curving slide profile. No stacked flat blocks.
  const profile=[[0,1.13],[.41,1.12],[.8,1.01],[1.75,.35],[2.06,.23],[2.52,.22]];
  const points=[];
  const cross=([v,h])=>[[-.46,.17],[-.38,0],[.38,0],[.46,.17]].map(([u,t])=>f.P3(u,-.49-v,y+h+t));
  const under=([x,h,z])=>[x,h-.061,z];
  const face=(a,b,c,d)=>points.push(a,b,c,c,d,a);
  for (let i=1;i<profile.length;i++) {
    const a=cross(profile[i-1]), b=cross(profile[i]);
    for(let j=0;j<3;j++) {
      face(a[j],a[j+1],b[j+1],b[j]);
      face(under(a[j]),under(b[j]),under(b[j+1]),under(a[j+1]));
      if(i===1) face(a[j],under(a[j]),under(a[j+1]),a[j+1]);
      if(i===profile.length-1) face(b[j],b[j+1],under(b[j+1]),under(b[j]));
    }
    face(a[0],b[0],under(b[0]),under(a[0]));
    face(a[3],under(a[3]),under(b[3]),b[3]);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));
  g.computeVertexNormals(); put('slide',m.blue,g);
  const s=frame(-2106.37,5331,0);
  for (const dx of [-1.25,1.25]) {
    for (const dz of [-1.04,1.04]) rod('swing',m.sand,s.P3(dx,dz,y),s.P3(dx,0,y+2.32),.073);
  }
  rod('swing',m.red,s.P3(-1.34,0,y+2.3),s.P3(1.34,0,y+2.3),.074);
  for(const dx of [-.56,.56]) {
    for(const dir of [-1,1]) rod('swing',m.steel,s.P3(dx+.24*dir,0,y+.47),s.P3(dx+.29*dir,0,y+2.3),.019);
    put('swing-seat',m.blue,box(s,dx,0,y+.42,.56,.075,.35));
  }
}

function edges({put,m,frame,box,cyl,rod,lite}) {
  // Openwork concrete edge in two independent returns: leave a 3.6 m landing.
  for (const mid of [5336.32,5342.68]) {
    const f=frame(-2127.08,mid,Math.PI/2);
    for(const u of [-1.25,1.25]) put('roster',m.concrete,box(f,u,0,PLINTH_EMBED_Y,.2,1.28,.32));
    put('roster',m.stone,box(f,0,0,PLINTH_EMBED_Y,2.31,.43,.225));
    put('roster',m.stone,box(f,0,0,.965,2.31,.115,.26));
    for (let i=0;i<5;i++) {
      const u=-.915+i*.4575;
      for(const d of [-1,1]) rod('roster',m.tile,f.P3(u-.23,0,.63-.35*d),f.P3(u+.23,0,.63+.35*d),.052);
    }
  }
  for(const z of [5338.02,5339.4,5340.98]) {
    put('bollard',m.dark,cyl(-2127.15,z,Y,.78,.071,.065,8));
    for (const dy of [.55,.66]) put('bollard',m.tactile,cyl(-2127.15,z,Y+dy,.05,.073,.073,8));
  }
  // Loop steel seats stand just off the walking line, facing the play court and garden.
  for (const [x,z,a] of [[-2115.47,5333.38,Math.PI/2],[-2113,5325.27,0],
      [-2101.66,5333.4,-Math.PI/2],[-2086,5340.22,Math.PI],[-2075,5340.22,Math.PI]]) {
    const f=frame(x,z,a);
    for (const u of [-.69,.69]) {
      for(const v of [-.225,.225]) put('seat',m.dark,box(f,u,v,Y,.063,.59,.064));
      for(const y of [Y,Y+.59]) put('seat',m.dark,box(f,u,0,y,.064,.055,.5));
    }
    const n=lite?2:5;
    for (let i=0;i<n;i++) put('seat',m.dark,box(f,0,((i+.5)/n-.5)*.47,Y+.415,1.67,.063,.47/n-.016));
  }
  for (const [x,z] of [[-2114.9,5336.55],[-2102,5327],[-2079,5339]]) {
    put('lamp',m.green,cyl(x,z,Y,.48,.141,.094,8));
    put('lamp',m.green,cyl(x,z,Y+.48,2.39,.077,.049,8));
    for(const d of [-1,1]) {
      rod('lamp',m.green,[x,Y+2.38,z],[x+.36*d,Y+2.85,z],.04);
      put('lamp',m.cream,new THREE.SphereGeometry(.185,lite?6:9,lite?4:6).translate(x+.36*d,Y+2.98,z));
    }
  }
}

function planting(ctx) {
  // Late native tree hydration removes incidental trunks from hardscape only.
  // Leave narrow breaks in this inexpensive rect mask for the two actual tree pits.
  const clear = ctx.CUSTOM_NO_TREE_RECTS ||= [];
  clear.push(
    [-2131.4,-2115.95,5334.7,5344.25],[-2116.32,-2100.76,5324,5330.53],
    [-2116.32,-2100.76,5330.67,5337.9],[-2116.32,-2114.17,5330.53,5330.67],
    [-2114.03,-2102.87,5330.53,5330.67],[-2102.73,-2100.76,5330.53,5330.67],
    [-2116.32,-2092.5,5337.85,5341.74],[-2096.18,-2092.83,5341.7,5348],
    [-2092.6,-2062.4,5338.18,5341.02],[-2100.9,-2094,5325.46,5328.6],
    [-2094,-2086,5325.7,5331.7],[-2086,-2078,5328.5,5334.5],
    [-2078,-2070,5331.2,5337.3],[-2070,-2062.4,5334,5338.4],
  );
  const trees=[];
  for (const [x,z] of wells) trees.push([x,z,'mahoni',.9,.78,2,Y-.055]);
  for(const [x,z,sp,sc] of [
    [-2123,5305.5,'mahoni',.92],[-2115.1,5310.2,'angsana',1.08],[-2104.9,5316.64,'trembesi',.97],
    [-2122.5,5314.2,'ketapang',.87],[-2096.3,5320.9,'mahoni',1],[-2084.6,5323.7,'angsana',.92],
    [-2076.15,5329.1,'ketapang',.9],[-2063,5332.6,'mahoni',.83],[-2052.3,5338.5,'angsana',.92],
    [-2096.8,5332.4,'angsana',.96],[-2087.6,5335.7,'mahoni',.91],[-2079.8,5337.4,'ketapang',.8],
    [-2114.5,5344.2,'mahoni',.84],[-2104.4,5344.6,'angsana',.88],
    [-2085.2,5343.85,'mahoni',.78],[-2067.8,5343.9,'ketapang',.76],
  ]) trees.push([x,z,sp,sc,.8,2,.075]);

  // Compact native understory along the roster, island and planted setbacks.
  const rows=[];
  for (const [a,b,c,d] of [
    [-2126.28,5335.3,-2126.28,5337.07],[-2126.28,5341.96,-2126.28,5343.87],
    [-2125.1,5336.84,-2117.7,5336.84],[-2124.2,5342.25,-2109,5342.25],
    [-2106,5342.46,-2098.45,5342.46],[-2091.2,5341.7,-2071.2,5341.7],
    [-2115.1,5323.55,-2101.6,5323.55],[-2100.1,5329.05,-2100.1,5337.2],
    [-2098.9,5337.6,-2089.6,5337.6],[-2094,5329.5,-2074.6,5336.08],
    [-2083.8,5327.1,-2063.2,5334.56],[-2059.6,5341.05,-2051.7,5341.05],
  ]) {
    const parts=Math.ceil(Math.hypot(c-a,d-b)/.94), yaw=-Math.atan2(d-b,c-a);
    for(let i=0;i<=parts;i++) {
      const t=i/parts, x=a+(c-a)*t, z=b+(d-b)*t;
      if (trees.some(([tx,tz])=>Math.hypot(x-tx,z-tz)<.88)) continue;
      const tuft=i%3===1;
      rows.push([x,.07,z,yaw,.98,tuft ? .6 : .82,.78,tuft ? .24 : .15,tuft ? .38 : .29,.095,tuft?'shrubGrass':'shrub']);
    }
  }
  (ctx.state.EXTRA_TREES ||= []).push(...trees);
  submitScbdPlanting(ctx,'taman-balitung',rows);
}

export function buildBalitungGreen(ctx, LMK, LK, _addDet, m) {
  const park=ctx.REC?.a?.find(p=>p?.id==='w28207743');
  if (!park?.r?.[0] || !ctx.pts2 || !ownsBalitungPark({id:park.id,t:park.t,ring:ctx.pts2(park.r[0])})) return;
  const fid=ctx.FT?.findIndex(f=>f?.kind==='a' && f.rec?.id===park.id) ?? -1;
  const put=(role,mat,g)=>LMK.put(mat,g,fid,{owner:park.id,role:'park-'+role});
  const rod=(role,mat,a,b,r)=>put(role,mat,tubeBetween(a,b,r,6));
  const {frame,box,cyl,ext}=LK;
  const kit={frame,box,cyl,ext,put,rod,m,lite:ctx.CFG?.mobileLite};
  promenade(kit);
  playground(kit);
  edges(kit);
  planting(ctx);
}

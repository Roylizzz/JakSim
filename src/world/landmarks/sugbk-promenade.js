import { submitScbdPlanting } from './scbd-planting-batch.js';
import * as THREE from 'three';
import { SUGBK_PLAN as SP, sugbkPlazaLayout } from './sugbk-plan.js';
import { SUGBK_ASPHALT_Y } from './sugbk-loop.js';
import { PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { put3DText } from './text-3d.js';

const TAU = 2 * Math.PI, [U,V] = SP.outer;
const FENCE = 1.145, PAVING = .199;
const tangent = t => Math.hypot(U * Math.sin(t), V * Math.cos(t));
const xy = (f,k,t) => f.P(k * U * Math.cos(t), k * V * Math.sin(t));
const normal = (f,t) => f.a + Math.atan2(U * Math.sin(t), V * Math.cos(t));

// Letters refer to the public stadium ring, never the Pintu 1–12 district
// entrances. The eastern footpath has its own unlettered walk-through.
const GATE_AXES = [
  ['A','w1475004320'], ['B','w1115170422','w1115170423'], ['C','w403721034','w403721036'],
  ['D','w403720975'], ['E','w555901296'], ['F','w1115170424','w1115170425'],
  ['G','w28212629'], ['H','w1115170420','w1115170421'], [null,'w167044070']
];

function intercept(f, points) {
  const local = ([x,z]) => {
    const dx = x - f.cx, dz = z - f.cz;
    return [(dx*f.u[0]+dz*f.u[1])/U, (dx*f.v[0]+dz*f.v[1])/V];
  };
  let [x,z] = local(points[0]);
  for (let n = 1; n < points.length; n++) {
    const [u,v] = local(points[n]), dx = u-x, dz = v-z;
    const aa = dx*dx + dz*dz, b = x*dx + z*dz, c = x*x + z*z - FENCE*FENCE;
    if (aa > 1e-12 && c * (u*u + v*v - FENCE*FENCE) <= 0) {
      const q = (-b + (c < 0 ? 1 : -1) * Math.sqrt(Math.max(0,b*b-aa*c))) / aa;
      return Math.atan2(z + q*dz,x + q*dx);
    }
    x = u; z = v;
  }
  return null;
}

export function planSugbkPromenade(roads,f) {
  const gates = [];
  for (const [letter,...ids] of GATE_AXES) {
    const hits = [];
    for (const id of ids) {
      const road = roads.find(rd => rd.id === id);
      if (!road) continue;
      const angle = intercept(f,road.p);
      if (angle === null) continue;
      const half = (letter ? 5.4 : 3.8) / (FENCE*tangent(angle));
      hits.push([angle-half,angle+half]);
    }
    if (!hits.length) continue;
    gates.push({letter,start:Math.min(...hits.map(p=>p[0])),end:Math.max(...hits.map(p=>p[1]))});
  }
  gates.sort((a,b)=>a.start-b.start);
  const runs=[], beds=[], lamps=[];
  const {runs:safe} = sugbkPlazaLayout(roads,f.P);
  for (let i=0;i<gates.length;i++) {
    const a = gates[i].end, b = gates[(i+1)%gates.length].start + (i===gates.length-1 ? TAU : 0);
    if (b <= a) continue;
    runs.push([a,b]);
    const bays = Math.max(1,Math.round((b-a)*tangent((a+b)/2)*FENCE/20));
    for (let j=0;j<bays;j++) {
      const t = a+(b-a)*(j+.5)/bays, half = Math.min((b-a)/bays*.35,6.7/(1.18*tangent(t)));
      if ((t-a)*tangent(t) < 5) continue;
      // Reserve only the parts of the exterior shoulder wholly clear of
      // every mapped road (including the outer cycling route).
      if (!safe.some(([lo,hi]) => [t,t+TAU,t-TAU].some(v => v-half>=lo && v+half<=hi))) continue;
      lamps.push(t);
      if (half*tangent(t)>3.2) beds.push({t,half});
    }
  }
  return {gates,runs,beds,lamps};
}

// Finite-width steel pickets batched per sector. Two opposing faces are
// sufficient below the cap rail, instead of thousands of individual boxes.
function pickets(f,a,b,n) {
  const pos=[];
  for(let i=0;i<n;i++) {
    const t = a+(b-a)*(i+.5)/n;
    const [x,z]=xy(f,FENCE,t), ang=normal(f,t);
    const dx=-Math.sin(ang)*.046, dz=Math.cos(ang)*.046;
    const p=[x+dx,.59,z+dz], q=[x-dx,.59,z-dz], r=[x-dx,2.87,z-dz], s=[x+dx,2.87,z+dz];
    pos.push(...p,...q,...r,...p,...r,...s, ...p,...r,...q,...p,...s,...r);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.computeVertexNormals();
  return g;
}

export function buildSugbkPromenade(ctx, f, fid, bandGeo, mats) {
  const {LMK, LK:{frame}, box,cyl,matWhiteClean:white,woodLM:wood}=ctx;
  const {paver, pale, asphalt, basalt, steel, black, red, lens, soil}=mats;
  const put=(mat,g)=>LMK.put(mat,g,fid);
  const rect=(mat,fr,...dims)=>put(mat,box(fr,...dims));
  const at=(k,t)=>frame(...xy(f,k,t),normal(f,t));
  const band=(mat,k0,k1,y0,y1,a=0,b=TAU)=>{
    const full=b-a>=TAU-1e-6, n=Math.max(3,Math.ceil((b-a)*42)+(full?0:1));
    put(mat, bandGeo(n,full,i=>{
      const t=a+(b-a)*i/(full?n:n-1), u=U*Math.cos(t), v=V*Math.sin(t);
      return [u*k0,v*k0,u*k1,v*k1];
    },y0,y1));
  };
  // One unpainted asphalt circuit. Its inner lip tucks under the stadium
  // plinth and its shoulders cover the disused service road kerbs.
  band(asphalt,SP.plaza.plinthK-.001,FENCE,-.065,SUGBK_ASPHALT_Y);
  band(paver,FENCE-.001,SP.plaza.ringOutK,PLINTH_EMBED_Y,PAVING);
  const streets=[];
  for(const rd of ctx.ROADS||[]) {
    if (rd.r?.y || !rd.pl?.p?.some(([x,z])=> Math.abs(x-f.cx)<190 && Math.abs(z-f.cz)<215)) continue;
    streets.push({id:rd.r.id,p:rd.pl.p,w:rd.r.w || 3});
  }
  const plan=planSugbkPromenade(streets,f);
  for(const [a,b] of plan.runs) {
    const len=(b-a)*FENCE*tangent((a+b)*.5);
    band(pale,1.143,1.148,.161,.53,a,b);
    band(basalt,1.140,1.143,.323,.399,a,b);
    band(black,1.14425,1.14575,.49,.635,a,b);
    band(black,1.14425,1.14575,2.82,2.96,a,b);
    const panels=Math.max(1,Math.round(len/3.65));
    put(black,pickets(f,a,b,panels*(ctx.CFG?.mobileLite ? 5:9)));
    for(let i=0;i<=panels;i++) {
      const fr=at(FENCE,a+(b-a)*i/panels);
      rect(black,fr,0,0,.485,.16,2.54,.16);
    }
  }
  for(const {start,end,letter} of plan.gates) {
    // Paved arrival apron on either side of the mapped paths. No gantry,
    // kerb or rail across a walk. A–H share a red/ivory directory blade.
    if(!letter) continue;
    const t=start-1.45/(tangent(start)*FENCE);
    const fr=at(1.155,t);
    rect(basalt,fr,0,0,.15,.59,.3,2.28);
    rect(black,fr,0,0,.41,.34,3.28,2.06);
    rect(red,fr,.02,0,1.87,.39,1.78,1.96);
    rect(pale,fr,.17,0,.59,.095,1.25,1.78);
    const [x,z]=fr.P(.215,0);
    put3DText(LMK,white,'GATE',x,3.18,z,...fr.u,.29,.047,fid,.12,.035);
    put3DText(LMK,white,letter,x,2.07,z,...fr.u,.96,.055,fid,.12,.035);
    // Warm stone border and dark inlay outside the clear travel width.
    for(const s of [-1,1]) {
      const th=s<0?start:end;
      const wing=at(1.184,th);
      rect(pale,wing,0,0,.154,5.42,.092,.54);
      for(let j=-1;j<=1;j++) {
        const [ix,iz]=wing.P(j*1.45,1.08*s);
        rect(j===0?basalt:pale,frame(ix,iz,wing.a+Math.PI/4),0,0,.148,.82,.096,.82);
      }
    }
  }
  for(const t of plan.lamps) {
    const fr=at(1.155,t);
    put(steel,cyl(fr.cx,fr.cz,PLINTH_EMBED_Y,6.55,.115,.075,7));
    rect(black,fr,0,0,6.34,.32,.165,2.32);
    for(const d of [-.87,.87]) rect(lens,fr,0,d,6.26,.26,.088,.48);
  }
  const shrubs=[], trees=(ctx.state ||= {}).EXTRA_TREES ||= [];
  const species=[11,1,11,8,11,0,13,8];
  for (const [i,{t,half}] of plan.beds.entries()) {
    const a=t-half,b=t+half;
    // Outer seat-wall, interior soil, and a tree clear of the fence and
    // the running line. The inner 4+ metres stay clear as a walk.
    band(pale,1.184,1.202,.153,.551,a,b);
    band(soil,1.186,1.200,.512,.595,a+.0016,b-.0016);
    const [x,z]=xy(f,1.193,t);
    trees.push([x,z,species[i%species.length],.74+(i%4)*.063,1.2,2,.57]);
    for(const side of [-1,1]) {
      for(let j=0;j<4;j++) {
        const [sx,sz]=xy(f,1.193+((j%2)-.5)*.004,t+side*half*(.24+j*.207));
        const s=.76+.11*((i+j)%3);
        shrubs.push([sx,.57,sz,t+j,s,s*.81,s,.15,.37+.04*(j%2),.115,j%2?'shrubPucuk':'shrubGrass']);
      }
    }
    const seat=at(1.1826,t);
    for(const d of [-.14,0,.14]) rect(wood,seat,d,0,.576,.125,.099,3.36);
    for(const d of [-1.36,1.36]) rect(basalt,seat,0,d,.158,.41,.45,.24);
  }
  submitScbdPlanting(ctx,'sugbk_ring',shrubs);
  return plan;
}

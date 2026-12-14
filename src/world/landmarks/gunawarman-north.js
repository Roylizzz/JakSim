import { GUNAWARMAN_NORTH_CURATION as hosts } from './gunawarman-north-plan.js';
import { placeGunawarmanContext } from './gunawarman-context-detail.js';
import { PLINTH_EMBED_Y as base, strutBetween } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { put3DText, measure3DText } from './text-3d.js';

// These are driveway landings on the *back* of the 2.1 m walk, not footprint
// centres. Short returns keep the Daksa V splitter and Erlangga IV splay open.
// [host, family, back-of-walk x, crossing z, north/south limits on walk, wall, roof]
const lots = [
  ['w124080176','yuzu',-2202.5,5341,5333.5,5345.6,'wood','slate'],
  ['w124080273','flor',-2202.46,5353,5349.8,5359.65,'trim'],
  ['w124080261','gable',-2201.94,5382,5378.8,5386.85,'cream','tile'],
  ['w124080211','miseum',-2201.64,5396,5392.7,5398.15,'cream'],
  ['w124075529','toby',-2201.4,5436,5431.4,5447.4,'cream','slate'],
  ['w124075544','woodshop',-2201.3,5455,5451.8,5459.85,'trim'],
  ['w498495088','splay',-2212.59,5361,5358.25,5364.65,'trim','slate'],
  ['w498495087','porch',-2212.34,5374,5366.35,5380.15,'cream','tile'],
  ['w498495091','oblique',-2211.9,5395,5388.6,5404.8,'brick'],
  ['w123696201','wall',-2211.64,5456,5449.6,5463.25,'trim','tile'],
  ['w123696103','screen',-2211.1,5481,5475,5485.3,'concrete'],
  // West approach below the Kertanegara fork: keep its turning radius open.
  ['w528351519','maison',-2209.68,5769.5,5760.85,5777.41,'stone'],
  ['w528351538','publish',-2210.1,5682,5674.9,5692.3,'cream'],
];

export function buildGunawarmanNorth(ctx,m) {
  const { frame, box, ext, edges, cyl, safeInset, hollowParapet, polyLimasan, safeRoofBox }=ctx.LK;
  const flora=[];
  for(const [id,kind,xWalk,zDrive,north,south,wall,roof] of lots) ctx.addDet(id,({ring,fid})=>{
    const { h, st }=hosts[id];
    const east=xWalk>-2207;
    const walls=edges(ring,2.8);
    const face=walls.find(e=>e.n[0]*(east?-1:1)>.86);
    if(!face) throw new Error('No direct Gunawarman edge: '+id);
    const f=frame(...face.fr.P(face.l*.5,0),face.fr.a+Math.PI);
    const half=face.l*.5, end=half-.39;
    const material=m[wall], trim=kind==='yuzu'?m.teak:m.dark;
    const put=(mat,g)=>ctx.LMK.put(mat,g,fid);
    const part=(mat,...a)=>put(mat,box(f,...a));
    const join=(mat,a,b,w)=>put(mat,strutBetween(f.P3(...a),f.P3(...b),w,w));
    const slab=(mat,r,low,top)=>put(mat,ext([r],low,top));
    const each=(n,draw)=>{for(let i=0;i<n;i++)draw(i);};
    const sign=(word,u,v,y,charH,maxW,mat=m.cream)=>{
      const [x,z]=f.P(u,v);
      const height=Math.min(charH,maxW/measure3DText(word,1,.106));
      put3DText(ctx.LMK,mat,word,x,y,z,...f.v,height,.074,fid,.106,.029);
    };
    function planter(u,v,w,depth=.61) {
      part(m.stone,u,v,.55,w,.49,depth);
      part(m.soil,u,v,1.032,w-.11,.062,depth-.115);
      const n=Math.ceil(w/.65);
      each(n,i=>{
        const [x,z]=f.P(u+w*((i+.5)/n-.5),v);
        flora.push([x,1.09,z,f.a+i*.43,.52,.53+.10*(i%3),.52,.18,.37,.12,i%3===1?'shrubPucuk':'shrub']);
      });
    }
    function grate(u,v,y,width,height,n,mat) {
      each(n,i=>part(mat,u+width*((i+.5)/n-.5),v,y,.083,height,.105));
    }
    function window(u,v,y,w,rise,n,mat) {
      part(m.glass,u,v-.069,y,w,rise,.13);
      for(const dy of [0,rise]) part(mat,u,v,y+dy-.042,w+.075,.084,.14);
      grate(u,v+.01,y,w*(1+1/n),rise,n+1,mat);
    }
    function portal(u,y=.59,v=-.27) {
      part(m.stone,u,v/2,y-.075,2.22,.1,Math.abs(v)+.21);
      window(u,v,y,1.91,2.57,2,trim);
      for(const s of [-1,1]){
        part(trim,u+s*.997,v-.112,y,.14,2.65,.41);
        part(m.bronze,u+s*.137,v+.102,y+.77,.045,.74,.07);
      }
    }
    function canopy(u,y,w,d,mat) {
      part(mat,u,(d-.41)/2,y,w,.15,d+.41);
      part(m.dark,u,d-.07,y-.109,w,.13,.145);
      for(const s of [-1,1]){
        const t=u+s*(w/2-.19);
        join(m.dark,[t,-.18,y+.68],[t,d-.18,y+.02],.065);
        part(m.dark,t,(d-.37)/2,y-.09,.086,.115,d+.3);
      }
    }

    // Tapered concrete apron from the true edge to the sidewalk. Keep the
    // two small east annexes, not a full-width parking pad over their roofs.
    const ua=Math.max(-end,Math.min((north-f.cz)/f.u[1],(south-f.cz)/f.u[1]));
    const ub=Math.min(end,Math.max((north-f.cz)/f.u[1],(south-f.cz)/f.u[1]));
    const curb=z=>[xWalk+(z-zDrive)*(z<5342 ? .039:z<5411 ? .019:z<5439 ? .0:z<5489 ? .013:.03)
      +(east ? .04:-.04),z];
    const backA=curb(east?north:south),backB=curb(east?south:north);
    const court=[f.P(ua,0),f.P(ub,0),backB,backA];
    slab(m.concrete,court,base,.56);
    const mid=curb(zDrive);
    const along=(mid[0]-f.cx)*f.u[0]+(zDrive-f.cz)*f.u[1];
    const reach=(mid[0]-f.cx)*f.v[0]+(zDrive-f.cz)*f.v[1];
    const door=kind==='flor'?2.34:kind==='toby'||kind==='publish'?0:
      Math.max(ua+1.15,Math.min(ub-1.15,along));
    const flare=kind==='flor' ? .68:Math.min(.85,(ub-ua)*.15);
    const walkZ=kind==='flor'?5358.1:zDrive;
    // At Toby's, turn *after* the bottom riser and its landing. A straight
    // line from the doorway shaved the left planting bed and missed the mat.
    const landing=kind==='toby'?4.06:0;
    slab(kind==='publish'?m.teak:m.trim,[f.P(door-flare,0),f.P(door+flare,0),
      ...(landing?[f.P(door+flare,landing)]:[]),
      curb(walkZ+flare*f.u[1]),curb(walkZ-flare*f.u[1]),
      ...(landing?[f.P(door-flare,landing)]:[])],.555,.582);
    // Only the clear paved pockets below are eligible. Convert the *real*
    // back-of-walk landing to the facade frame: Toby's, in particular, is
    // approached diagonally; FLOR's pedestrian entry is not its drive centre.
    const furnish=(zones,blocked,entry=[door,0])=>{
      const [x,z]=curb(walkZ);
      const local=axis=>(x-f.cx)*axis[0]+(z-f.cz)*axis[1];
      placeGunawarmanContext(ctx,m,{id,fid,frame:f,door:entry,walk:[local(f.u),local(f.v)],
        zones,blocked,plants:flora});
    };
    const [ax,az]=f.P((ua+ub)*.5,reach*.45);
    registerParcelExclusion(ctx,ax,az,(ub-ua)*.49,reach*.448,f.a,'gunawarman-'+id);
    // A parked vehicle is a native anchor; keep it clear of the pedestrian
    // strip, fixed stop, glazing and canopies. These are not surveyed counts.
    function bay(u,v,kind='car',occupied=false) {
      const moto=kind==='moto', w=moto?1.04:2.55,d=moto?2.2:4.85;
      for(const side of [-1,1]) part(m.cream,u+side*w*.5,v,.557,.053,.024,d);
      part(m.stone,u,v-d*.5,.56,w*.58,.119,.144);
      if(occupied&&ctx.WORLD_ANCHORS) {
        const [x,z]=f.P(u,v);
        (ctx.WORLD_ANCHORS.parkedVehicles ||= []).push({x,z,y:.56,yaw:f.ry+Math.PI/2,
          kind,r:moto ? .086:.16,g:moto ? .095:.17,b:moto ? .112:.19});
      }
    }

    // Deep reveal to all four elevations. Vary solids, pitch, bays and upper
    // setbacks by host. Keep floor plates entirely inside the source outline.
    const high=h-(roof?(st===1?1.74:1.88):.94);
    const floor=st===1?high:kind==='toby'?4.72:4.04;
    const inner=safeInset(ring,.66);
    slab(m.stone,ring,base,.592);
    slab(m.glass,inner,.592,floor-.16);
    if(st===2) {
      slab(material,ring,floor-.16,floor+.26);
      slab(m.glass,safeInset(ring,kind==='publish' ? .99:.7),floor+.26,high-.23);
    }
    for(const edge of walls) if(edge!==face){
      const side=frame(...edge.fr.P(edge.l*.5,0),edge.fr.a+Math.PI);
      const strip=(mat,u,...a)=>put(mat,box(side,u,...a));
      const n=Math.ceil(edge.l/(kind==='publish'?3.04:4.1));
      // The opaque back of each service bay is wider than the open side lights.
      const rear=Math.abs(edge.n[0])>.79;
      const width=(edge.l-.61)/n;
      each(n+1,i=>strip(material,(i-n*.5)*width,-.435,.59,i>0&&i<n?width*(rear ? .59:.29):.435,
        high-.7,.85));
      for(const y of st===1?[.59]:[.59,floor+.26]) {
        strip(material,0,-.41,y,edge.l-.28,rear?1.29:.75,.835);
        strip(trim,0,-.155,y+(rear?1.25:.71),edge.l-.32,.085,.415);
      }
    }
    for(const s of [-1,1]) part(material,s*(half-.24),-.41,.58,.43,high-.61,.91);
    slab(m.slate,ring,high-.23,high);
    if(roof) {
      put(m[roof],polyLimasan(ring,high-.01,h-high-.03,.12,Math.min(3.45,half*.66),3));
      part(m.dark,0,.13,high-.22,face.l+.15,.206,.11);
    } else {
      put(material,hollowParapet(ring,high,h-.13,0,.282));
      put(m.silver,hollowParapet(ring,h-.13,h,.041,.36));
      const r=safeRoofBox(ring,{margin:1.85,maxW:4.49,maxD:3.04});
      if(r&&r.pw>2&&r.pd>1.67) {
        const q=frame(r.cx,r.cz,r.ang);
        if(kind==='flor'||kind==='woodshop'||kind==='oblique'){
          // Group the service trap and exhaust behind a slotted screen.
          put(m.dark,box(q,0,0,high,r.pw,.16,r.pd));
          put(m.silver,box(q,-r.pw*.13,0,high+.16,r.pw*.5,.48,r.pd*.87));
          put(m.stone,box(q,r.pw*.3,0,high+.16,r.pw*.24,.37,r.pd*.55));
          each(5,i=>put(m.silver,box(q,r.pw*.3,(i-2)*r.pd*.105,high+.53,r.pw*.22,.1,.075)));
        } else {
          put(m.stone,box(q,0,0,high,r.pw,.14,r.pd));
          put(m.silver,box(q,0,0,high+.14,r.pw-.21,.61,r.pd-.21));
          for(const s of [-1,1]){
            const [x,z]=q.P(s*r.pw*.206,0);
            put(m.dark,cyl(x,z,high+.75,.09,Math.min(r.pw*.162,.56),Math.min(r.pw*.162,.56),10));
            put(m.slate,cyl(x,z,high+.84,.04,.115,.115,8));
          }
        }
      }
    }

    if(kind==='flor'){
      // High Street's photo: a deep open-to-sky court, not a full-width
      // solid canopy. Ribbed header bridges the two boundary returns.
      const left=-4.66,right=3.62,v=9.14;
      part(m.trim,0,-.36,3.45,face.l-.56,high-3.58,.82);
      window(-1.62,-.29,.62,5.65,2.76,5,m.silver);
      portal(door);
      for(const u of [left,right]){
        part(m.trim,u,v/2,.554,.29,4.32,v+.08);
        part(m.dark,u,v-.29,.55,.17,4.32,.19);
      }
      part(m.stone,(left+right)/2,v-.19,3.91,right-left+.26,1.23,.32);
      each(43,i=>part(m.silver,left+(right-left)*i/42,v,3.9,.103,1.26,.198));
      sign('FLOR',-2.73,v+.101,4.094,.778,3.22,m.glow);
      sign('VIENNOISERIE',.984,v+.101,4.26,.224,3.72,m.glow);
      bay(-2.764,4.59,'car',true);
      // The second bay is a capacity mark, not an always-occupied clone.
      // Four slim brass-toned lights are recessed into the front uprights.
      for (const u of [-4.41,-2.19,.08,1.125]) {
        part(m.bronze,u,-.08,.65,.075,2.76,.21);
        part(m.glow,u,.031,.78,.035,2.45,.035);
      }
      planter(4.1,1.29,.62,1.95);
      furnish([
        {bounds:[-1.275,1.29,2.11,7.05],y:.56,kinds:['parking'],driveway:true},
        {bounds:[.28,1.34,.44,1.72],y:.56,kinds:['menu']},
      ],[[-4.08,-1.46,2.07,7.05],[-4.82,-4.49,0,9.21],[3.46,3.8,0,9.21],[3.78,4.42,.3,2.27]]);
    } else if(kind==='toby'){
      // Outboard radius on the paired black steel shop bays. Roof glass
      // meets the two end mullions. Channel letters sit on two cross rails.
      const z=2.24;
      for(const s of [-1,1]){
        const points=[[2.32,-.24],[2.32,z-.78]];
        for(let i=1;i<=4;i++){
          const a=Math.PI*.5*i/4;
          points.push([3.10-.78*Math.cos(a),z-.78+.78*Math.sin(a)]);
        }
        points.push([5.2,z],[7.19,z],[7.19,-.24]);
        const ring=points.map(([u,v])=>f.P(s*u,v));
        slab(m.stone,ring,base,1.28);
        slab(m.glass,ring,1.28,4.18);
        slab(m.dark,ring,4.18,4.32);
        for(const [u,v] of points) part(m.dark,u*s,v,1.26,.095,2.96,.11);
        planter(s*4.83,2.81,4.54,.71);
      }
      each(5,i=>part(m.trim,0,2.67-i*.42,.56,4.47,.145*(i+1),.43));
      part(m.stone,0,.104,.58,4.46,.705,1.348);
      portal(0,1.285);
      part(m.glass,0,1.205,4.15,4.71,.15,3.5);
      each(5,i=>part(m.dark,0,i*.72,4.06,4.79,.112,.106));
      for(const u of [-2.31,0,2.31]) part(m.dark,u,1.21,4.065,.09,.146,3.45);
      for(const y of [4.45,4.818]) part(m.dark,0,2.878,y,5.26,.05,.078);
      for(const u of [-2.33,2.33]) part(m.dark,u,2.878,4.158,.066,.84,.07);
      sign("TOBY'S ESTATE",0,2.93,4.65,.437,5.26);
      sign('COFFEE ROASTERS',0,2.93,4.333,.217,3.61);
      part(m.cream,0,-.368,floor+.25,face.l-.73,high-floor-.4,.77);
      for(const u of [-5.44,0,5.44]) window(u,.109,5.28,3.44,1.45,5,m.dark);
      bay(5.614,6.86,'car',true);
      bay(-6.456,6.18,'moto',true);
      // Recessed transom grid and tall paired pulls behind the curved bays.
      for(const s of [-1,1]){
        part(m.bronze,s*.253,-.095,1.815,.059,1.46,.114);
        for(const y of [1.92,3.191]) part(m.bronze,s*.253,-.182,y,.058,.052,.156);
      }
      window(0,-.243,3.873,4.51,.256,7,m.dark);
      for(const u of [-1.589,1.589]) window(u,-.221,1.29,.943,2.581,2,m.dark);
      // Mat at the foot of the five steps, not embedded in the risers.
      furnish([
        {bounds:[-.75,.75,3.12,3.95],y:.582,kinds:['threshold']},
        {bounds:[1.84,3.16,3.55,4.71],y:.56,kinds:['menu']},
      ],[[-7.24,-2.27,0,3.18],[2.27,7.24,0,3.18],[-2.24,2.24,0,2.89],
        [-7,-5.9,5,7.35],[4.29,6.94,4.33,9.32]],[0,2.88]);
    } else if(kind==='woodshop'){
      // No.21: the two named tenants are on different levels of ONE
      // parcel. The former ground-floor tenant is not asserted as current.
      part(m.teak,0,-.35,.58,face.l-.72,3.33,.55);
      window(-1.331,.016,1.44,2.68,1.68,5,m.wood);
      for(const y of [1.89,2.29,2.69]) part(m.wood,-1.331,.072,y,2.73,.046,.074);
      portal(door,.59,.068);
      for(const s of [-1,1]) {
        part(m.trim,door+s*.482,.079,2.449,.87,.598,.047);
        for(const i of [-1,0,1]) part(m.wood,door+s*.482+i*.275,.116,2.44,.036,.61,.032);
        part(m.wood,door+s*.482,.12,2.762,.889,.035,.04);
      }
      // The glass awning stops before the flight (the old one cut across
      // it at head height). Continuous tread-level access from the apron.
      canopy(-3.459,3.625,7.28,1.64,m.glass);
      for(let i=0;i<7;i++) part(m.dark,-6.81+i*1.085,.67,3.55,.074,.091,1.855);
      part(m.stone,3.58,.964,base,7.61,.737,1.995);
      const rise=.18,run=.283,start=.198,top=start+20*run;
      each(20,i=>{
        const u=start+(i+.5)*run, y=.587+(i+1)*rise;
        part(m.wood,u,1.01,y-.062,run-.006,.062,1.598);
        part(m.silver,u-run/2+.014,1.01,y-.052,.028,.051,1.617);
      });
      part(m.stone,(top+7.385)/2,1.01,4.017,7.385-top,.17,1.61);
      for(const v of [.246,1.779]){
        join(m.dark,[start,v,.626],[top,v,4.158],.105);
        join(m.dark,[start,v,1.698],[top,v,5.234],.074);
        for(let i=0;i<=20;i+=4) part(m.dark,start+i*run,v,.591+i*rise,.061,1.082,.061);
        part(m.dark,7.305,v,.583,.104,3.553,.104);
      }
      part(m.dark,6.604,1.779,5.201,1.558,.069,.073);
      part(m.dark,7.305,1.01,5.201,.074,.068,1.58);
      for(const v of [.247,1.007,1.779]) part(m.dark,7.305,v,4.167,.069,1.074,.071);
      part(m.trim,0,-.31,4.28,face.l-.65,high-4.47,.66);
      window(-.77,.101,4.66,9.14,2.25,6,m.dark);
      doorLeaf(6.45,.126,4.191);
      // Interpret the backlit lobby sign as a shared wayfinder, not a
      // false shopfront for either tenant. The lower stair is interior.
      part(m.wood,-5.961,.012,1.75,1.712,1.088,.233);
      part(m.bronze,-5.961,.146,1.814,1.579,.95,.054);
      sign('HOUMA',-5.96,.177,2.369,.231,1.309,m.glow);
      sign('CANTINERO',-5.96,.177,1.989,.183,1.401,m.cream);
      part(m.teak,-5.961,.181,2.273,1.327,.031,.045);
      planter(-6.54,1.05,1.16);
      bay(-1.366,5.473,'moto',true);
      furnish([
        {bounds:[-6.85,-5.21,2.19,3.126],y:.56,kinds:['garden']},
        {bounds:[-2.61,-.16,2.36,3.63],y:.56,kinds:['menu']},
      ],[[-7.12,-5.96,.73,1.37],[-1.92,-.81,4.28,6.62],[-4.92,.18,.17,1.915],[.18,7.41,.14,1.93]]);
    } else if(kind==='maison'){
      // Only the operator at No.16 is identified on the shared entry.
      // An interpreted shaded arch screen, not a reconstruction of the
      // old restaurant or an assertion of upstairs tenancy.
      const centre=door-.08;
      part(m.stone,0,-.38,.59,face.l-.69,.54,.762);
      for(const [u,w] of [[-7.64,5.35],[4.694,11.79]]) {
        window(u,-.365,1.12,w,2.414,Math.ceil(w/1.31),m.bronze);
        for(const y of [1.013,3.481])part(m.cream,u,-.18,y,w+.24,.134,.616);
      }
      // Door and timber sidelights project ahead of the recessed glazing.
      portal(door,.59,.112);
      for(const s of [-1,1]){
        part(m.wood,centre+s*1.438,-.243,.58,.589,3.173,1.015);
        for(const d of [-.14,0,.14])part(m.teak,centre+s*1.438+d,.295,.64,.046,3.018,.091);
      }
      canopy(centre,3.642,5.75,2.213,m.dark);
      part(m.bronze,centre,2.121,3.563,5.749,.732,.21);
      sign('KALYAN MAISON',centre,2.227,3.704,.435,5.279,m.cream);
      part(m.stone,0,-.39,4.238,face.l-.61,.576,.886);
      part(m.stone,0,-.39,7.063,face.l-.61,.497,.886);
      for(let i=0;i<7;i++){
        const u=(i-3)*3.071;
        const ribs=[];
        for(const s of [-1,1])part(m.bronze,u+s*1.399,-.097,4.739,.119,.999,.42);
        each(10,j=>{
          const a=j*Math.PI/10,b=(j+1)*Math.PI/10;
          const arc=(t,r)=>f.P3(u+r*Math.cos(t),.111,5.725+r*Math.sin(t));
          ribs.push(...ctx.LK.quad(arc(a,1.46),arc(b,1.46),arc(b,1.34),arc(a,1.34)));
        });
        put(m.bronze,ctx.LK.tris(ribs,true));
        part(m.dark,u,-.415,4.775,.06,2.339,.5);
      }
      // Public kerb cuts: pedestrian at z5769.5, vehicle at z5764.6.
      // Keep the screened edges private; no parking on the splayed corner.
      planter(-7.394,1.528,4.074,.896);
      planter(4.143,1.33,5.174,.821);
      bay(2.14,6.499,'car',true);
      furnish([
        {bounds:[-5.038,-3.878,2.417,3.53],y:.56,kinds:['host']},
        {bounds:[-1.238,-.045,1.069,2.068],y:.56,kinds:['menu']},
      ],[[-9.44,-5.32,1.06,2.01],[1.531,6.756,.896,1.798],[.78,3.5,3.923,12.19]]);
    } else if(kind==='publish'){
      // DND is an upstairs tenant of the same Daksa corner. Keep its
      // access independent but do not turn the hidden bar into a billboard.
      part(m.teak,0,.779,.58,4.58,.08,1.575);
      for(const s of [-1,1]){
        const curve=Array.from({length:6},(_,i)=>f.P(s*(1.31+.76*(1-Math.cos(i*Math.PI*.1))),1.1-.76*Math.sin(i*Math.PI*.1)));
        const returnRing=Array.from({length:6},(_,i)=>f.P(s*(1.3+.78*(1-Math.cos(i*Math.PI*.1))),.68-.78*Math.sin(i*Math.PI*.1)));
        slab(m.cream,[...curve,...returnRing.reverse()],.63,3.41);
      }
      portal(0,.66);
      doorLeaf(6.61,-.224,.59);
      for(const s of [-1,1]){
        window(s*3.54,-.33,.839,4.36,2.41,4,m.dark);
        part(m.cream,s*1.226,-.23,.59,.31,3.32,.485);
        planter(s*4.174,2.577,4.91);
        bay(s*5.87,6.914,'car',s===-1);
      }
      canopy(0,3.46,12.17,2.16,m.dark);
      part(m.dark,0,2.109,3.455,7.22,.863,.195);
      sign('PUBLISH',0,2.211,3.594,.561,4.71);
      part(m.trim,0,.185,4.18,13.85,.15,2.204);
      window(0,-.691,4.368,12.24,3.59,8,m.dark);
      for(const s of [-1,1]) part(m.cream,s*6.71,.28,4.26,.39,3.86,1.98);
      for(const y of [4.6,5.45]) part(m.dark,0,1.23,y,13.49,.084,.081);
      grate(0,1.225,4.31,13.07,1.115,27,m.dark);
      // Timber deck, curved returns and a separate route to the upper door.
      // Leave the outer south edge clear rather than parking across it.
      for(const s of [-1,1]) for(let i=0;i<4;i++)
        part(m.wood,s*(.865+.421*i),.844,.656,.021,.01,1.409);
      furnish([
        {bounds:[-.81,1.01,.337,1.374],y:.66,kinds:['threshold']},
        {bounds:[-3.781,-2.361,.666,1.946],y:.56,kinds:['host']},
      ],[[-6.68,-1.695,2.24,2.91],[1.695,6.68,2.24,2.91],[-7.18,-4.56,4.41,9.39],
        [4.56,7.18,4.41,9.39],[7.231,8.52,.14,10.96]]);
    } else if(kind==='yuzu'||kind==='miseum'){
      const clinic=kind==='miseum', side=clinic?1:-1;
      part(material,0,-.302,3.397,face.l-.6,high-3.56,.74);
      portal(door);
      window(side*1.91,-.175,.956,5.72,2.44,5,trim);
      if(clinic) {
        window(1.28,.174,4.97,6.87,1.72,3,m.silver);
        grate(-3.62,.105,4.25,2.38,3.118,10,m.silver);
        canopy(door,3.341,4.88,1.81,m.trim);
        sign('MISEUM',1.358,.072,3.713,.563,4.91,m.dark);
        planter(-4.71,.845,1.12);
        bay(-4.227,5.613,'moto',true);
      } else {
        // The curved timber portals are visible just behind the glazing.
        for(const u of [-3.68,-1.849,-.016]){
          const ribs=[];
          const point=(x,y)=>f.P3(x,.018,y);
          each(10,i=>{
            const a=i*Math.PI/10,b=(i+1)*Math.PI/10;
            const arc=(t,r)=>point(u+r*Math.cos(t),2.48+r*Math.sin(t));
            ribs.push(...ctx.LK.quad(arc(a,.87),arc(b,.87),arc(b,.775),arc(a,.775)));
          });
          put(m.teak,ctx.LK.tris(ribs,true));
          for(const s of [-1,1]) part(m.teak,u+s*.818,.017,.891,.091,1.61,.12);
        }
        grate(-2.081,.122,4.219,6.101,high-4.43,24,m.teak);
        canopy(1.624,3.469,6.59,1.612,m.wood);
        sign('YUZUYA',2.47,.078,4.347,.557,4.6,m.cream);
        planter(-4.631,1.65,2.03);
        bay(-2.85,5.92,'car',true);
        furnish([
          {bounds:[-.075,1.074,.643,1.793],y:.56,kinds:['host']},
          {bounds:[3.639,5.603,.788,1.689],y:.56,kinds:['garden']},
        ],[[-5.67,-3.589,1.33,1.96],[-4.19,-1.51,3.41,8.41]]);
      }
    } else {
      // Small west plots belong to the older, low-rise corner fabric.
      // Differentiate gated lodges, screens, rain porches and the one
      // oblique upper gallery, without manufacturing identities or ads.
      portal(door);
      const side=door<0?1:-1;
      const length=Math.min(half-1.31,4.35);
      window(side*(half-.7-length/2),-.21,1.147,length,1.891,3,trim);
      const gate=kind==='screen'||kind==='splay';
      if(st===2) {
        window(0,-.338,floor+.64,face.l-1.71,1.786,Math.ceil(face.l/2.023),trim);
        part(material,0,-.285,floor+.23,face.l-.71,.496,.681);
        if(kind==='oblique'){
          part(m.brick,-1.93,.45,4.19,7.26,.15,1.984);
          for(const y of [4.578,5.422]) part(m.dark,-1.93,1.396,y,7.26,.08,.08);
          grate(-1.93,1.397,4.317,7.289,1.105,18,m.dark);
          for(const s of [-1,1]) part(m.brick,-1.93+s*3.421,1.16,.55,.326,3.77,.326);
        }
      }
      if(gate) grate(side*(half-.7-length/2),.149,.782,length+.2,2.49,13,m.teak);
      const parking=kind==='wall'||kind==='porch';
      if(kind==='porch'){
        grate(-4.91,.068,1.058,2.76,2.348,11,m.teak);
        part(m.wood,-4.91,.32,.597,2.862,.442,.788);
      }
      canopy(door,3.22,3.509,parking?4.832:1.15,parking?m.slate:m.wood);
      if(parking){
        for(const s of [-1,1]) part(m.dark,door+s*1.59,4.682,.55,.133,2.687,.133);
        bay(door+3.785,4.217,'moto',kind==='porch');
      }
      const a=ua+.17,b=ub-.17;
      for(const [u0,u1] of [[a,door-1.989],[door+1.989,b]]){
        const span=u1-u0;
        if(span<.818) continue;
        const u=(u0+u1)*.5;
        const v=Math.min(reach-1.52,5.62);
        part(material,u,v,.55,span,.582,.218);
        for(const du of [-.5,.5]) part(m.stone,u+du*(span-.165),v,.55,.174,1.594,.225);
        for(const y of [1.352,1.695,1.981]) part(trim,u,v,y,span-.15,.106,.132);
        if(span>1.75) planter(u,v-.66,span-.28);
      }
    }
    function doorLeaf(u,v,y){
      window(u,v,y,1.371,2.421,2,m.dark);
      part(m.bronze,u+.11,v+.105,y+.926,.081,.714,.085);
    }
  });
  if(flora.length) ctx.streetStreamer?.enqueueShrubs?.('gunawarman-north',flora);
}

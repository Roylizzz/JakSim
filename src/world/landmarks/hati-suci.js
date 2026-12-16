import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { parkVehicle } from '../../sim/parked-cars.js';

// Survey notes, imagery dates and limits of the reconstruction: docs/research/hati-suci.md.
function kit(ctx, fid) {
  const put = (m,g)=>ctx.LMK.put(m,g,fid);
  const slab = (m,fr,...args)=>put(m,ctx.LK.box(fr,...args));
  const tree = (fr,u,v,kind='ketapang_tier',scale=.8,y=.1,mode=3)=>{
    (ctx.state.EXTRA_TREES ||= []).push([...fr.P(u,v),kind,scale,1,mode,y]);
  };
  return {...ctx.LK, put, slab, tree};
}

// Recess the entire glazing course, preserving the negative space of the court.
function gallery(ctx, fid, walls, floors, eave, plaster, trim, bay=3.55) {
  const { put, slab, ext, edges, safeInset, offR } = kit(ctx,fid);
  const glass = walls.map((r,i)=>i ? offR([...r].reverse(),.52).reverse() : safeInset(r,.52));
  const step = (eave-.35)/floors;
  put(ctx.stoneLM,ext(walls,-.15,.35));
  for (let i=0; i<floors; i++) {
    const y = .35+step*i;
    put(plaster,ext(walls,y,y+.93));
    put(ctx.w1SkyGlass,ext(glass,y+.93,y+step-.46));
    put(plaster,ext(walls,y+step-.46,y+step));
  }
  for (const ring of walls) for (const {fr,l} of edges(ring)) {
    const count = Math.max(1,Math.round(l/bay));
    for (let j=0;j<count;j++) {
      // Side piers and narrower mullions, leaving the gallery deep in shadow.
      slab(plaster,fr,.17+j*l/count,.29,.34,.39,eave-.35,.72);
      slab(trim,fr,(j+.51)*l/count,.435,.35,.115,eave-.37,.26);
    }
    for (let i=1;i<=floors;i++) slab(trim,fr,l/2,-.1,.35+i*step-.23,l,.21,.32);
  }
}

// A ridge following the footprint rather than a generic OBB over neighbouring lots.
function pitched(ctx,b,wall,trim,tile,floors,eave,peak) {
  const { put, ext, edges, tris, quad, offR } = kit(ctx,b.fid);
  const ring = ctx.orient([b.ring])[0];
  gallery(ctx,b.fid,[ring],floors,eave,wall,trim);
  const lip = offR(ring,.32);
  put(wall,ext([lip],eave,eave+.14));
  const long = edges(lip).sort((a,b)=>b.l-a.l)[0];
  const i = lip.indexOf(long.a);
  const [a,b1,c,d] = [0,1,2,3].map(j=>lip[(i+j)%4]);
  const up = ([x,z])=>[x,eave+.14,z];
  const ridge = (p,q,s)=>[(p[0]+q[0])*.5 + long.t[0]*s, peak,
    (p[1]+q[1])*.5 + long.t[1]*s];
  const inset = Math.min(long.l*.37,Math.hypot(a[0]-d[0],a[1]-d[1])*.48);
  const r = ridge(a,d,inset), t = ridge(b1,c,-inset);
  put(tile,tris([...quad(up(a),up(b1),t,r), ...quad(up(c),up(d),r,t), up(d),up(a),r, up(b1),up(c),t]));
}

function rail(m,f,length,height,base,metal) {
  const {slab}=m;
  const n=Math.ceil(length/2.6);
  slab(base,f,0,0,-.15,length,.59,.23);
  for(let j=0;j<=n;j++) slab(metal,f,length*(j/n-.5),0,.4,.095,height-.4,.095);
  for(let y=.51;y<height;y+=.4) slab(metal,f,0,0,y,length,.043,.046);
  slab(metal,f,0,0,height-.05,length,.075,.075);
}

function pitch(ctx,m,f,w,d,paint,rptra=false) {
  const {slab,frame}=m;
  const white=ctx.matWhiteClean;
  slab(ctx.stoneLM,f,0,0,-.15,w+.35,.37,d+.35);
  slab(paint,f,0,0,.215,w,.055,d);
  if(rptra) {
    slab(ctx.matTerra,f,0,0,.258,w-2,.031,d-1.4);
    for(const u of [-1,1]) for(const v of [-1,1])
      slab(ctx.spbuYel,f,u*(w/2-.47),v*(d/2-1.6),.263,.8,.028,2.9);
  }
  for(const s of [-1,1]){
    slab(white,f,s*(w/2-1),0,.265,.085,.047,d-1.4);
    slab(white,f,0,s*(d/2-.7),.264,w-2,.046,.09);
  }
  slab(white,f,0,0,.262,w-2,.049,.088);
  for(let i=0;i<20;i++) {
    const a=i*Math.PI/10;
    slab(white,frame(...f.P(Math.sin(a)*1.57,Math.cos(a)*1.57),f.a-a),0,0,.264,.5,.046,.086);
  }
}

export function hatiSuciSchool(ctx,shared,b,green) {
  const { put, slab, ext, frame, tree, tris, quad } = kit(ctx,b.fid);
  // Follow all six outer and eight inner corners, including the eastern stair bite.
  const outer=[[-1115,-18.5],[-1058.5,-5],[-1073,59.5],[-1122,57],[-1119.5,-9.5],[-1116,-9.5]];
  const hole=[[-1110.5,0],[-1076,8.5],[-1078.5,18.5],[-1083.5,17.5],[-1088.5,37],[-1083,38.5],[-1085.5,47.5],[-1112.5,46.5]];
  const walls=ctx.orient([outer,hole]);
  gallery(ctx,b.fid,walls,2,7.25,ctx.matWhiteClean,green);
  put(green,ext(walls,7.25,7.45));
  const ridge=[[-1113,-9],[-1067,2],[-1079,53.5],[-1117.3,51.5]];
  // Each slope is a fan onto its own eave, never a hull across the pitch.
  const high=([x,z])=>[x,10.15,z], low=([x,z])=>[x,7.45,z];
  for(let i=0;i<4;i++){
    const a=high(ridge[i]), b1=high(ridge[(i+1)%4]);
    const slope=points=>{
      const face=[];
      const lengths=points.slice(1).map(([x,z],j)=>Math.hypot(x-points[j][0],z-points[j][1]));
      const total=lengths.reduce((sum,n)=>sum+n,0);
      let t=0, start=a;
      for(let j=0;j<lengths.length;j++){
        t+=lengths[j]/total;
        const end=a.map((n,k)=>n+(b1[k]-n)*t);
        face.push(...quad(low(points[j]),low(points[j+1]),end,start));
        start=end;
      }
      return face;
    };
    const out=i===3 ? [...outer.slice(3),outer[0]] : outer.slice(i,i+2);
    const inner=i===3 ? [hole[7],hole[0]] : hole.slice([0,1,6][i],[2,7,8][i]);
    const face=[...slope(out),...slope(inner)];
    put(i===1?ctx.roofLM:ctx.tileM,tris(face));
  }
  const yard=kit(ctx,-1);
  yard.put(shared.matCemLawn,ext([hole],-.15,.14));
  pitch(ctx,yard,frame(-1096.2,29.25,.085),11.15,26.2,shared.matCourtGreen);
  const west=frame(-1120.64,20.8,.038);
  yard.slab(ctx.stoneLM,west,-4.3,0,-.15,8.6,.33,5.4);
  yard.slab(ctx.matCoolGrey,west,-2.3,0,-.15,4.4,.32,56);
  slab(green,west,-1.95,0,3.44,4.3,.18,5.9);
  slab(ctx.w1SkyGlass,west,-.06,0,.17,.25,3.22,4.65);
  for(const s of [-1,1]) slab(ctx.matWhiteClean,west,-3.67,s*2.58,-.15,.28,3.61,.28);
  for(const z of [-20,-11,9,18,27]) tree(west,-5.3,z,'ketapang_tier',.72,.1,4);
  const north=frame(-1085.6,-11.48,.234);
  yard.slab(ctx.stoneLM,north,0,0,-.15,56,.31,2.97);
  for(const x of [-23,-13,-3,7,17,25]) tree(north,x,-.18,'glodokan',.63,.16,4);
  const world=frame(0,0,0);
  for(const [x,z] of [[-1106,9],[-1107.7,23],[-1108.2,34],[-1083,12],[-1095.6,9.6]]) tree(world,x,z,'ketapang_tier',.71,.14);
}

export function kampungBaliSchool(ctx,shared,b,green) {
  const { put, slab, ext, polyLimasan, frame }=kit(ctx,b.fid);
  const ring=ctx.orient([b.ring])[0];
  gallery(ctx,b.fid,[ring],2,7.08,ctx.matTerra,green,3.08);
  put(shared.matTaCream,ext([ring],7.08,7.24));
  // U-shaped school: street bar and two returns. Keep the open yard to the west.
  const f=frame(-1140.96,-12.5,.155);
  put(ctx.tileM,polyLimasan(ring,7.24,2.34,.31,5.53,3));
  for(const z of [-5.6,4.9]){
    slab(ctx.spbuYel,f,.08,z,.24,.42,2.95,2.32);
    slab(green,f,.34,z,.23,.19,2.68,1.86);
  }
  const yard=kit(ctx,-1);
  yard.slab(ctx.stoneLM,f,3.28,0,-.15,6.57,.344,43.4);
  yard.slab(shared.matCemLawn,f,6,0,-.15,1.7,.362,42);
  // Drain and boundary on the school side; no walk-through across the ditch.
  for(const [z,len] of [[-10.8,20],[12.4,16]]){
    rail(yard,frame(...f.P(6.15,z),f.a+Math.PI/2),len,1.96,ctx.matTerra,ctx.matDarkCharc);
    yard.slab(ctx.matAndesite,f,7.69,z,-.15,1.03,.276,len);
    for(const x of [7.18,8.2]) yard.slab(ctx.stoneLM,f,x,z,-.15,.145,.416,len);
  }
  yard.slab(ctx.matCoolGrey,f,5.17,1.8,-.15,10.34,.396,4.98);
  for(const z of [-18,-10,-3,7,15]) yard.tree(f,5.24,z,z===-3?'palem':'ketapang_tier',.82,.21);
  // North of the small mapped annex; the red/blue tennis court farther west
  // is a different parcel, not a second surface for this school.
  const schoolCourt=frame(...f.P(-18,-4.06),f.a);
  yard.slab(shared.matCourtGreen,schoolCourt,0,0,-.15,11.23,.378,11.08);
  for(const s of [-1,1]) {
    yard.slab(ctx.matWhiteClean,schoolCourt,s*5.01,0,.218,.08,.041,9.93);
    yard.slab(ctx.matWhiteClean,schoolCourt,0,s*4.94,.218,10,.04,.08);
  }
  registerParcelExclusion(ctx,schoolCourt.cx,schoolCourt.cz,5.62,5.55,f.a,'kampung-bali-yard');
}

export function hatiSuciPark(ctx,shared,green) {
  const yard=kit(ctx,-1);
  const {put,slab,frame,gable,tree}=yard;
  // Only the southern part is clear. Neither sports enclosure nor trees may
  // block the two mapped service lanes that cross the north end of the park.
  const f=frame(-1133.46,-49.96,.17);
  registerParcelExclusion(ctx,...f.P(-1,0),9.4,10.9,f.a,'rptra-hati-suci');
  slab(ctx.stoneLM,f,-1.19,0,-.15,18,.33,21.8);
  pitch(ctx,yard,f,10.25,19.6,shared.matCourtGreen,true);
  for(const s of [-1,1])rail(yard,frame(...f.P(0,10.12*s),f.a),10.95,3.75,green,green);
  rail(yard,frame(...f.P(5.43,0),f.a+Math.PI/2),20.3,3.75,green,green);
  for(const s of [-1,1])rail(yard,frame(...f.P(-5.43,s*5.66),f.a+Math.PI/2),8.96,3.75,green,green);
  const p=frame(-1143.72,-44.45,1.755);
  // Open-sided roof on posts along the existing Overture pavilion outline.
  const roof=gable(p,-6.28,6.28,2.62,3.46,4.79,.36);
  put(ctx.roofLM,roof.roof);
  put(ctx.spbuYel,roof.ends);
  slab(shared.matTaCream,p,0,0,-.15,13.25,.42,5.9);
  slab(ctx.spbuYel,p,-4.65,0,.266,3.23,3.2,5.18);
  for(const v of [-2.58,2.58]){
    slab(green,p,0,v,3.14,12.8,.26,.24);
    for(const u of [-3,0,3,6.15]) slab(green,p,u,v,.26,.21,3.05,.21);
  }
  for(let j=0;j<7;j++) slab(ctx.matAndesite,p,6.33,(j-3)*.49,3.48,.095,.38,.25);
  for(const z of [-6.8,-1.9,6.3]) {
    slab(ctx.woodLM,f,6.32,z,.51,.47,.11,2.08);
    for(const t of [-.75,.75]) slab(ctx.matAndesite,f,6.32,z+t,.17,.29,.35,.15);
  }
  tree(f,-7.72,-7.06,'ketapang_tier',.69,.18);
  // Shade rows flank (never span) the two approach lanes north of the court.
  const north=frame(-1130.3,-71.44,.10);
  slab(ctx.stoneLM,north,.47,-.52,-.15,14.8,.319,1.26);
  slab(shared.matCemLawn,north,.47,-2.22,-.15,14.78,.321,1.86);
  for (const u of [-6.1,-.61,5.58])tree(north,u,-2.27,'ketapang_tier',.8,.17,4);
  for(const [u,v,kind,s] of [[-7.5,-8.45,'ketapang_tier',.81],[-2.07,-6.63,'palem',.95],[5.8,-8.72,'ketapang_tier',.86],
    [6,-17.43,'ketapang_tier',.78],[.09,-12.81,'ketapang_tier',.76],[6.6,-25.36,'ketapang_tier',.87]])
    tree(north,u,v,kind,s,.1,4);
  const approach=frame(...f.P(8.34,3.3),f.a);
  slab(ctx.matCoolGrey,approach,0,0,-.15,1.32,.343,2.21);
  for(const z of [-8,1.2,8.41])tree(f,7.31,z,'ketapang_tier',.67,.18,4);
}

export function wismaSakura(ctx,shared,b) {
  const {frame,slab,put,quad,tris}=kit(ctx,b.fid);
  // Set back the west lobby and notch its ground floor to accommodate the
  // projecting translucent barrel vault without pushing a pier onto Hati Suci.
  const f=frame(-1100.15,-82,.222);
  const white=ctx.matWhiteClean;
  slab(ctx.matAndesite,f,1.7,0,-.15,23.82,.42,13.5);
  slab(ctx.w1SkyGlass,f,1.86,0,.26,22.71,3.46,12.73);
  for(let j=0;j<5;j++){
    const y=3.57+j*3.45;
    slab(white,f,.78,0,y,25.53,.99,13.72);
    slab(shared.matAluSilver,f,.79,0,y+.24,25.64,.11,13.825);
    if (j===4) break;
    slab(ctx.w1SkyGlass,f,.78,0,y+.97,24.4,2.53,12.61);
    for(const s of [-1,1]){
      for(let x=-10.25;x<12.5;x+=2.06)slab(shared.matAluSilver,f,x,6.36*s,y+.984,.098,2.49,.19);
      for(let z=-5.1;z<5.3;z+=1.71)slab(shared.matAluSilver,f,.78+12.26*s,z,y+.984,.18,2.49,.094);
    }
  }
  for(const s of [-1,1]) {
    for(const u of [-10.52,12.7]) slab(white,f,u,s*6.31,-.15,.74,18.6,.92);
    slab(white,f,-12.86,2.81*s,-.15,.32,3.44,.32);
    slab(shared.matAluSilver,f,-11.55,2.8*s,3.15,3.4,.28,.31);
  }
  slab(white,f,-11.55,0,3.23,3.6,.21,5.87);
  const arch=[];
  const roof=(u,a)=>f.P3(u,Math.cos(a)*2.64,3.44+Math.sin(a)*.95);
  for(let j=0;j<12;j++) {
    const a=j*Math.PI/12, c=(j+1)*Math.PI/12;
    arch.push(...quad(roof(-13.35,a),roof(-11.94,a),roof(-11.94,c),roof(-13.35,c)));
  }
  put(shared.matHarkitTeal,tris(arch));
  slab(ctx.matCoolGrey,f,.77,0,18.35,24.89,.11,13.12);
  for(const s of [-1,1]) {
    slab(white,f,.77,s*6.74,18.34,25.51,.47,.21);
    slab(white,f,.77+s*12.65,0,18.34,.21,.47,13.59);
  }
  slab(white,f,8,.25,18.43,4.18,1.23,4.22);
  slab(ctx.matCoolGrey,f,8,.25,19.65,4.36,.21,4.46);
  const yard=kit(ctx,-1);
  yard.slab(ctx.stoneLM,f,-11.73,.6,-.15,3.52,.34,14.97);
  yard.slab(ctx.matAndesite,f,.25,12.64,-.15,26.5,.3,11.51);
  yard.slab(ctx.matCoolGrey,f,-.12,7.55,-.15,26.43,.36,1.33);
  registerParcelExclusion(ctx,...f.P(.25,12.64),13.25,5.75,f.a,'sakura-parking');
  for(let i=0;i<=7;i++) {
    const u=-10+i*2.73;
    yard.slab(white,f,u,10.85,.146,.086,.034,5.15);
    if([0,1,3,5,6].includes(i))parkVehicle(ctx,...f.P(u+1.36,10.85),-f.a-Math.PI/2,.15);
  }
  for(const z of [-4,5,12])yard.tree(f,16.3,z,'ketapang_tier',.8);
}

export function hatiSuciWing(ctx,shared,b,green) {
  switch(b.r.id) {
    case 'w497048607':
      pitched(ctx,b,ctx.matWhiteClean,green,ctx.roofLM,2,7.19,9.5);
      break;
    case 'w497097016':
      pitched(ctx,b,shared.matTaCream,ctx.woodLM,ctx.tileM,2,6.98,10.5);
      break;
    case 'w497097017':
      pitched(ctx,b,ctx.matWhiteClean,shared.matAluSilver,ctx.matAndesite,1,4,5.55);
      break;
    case 'w497096981': {
      // Legacy w949365345 is 10.4 m rather than the canonical 4.5 m.
      // Keep its western frontage out of that older carriageway.
      const wide=ctx.REC.r?.some(r=>r.id==='w949365345' && r.w>7);
      const ring=wide ? b.ring.map(([x,z])=>[x< -1032 ? x+3 : x,z]) : b.ring;
      pitched(ctx,{...b,ring},
        ctx.matWhiteClean,ctx.matAndesite,ctx.roofLM,2,7.9,10.5);
      break;
    }
  }
  const yard=kit(ctx,-1);
  if(b.r.id==='w497097017'){
    const f=yard.frame(-1104.8,-23.84,.232);
    yard.slab(ctx.stoneLM,f,0,0,-.15,24.35,.31,2.25);
    for(const u of [-9.9,-4.2,5.7,10.4]) yard.tree(f,u,0,'glodokan',.6,.16,4);
  }
  if(b.r.id==='w497097016'){
    const f=yard.frame(-1114.75,-52.02,.185);
    yard.slab(ctx.stoneLM,f,0,0,-.15,9.12,.32,23.7);
    yard.slab(shared.matCemLawn,f,-2.95,-1.5,-.15,2.54,.347,17.8);
    yard.slab(ctx.matCoolGrey,f,.75,3.15,-.15,10.45,.38,3.49);
    for (const z of [-8,-1,7.5]) yard.tree(f,-2.62,z,'ketapang_tier',.71,.2);
  }
  if(b.r.id==='w497048607'){
    const f=yard.frame(-1064,31.36,.219);
    yard.slab(ctx.stoneLM,f,0,0,-.15,3.03,.335,51.2);
    // A narrow northern gap by ov_fefc32aea3 opens up south of the annex.
    for(const t of [-21,-12])yard.tree(f,12.94,t,'glodokan',.76);
    for(const t of [-4,5,14,21])yard.tree(f,t<10?15:16.4,t,'ketapang_tier',.83);
  }
}

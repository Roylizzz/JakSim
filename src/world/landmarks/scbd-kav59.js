import { PLINTH_EMBED_Y, strutBetween, safeRoofBox } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';
import { computeTreeInstanceScale } from '../vegetation/tree-clearance.js';
import { put3DText } from './text-3d.js';

// Westway / Kav. 59. Sources and limits: docs/research/scbd-kav59.md.
// Use the mapped approach edge, not the closest service way or a PCA
// axis. Local -v looks outside. The two atlas versions reverse some rings.
function threshold(ctx, {fid,ring}, m, start, end) {
  const {frame,box,ext} = ctx.LK;
  const [a,b]=[start,end].map(p=>ring.find(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<.6) || p);
  const f=frame((a[0]+b[0])/2,(a[1]+b[1])/2,Math.atan2(b[1]-a[1],b[0]-a[0]));
  const put=(mat,g)=>ctx.LMK.put(mat,g,fid);
  const B=(mat,...args)=>put(mat,box(f,...args));
  const shrubs=[];
  function bed(u,v,length,accent=false) {
    B(m.stone,u,v,PLINTH_EMBED_Y,length,.69,1.32);
    B(m.dark,u,v,.53,length-.16,.08,1.12);
    const n=Math.floor(length/.79);
    for(let k=0;k<n;k++){
      const [x,z]=f.P(u+length*((k+.5)/n-.5),v);
      shrubs.push([x,.61,z,f.ry,.84,.47+.06*(k%3),.78,...(accent?[.40,.14,.16]:[.16,.42,.13]),'shrubPucuk']);
    }
  }
  function tree(u,v,scale) {
    const [x,z]=f.P(u,v);
    (ctx.state.EXTRA_TREES ||= []).push([x,z,'ketapang_tier',scale/computeTreeInstanceScale(0,ctx.hj(x,z)),.46,2,.61]);
  }
  function sign(name,u,v,w,h) {
    // The stone face itself carries the individual extruded letters.
    B(m.dark,u,v,PLINTH_EMBED_Y,w,1.9,.65);
    const [x,z]=f.P(u,v-.33);
    put3DText(ctx.LMK,m.letter,name,x,.54,z,-f.v[0],-f.v[1],h,.12,fid,.09,.065);
  }
  function landing(u,v,w,d,key) {
    registerParcelExclusion(ctx,...f.P(u,v),w/2,d/2,f.a,key);
    B(m.pave,u,v,PLINTH_EMBED_Y,w,.352,d);
  }
  function doors(u,v,w) {
    B(m.smoke,u,v+.15,.21,w,3.53,.68);
    for(const k of [-2,-1,0,1,2]) B(m.silver,u+k*w*.242,v-.24,.21,.105,3.55,.18);
    B(m.silver,u,v-.26,3.14,w,.12,.2);
    for(const s of [-1,1]) B(m.silver,u+.23*s,v-.38,1.16,.065,.91,.1);
  }
  // No substitute outdoor amenities: screened headhouse on a solid
  // landing, one service strip, slats recessed behind the returns.
  function headhouse(y,h,w,d) {
    const rb=safeRoofBox(ring,{margin:3,maxW:w,maxD:d});
    if(!rb)return;
    const roof=frame(rb.cx,rb.cz,rb.ang);
    const A=(mat,...args)=>put(mat,box(roof,...args));
    A(m.dark,0,0,y-.04,rb.pw-.8,h-.2,rb.pd-.9);
    for(const s of [-1,1]){
      A(m.stone,s*(rb.pw/2-.29),0,y-.03,.58,h-.06,rb.pd);
      for(let k=0;k<4;k++)A(m.silver,0,s*(rb.pd/2-.11),y+.13+k*(h-.6)/4,rb.pw-.65,.13,.24);
    }
    A(m.roof,0,0,y+h-.23,rb.pw+.16,.23,rb.pd+.18);
  }
  return {f,B,put,bed,tree,sign,landing,doors,headhouse,
    slab:(pts,y)=>put(m.pave,ext([pts.map(p=>f.P(...p))],PLINTH_EMBED_Y,y)),
    flush:key=>submitScbdPlanting(ctx,key,shrubs)};
}

// Operator photograph: mahkota.jpg. A hollow, curved louvre cage with
// mechanical equipment visible THROUGH it, not seven stacked glass solids.
function lantern({f,B,put},m) {
  const v=18.32;
  const radius=t=>14.76-10.67*t**1.72;
  const y=t=>77.9+20.18*t;
  for(let i=0;i<=24;i++){
    const t=i/24, r=radius(t);
    for(const s of [-1,1]){
      B(m.cream,0,v+s*r,y(t),2*r+.34,.184,.34);
      B(m.cream,s*r,v,y(t),.32,.184,2*r-.34);
    }
  }
  for(const side of [-1,1])for(const k of [-1,-.34,.34,1]){
    const post=(t,other)=>{
      const r=radius(t)-.16;
      return f.P3(r*(other?side:k),v+r*(other?k:side),y(t)+.075);
    };
    for(let i=0;i<6;i++){
      put(m.silver,strutBetween(post(i/6,false),post((i+1)/6,false),.28,.32));
      if(Math.abs(k)<1) put(m.silver,strutBetween(post(i/6,true),post((i+1)/6,true),.29,.30));
    }
  }
  for(const s of [-1,1]){
    B(m.silver,0,v+s*5,99.72,10.26,.28,.26);
    B(m.silver,s*5,v,99.72,.26,.28,9.74);
    for(const t of [-1,1]) put(m.silver,strutBetween(f.P3(s*4,v+t*4,98.02),f.P3(s*5,v+t*5,99.85),.21,.21));
  }
  for(let k=-4;k<=4;k++)B(m.silver,k,v,99.78,.095,.13,9.75);
}

export function plazaAsia(ctx,b,m) {
  const site=threshold(ctx,b,m,[-2497,4623.5],[-2468.5,4601.5]);
  const {B,bed,sign,landing,doors,headhouse}=site;
  B(m.stone,0,18.3,PLINTH_EMBED_Y,35.65,.39,36.25);
  B(m.glass,0,18.34,.21,34.4,13.51,35.03);
  for(const u of [-16.88,-8.4,8.4,16.88])B(m.brown,u,.48,.20,1.78,13.45,1.18);
  B(m.brown,0,18.29,12.73,35.71,1.12,36.26);
  for(const u of [-14.51,-12.64,-10.72,-4.11,0,4.11,10.72,12.64,14.51])
    B(m.silver,u,.68,5.89,.132,6.86,.45);
  for(const y of [4.45,8.52])B(m.silver,0,18.29,y,35.32,.26,35.62);
  B(m.glass,0,18.31,13.79,34.25,60.28,34.95);
  for(let i=0;i<19;i++){
    B(m.silver,0,18.31,14.3+3.155*i,35.46,1.08,36.11);
  }
  B(m.roof,0,18.31,73.94,35.68,.54,36.28);
  B(m.smoke,0,18.31,74.45,29.54,3.13,29.6);
  B(m.cream,0,18.31,77.12,31,.87,31.05);
  headhouse(77.99,4.63,15,11);
  lantern(site,m);
  // w1122226897 separates the door landing from the monument island;
  // w1263520681 runs behind the planting. Keep both open.
  doors(0,.46,6.36);
  landing(0,-4.88,32,9.78,'plaza-asia-lobby');
  B(m.brown,0,-4.32,5.21,15.7,.73,10.23);
  B(m.silver,0,-4.32,5.86,15.94,.17,10.42);
  for(const s of [-1,1]) {
    B(m.brown,s*6.52,-7.67,.19,.98,5.08,1.11);
    B(m.light,s*4.4,-4.22,5.13,.11,.11,7.9);
    bed(s*11.76,-3.85,6.73);
    for(const u of [3.7,5.1])B(m.stone,u*s,-9.04,.18,.25,.82,.25);
  }
  landing(0,-16.79,34,4.47,'plaza-asia-garden');
  sign('PLAZA ASIA',-1,-18.09,11.6,1.07);
  bed(-1,-16.88,12.2);
  bed(-11.63,-17.49,7.31);
  bed(13.25,-17.49,6.54);
  site.tree(-12.53,-17.49,.69);
  site.tree(13.8,-17.49,.65);
  for(let i=0;i<4;i++)B(m.brown,7.7,-18.72+1.14*i,.197,3.54,.041,.31);
  site.flush('kav59-plaza');
}

export function officePark(ctx,b,m) {
  const site=threshold(ctx,b,m,[-2450,4633.5],[-2426.5,4663.5]);
  const {B,bed,landing,doors,headhouse,put}=site;
  const {ext,safeInset,hollowParapet}=ctx.LK;
  const shell=safeInset(b.ring,.1);
  const inset=safeInset(b.ring,.85);
  put(m.stone,ext([shell],PLINTH_EMBED_Y,.238));
  put(m.glass,ext([inset],.22,10.65));
  for(const y of [4.12,7.32,10.46])put(m.silver,ext([shell],y,y+.61));
  for(const u of [-17.89,-11.88,-5.88,5.88,11.88,17.89])
    B(m.brown,u,.55,.197,.67,10.71,.99);
  for(const u of [-13,-9,-5,-1,3,7,11,15])B(m.silver,u,26.12,.28,.32,10.29,1.03);
  put(m.cream,hollowParapet(shell,11.03,11.62,-.06,.44));
  headhouse(11.07,2.38,12.4,8);
  // A tapered approach follows the changing setback against w458017912.
  // The west end abuts the office tower: no wraparound retail there.
  site.slab([[-17.89,-7.8],[12.11,-5.07],[19.06,-3.77],[19.06,.22],[-17.89,.22]],.201);
  landing(20.97,11.3,3.91,26.4,'plaza-asia-return');
  for(const v of [1.8,6.45,11.1,15.75,20.4,25.05])
    B(m.silver,18.67,v,.23,.78,10.23,.43);
  for(const v of [2.2,9.66,17.12])B(m.dark,22.52,v,.192,.18,.058,6.34);
  registerParcelExclusion(ctx,...site.f.P(0,-3.11),17.9,3.42,site.f.a,'plaza-asia-park');
  doors(0,.51,5.12);
  B(m.silver,0,-2.28,3.97,11.4,.41,6.4);
  for(const s of [-1,1]){
    B(m.brown,4.75*s,-4.59,.2,.42,3.91,.45);
    bed(11.37*s,-2.17,8.7);
  }
  site.flush('kav59-park');
}

export function sudirmanMansion(ctx,b,m) {
  const site=threshold(ctx,b,m,[-2412,4678.5],[-2391.5,4706.5]);
  const {B,bed,doors,landing,sign,headhouse,put,f}=site;
  // The long, narrow side of this podium faces GrandLucky. The entry
  // faces w981177502 instead, with a through-drive under the canopy.
  B(m.stone,0,24.8,PLINTH_EMBED_Y,33.32,.394,48.8);
  B(m.glass,0,24.78,.214,32.03,18.89,47.5);
  for(const u of [-10.55,-3.62,3.62,10.55])B(m.brown,u,.81,.2,1.31,17.95,1.47);
  B(m.brown,0,.71,17.42,22.39,1.51,1.25);
  B(m.cream,0,24.75,18.88,33.34,1.36,48.86);
  for(const u of [-7.08,0,7.08]){
    B(m.dark,u,.79,15.68,5.66,1.94,.52);
    for(let i=0;i<5;i++)B(m.silver,u,.45,15.81+.34*i,5.66,.10,.26);
    for(const off of [-1.26,1.26])B(m.silver,u+off,.89,6.02,.12,9.64,.33);
  }
  B(m.brown,0,.55,16.97,22.1,.51,.79);
  for(const s of [-1,1]){
    // Screened garage returns and smooth corner piers.
    B(m.cream,s*15.96,.86,.22,1.53,18.72,1.22);
    B(m.dark,s*13.21,.81,4.55,3.91,13.8,.37);
    for(let i=0;i<8;i++)B(m.silver,s*(11.61+.45*i),.57,4.55,.11,13.8,.18);
    for(let i=0;i<23;i++)B(m.cream,s*13.21,.51,4.56+.607*i,4.18,.114,.24);
    for(const v of [5,13,21,29,37,45])B(m.cream,s*16.12,v,.21,.91,18.74,1.85);
    for(let i=0;i<4;i++)B(m.cream,s*16.22,24.8,4.41+3.54*i,.79,.69,48.24);
  }
  // Two residential wings with corner loggias and a real centre reveal.
  B(m.smoke,0,25.11,20.17,5.14,98.14,40.5);
  for(const s of [-1,1]){
    B(m.glass,s*8.58,24.69,20.19,12.38,98.19,43);
    for(const u of [2.52,6.97,11.22])
      B(m.cream,s*u,24.69,20.21,u<4?1.67:.95,98.56,46.31);
    // The balcony cheeks return only to the first bay. A full-depth
    // cheek would bury every side window along the long elevation.
    for(const end of [-1,1])B(m.cream,s*15.18,24.69+end*21.84,20.21,1.05,98.56,3.03);
    for(let i=0;i<30;i++) {
      const y=20.24+i*3.26;
      B(m.cream,s*8.64,24.69,y,13.93,.27,46.44);
      B(m.cream,s*15.08,24.69,y+.24,1.09,.66,41.23);
      for (const face of [1,-1]){
        B(m.cream,s*6.99,24.69+face*22.26,y+.21,8.34,.77,2.12);
        B(m.silver,s*13.29,24.69+face*23.04,y+.27,3.52,.8,.14);
        B(m.dark,s*13.29,24.69+face*23.04,y+1.07,3.64,.115,.175);
      }
    }
    for(let j=0;j<7;j++)B(m.cream,s*14.93,6.8+j*5.89,20.2,.97,98.4,.68);
    B(m.cream,s*8.64,24.69,118.04,14.25,.89,46.58);
  }
  B(m.roof,0,24.69,118.79,27.92,.39,40.12);
  headhouse(119.18,3.32,12,19);
  // Roof straddles only the private drop-off. Two columns on its
  // planted side, none in the w981177502 travel lane or access bend.
  doors(0,.77,6.05);
  site.slab([[-10.06,-.24],[9.88,-1.07],[9.88,.83],[-10.06,.83]],.212);
  landing(-4.46,-8.42,24.18,6.18,'mansion-arrival');
  B(m.silver,0,-3.38,5.35,16.08,.68,9.3);
  B(m.roof,0,-3.38,6.01,15.42,.14,8.76);
  for(const s of [-1,1]){
    B(m.silver,s*6.82,-6.69,.2,.73,5.21,.82);
    B(m.light,s*4.43,-3.27,5.27,.18,.13,7.69);
    bed(s*6.36-3.75,-7.69,5.29,s<0);
  }
  sign('SUDIRMAN MANSION',.11,-10.13,11.7,.67);
  bed(-12.83,-10.31,5.48);
  bed(-12.95,-6.28,5.49,true);
  bed(-1.08,-9.09,11.66);
  site.tree(-13.48,-10.31,.65);
  const [x,z]=f.P(-8.28,-10.11);
  put(m.silver,ctx.LK.cyl(x,z,PLINTH_EMBED_Y,5.72,.085,.066,8));
  B(m.dark,-8.28,-10.11,5.48,.28,.15,.74);
  site.flush('kav59-mansion');
}

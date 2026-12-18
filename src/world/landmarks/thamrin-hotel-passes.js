import { put3DText } from './text-3d.js';

// Source anchors, not new parcels: OSM w120691385 and its existing service lane
// w458631478 / w774954235. Lane follows the east face, facing Thamrin.
export const TOPAS_ACCESS = [[-524.5,571.5],[-528.5,570.5],[-526,516],[-523.5,484],[-520,482.5]];
export const MORRISSEY_LEVEL6=19.9;

// Frame along frontage, using outward facing e. The positive frame-v
// direction changes with the edge winding, so don't assume +v is streetward.
export function edgeSite(ctx,site,d,f,min=4) {
  const { frame }=ctx.LK;
  const edge=ctx.LK.edges(site.ring,min).map(e=>{
    const mx=(e.a[0]+e.b[0])/2,mz=(e.a[1]+e.b[1])/2;
    const out=(mx-site.cx)*e.n[0]+(mz-site.cz)*e.n[1]>0?e.n:e.n.map(n=>-n);
    return {e,out,mx,mz,score:5*(out[0]*d[0]+out[1]*d[1])+Math.min(100,e.l)*f};
  }).sort((a,b)=>b.score-a.score)[0];
  if(!edge)return null;
  const {e,out,mx,mz}=edge, fr=frame(mx,mz,Math.atan2(e.b[1]-e.a[1],e.b[0]-e.a[0]));
  return {fr,len:e.l,x:mx,z:mz,o:out,s:out[0]*fr.v[0]+out[1]*fr.v[1]>0?1:-1};
}
export function kit(ctx, fid) {
  const { LMK }=ctx,{ box,cyl,frame }=ctx.LK;
  return {
    box:(mat,f,u,v,y,w,h,d)=>{if(w>0&&h>0&&d>0)LMK.put(mat,box(f,u,v,y,w,h,d),fid);},
    cyl:(mat,f,u,v,y,h,r)=>{const [x,z]=f.P(u,v);LMK.put(mat,cyl(x,z,y,h,r,r,8),fid);},
    label:(mat,f,u,v,y,txt,ox,oz,size)=>{const [x,z]=f.P(u,v);put3DText(LMK,mat,txt,x,y,z,ox,oz,size,.08,fid,.11,.03);},
    frame
  };
}
function rail(k,m,f,u,v,y,w,s,h=.82) {
  k.box(m,f,u,v,y+h,w,.055,.06);
  const n=Math.ceil(w/.19);
  for(let j=0;j<=n;j++)k.box(m,f,u-w/2+w*j/n,v,y,.035,h,.055);
  if(s) for(const d of [-1,1]) k.box(m,f,u+d*w/2,v-s*.21,y+h,.053,.052,.45);
}
function poolRim(k,mat,f,u,v,y,w,d,t,h=.22) {
  for(const s of [-1,1]) {
    k.box(mat,f,u+s*(w-t)/2,v,y,t,h,d);
    k.box(mat,f,u,v+s*(d-t)/2,y,w-2*t,h,t);
  }
}
export function glazedCanopy(k,m,glass,f,u,v,y,w,d,s=1) {
  k.box(glass,f,u,v,y,w,.13,d);
  for(const p of [-1,1]) {
    k.box(m,f,u,v+p*(d-.12)/2,y-.13,w+.1,.19,.11);
    k.box(m,f,u+p*(w-.1)/2,v,y-.13,.12,.19,d);
  }
  for(let p=-w/2+.52;p<w/2-.28;p+=.72) k.box(m,f,u+p,v,y-.12,.07,.16,d);
  for(const p of [-.36,.36])k.box(m,f,u+w*p,v-s*(d-.30)/2,y+.04,.12,.93,.14);
}
export function planter(ctx,k,m,_leaf,f,u,v,y,width,depth,h=.44) {
  k.box(m,f,u,v,y,width,h,depth);
  const alongU=width >= depth, count=Math.max(1,Math.round(Math.max(width,depth)/.79));
  const rows=[];
  for(let j=0;j<count;j++){
    const d=(j+.5)/count-.5, [x,z]=f.P(u+(alongU?width*d:0),v+(alongU?0:depth*d));
    const tall=y>1;
    // Elevated vegetation must go to the late streamer when normal street
    // intake already ran. Root at the planter rim, never at terrain height.
    rows.push([x,y+h,z,j*.34,.58+(j%2)*.14,tall?.82+(j%3)*.125:.42+(j%3)*.095,.57,.21,.41,.17,tall?'shrubPucuk':'shrubGrass']);
  }
  const [x,z]=f.P(u,v);
  if(ctx.streetStreamer?.enqueueShrubs)ctx.streetStreamer.enqueueShrubs(`thamrin-hotel-${x.toFixed(2)}-${z.toFixed(2)}-${(y+h).toFixed(2)}`,rows);
  else((globalThis.window??globalThis).__EXTRA_SHRUBS??=[]).push(...rows);
}

export function table(k,m,wood,f,u,v,y) {
  k.box(wood,f,u,v,y+.72,1.03,.075,.67);
  for(const x of [-.42,.42])for(const z of [-.23,.23])k.box(m,f,u+x,v+z,y,.05,.72,.05);
  for(const s of [-1,1]){
    k.box(m,f,u,v+s*.65,y+.42,.38,.075,.40);
    k.box(m,f,u,v+s*.80,y+.50,.39,.40,.056);
    for(const x of [-.15,.15])k.box(m,f,u+x,v+s*.69,y,.04,.44,.29);
  }
}

// Menara Topas and the Four Points hotel share a host, not a single slab.
// See docs/research/topas-lippo-frame.md. u points south; -v faces Thamrin.
export function buildTopas(ctx,{fid},m) {
  const k=kit(ctx,fid), {LMK,LK,FT}=ctx;
  const f=k.frame(-538.45,517.25,Math.atan2(89,-5));
  const box=(mat,...args)=>k.box(mat,f,...args);
  const {stone,blue,dark,metal,roof}=m;
  const end=28.8, joint=2.42, h=56, start=6.2, crown=h-2.55;
  const pitch=(crown-start)/15;
  // Panelled crown with an inset equipment deck instead of a solid lid.
  function cap(u,v,y,w,d) {
    box(roof,u,v,y-.95,w-.54,.40,d-.54);
    poolRim(k,stone,f,u,v,y-.95,w,d,.27,.95);
  }
  function lettering(s) {
    const out=f.u.map(a=>s*a);
    const text=(offset,y,string,height)=>k.label(m.letters,f,s*end,.6-s*offset,y,string,...out,height);
    text(-5.03,h-1.68,'FOUR',1.42);
    text(3.94,h-1.68,'POINTS',1.42);
    text(3.94,h-2.38,'BY SHERATON',.51);
    // Four swept petals in the gap, each seated in the stone sign band.
    for(const [i,color] of m.burst.entries()) {
      const a=i*Math.PI/2;
      const p=(x,y,t)=>f.P3(s*(end+t),.6-s*(-1.61+x*Math.cos(a)-y*Math.sin(a)),
        h-.97+x*Math.sin(a)+y*Math.cos(a));
      const ribbon=t=>[p(.02,.04,t),p(.19,.55,t),p(.65,.62,t),p(.52,.21,t)];
      const face=ribbon(.115),base=ribbon(-.04), petals=LK.quad(...face);
      for(let j=0;j<4;j++){
        const next=(j+1)%4;
        petals.push(...LK.quad(face[j],face[next],base[next],base[j]));
      }
      LMK.put(color,LK.tris(petals,true),fid);
    }
  }

  // Preserve a glazed shadow joint down to the double-height lobby. Both
  // wings have wrapping vision bands, not a stripe texture over a cuboid.
  box(stone,0,.5,-.17,88,.45,21.45);
  box(m.glass,0,1,.28,87.3,5.92,16.7);
  box(blue,0,.2,start,2*joint,h-start-1.4,17.9);
  box(roof,0,.2,h-1.4,2*joint,.15,17.9);
  for(const u of [-2.32,-.8,.8,2.32])box(dark,u,-8.875,start+.1,.12,h-start-1.4,.25);
  for(let i=1;i<15;i++)box(metal,0,-8.78,start+i*pitch,2*joint,.095,.13);
  for(const s of [-1,1]) {
    const u=s*(joint+end)/2, w=end-joint;
    for(let i=0;i<15;i++){
      const y=start+i*pitch;
      box(stone,u,.6,y,w,1.44,21.4);
      box(blue,u-s*.235,.6,y+1.44,w-.47,pitch-1.44,20.46);
      box(roof,u,-10.13,y+.72,w-.15,.043,.071);
      if(i>4)box(roof,s*(end+.03),.6,y+.72,.071,.043,21.25);
    }
    for(let j=1;j<9;j++)box(dark,u-w/2+j*w/9,-9.66,start,.061,crown-start,.17);
    for(let j=1;j<8;j++)box(dark,s*(end-.4),.6-10.7+j*21.4/8,start,.17,crown-start,.09);
    box(stone,u,.6,crown,w,1.6,21.4);
    cap(u,.6,h,w,21.4);
    lettering(s);

    // The low end blocks have blind panel returns and just one high
    // ribbon of glass. Keep a dark recessed link between each pair.
    const low=s*37.25, H=s<0?20.7:21.2;
    box(m.glass,s*29.65,.7,start,1.7,H-start-1.4,17.4);
    box(stone,low,.75,start,13.5,H-start-3.7,20.46);
    box(blue,low-.24*s,.75,H-3.7,13.02,1.9,19.46);
    box(stone,low,.75,H-1.8,13.5,.85,20.46);
    cap(low,.75,H,13.5,20.46);
    for(let y=start+1.5;y<H-4.15;y+=1.5){
      box(roof,low,-9.51,y,13.29,.045,.082);
      box(roof,s*44.03,.75,y,.082,.045,20.28);
    }
    for(let j=-2;j<=2;j++)box(roof,s*44.02,.75+j*3.4,start+.09,.09,H-start-3.89,.054);
    for(let j=-1;j<=1;j++)box(roof,low+j*3.38,-9.50,start+.09,.053,H-start-3.89,.09);
  }
  // Roof plant sits on a common western service curb. Leave the north
  // and south end setbacks visible from the game's high camera angles.
  box(dark,-15.4,5.1,h-.55,19.4,.31,8.1);
  box(metal,-15.4,5.1,h-.24,18.8,1.02,7.55);
  for(const u of [-22,-17.6,-13.2,-8.8]){
    k.cyl(roof,f,u,5.84,h+.78,.34,1.62);
    k.cyl(dark,f,u,5.84,h+1.12,.09,1.32);
    k.cyl(metal,f,u,5.84,h+1.21,.07,.38);
  }
  box(stone,11.6,6.4,h-.55,14.7,2.03,5.45);
  box(roof,11.6,6.4,h+1.48,14.9,.19,5.68);
  for(let j=0;j<6;j++)box(dark,11.6,3.65,h-.27+j*.28,13.8,.1,.14);
  for(let i=0;i<9;i++)box(metal,37.21,-6.7+1.84*i,20.65,11.6,.18,.51);

  // Recessed colonnade. Ground stays behind the filleted service loop,
  // including both planted thresholds and the dark Four Points pylon.
  box(dark,0,-8.63,5.82,87.9,.38,2.56);
  for(let u=-43;u<=43;u+=5.375){
    if(Math.abs(u)>2&&Math.abs(u-27)>2)box(stone,u,-8.95,.28,.43,5.54,.58);
  }
  for(let i=0;i<7;i++)box(metal,-28,-8.75,3.52+.305*i,31.5,.12,.45);
  for(const u of [-4,-2,0,2,4,23,25,27,29,31])box(metal,u,-7.39,.28,.14,5.54,.16);
  for(const u of [-17.4,-8.6,16.5,36.8])planter(ctx,k,dark,m.leaf,f,u,-9.71,.28,4.7,.78,.48);
  for(const u of [0,27]) {
    box(m.paving,u,-8.79,.28,10.08,.065,2.86);
    if(u===0) {
      box(m.canopy,0,-10.72,4.69,10.16,.13,6.82);
      for(const q of [-5.14,5.14])box(metal,q,-10.72,4.53,.12,.33,6.97);
      for(let j=-5;j<=5;j++)box(metal,j*.92,-10.72,4.49,.093,.20,6.88);
      box(metal,0,-14.19,4.53,10.16,.33,.113);
    }
    for(const q of [-4.24,4.24])box(dark,u+q,-9.01,4.48,.17,.17,4.28);
  }
  // Arched shade over the hotel entrance; edge beams spring from the
  // facade. No extra support in the service lane or artificial road.
  for(let i=0;i<14;i++) {
    const a=i/14,b=(i+1)/14;
    const arch=(u,s,dy)=>f.P3(27+u,-7.35-s*6.81,4.52+2.56*s*(1-s)+dy);
    const shade=LK.quad(arch(-5,a,0),arch(5,a,0),arch(5,b,0),arch(-5,b,0)),ribs=[];
    for(const u of [-4.78,-2.5,0,2.5,4.78])ribs.push(...LK.quad(
      arch(u,a,0),arch(u,a,-.15),arch(u,b,-.15),arch(u,b,0)));
    LMK.put(metal,LK.tris(shade,true),fid);
    LMK.put(dark,LK.tris(ribs,true),fid);
  }
  box(metal,27,-14.16,4.39,10.12,.17,.15);
  box(dark,33,-9.59,.28,.53,3.03,.61);
  box(dark,33,-9.59,3.31,2.41,1.91,.52);
  for(const [y,txt,size] of [[4.59,'FOUR',.36],[4.08,'POINTS',.36],[3.71,'BY SHERATON',.181]])
    k.label(m.letters,f,33,-9.85,y,txt,-f.v[0],-f.v[1],size);

  if(FT?.[fid])Object.assign(FT[fid],{top:h+1.67,hTxt:'56 m · hotel y oficinas',hSrc:'Menara Topas · Four Points by Sheraton Jakarta, Thamrin. Tinggi perkiraan; satu tapak dengan dua sayap dan lobi di jalur servis Thamrin.'});
}

export function buildMorrissey(ctx,b,m) {
  const k=kit(ctx,b.fid), {fr,s,o,len}=edgeSite(ctx,b,[0,1],.018,28)??{};
  if(!fr)return;
  const {fid,ring,scaleR}=b, {LMK,FT}=ctx,{ext}=ctx.LK;
  const H=28, D=MORRISSEY_LEVEL6, c=Math.min(len*.77,46), u=c*.5;
  // A continuous six-level base; upper mass set back over the east and
  // rear sides only. The recessed infinity basin is on the sixth-level deck.
  LMK.put(m.stone,ext([scaleR(ring,.998)],-.12,D),fid);
  const l=fr.u[0]>0?1:-1, at=(a)=>a*l;
  k.box(m.stone,fr,at(c*.195),-s*7.19,D,c*.54,H-D,9.0);
  k.box(m.roof,fr,at(c*.195),-s*7.19,H,c*.53,.17,8.9);
  for(const u of [-.235,-.126,-.02,.083,.189])k.box(m.stone,fr,at(c*(.195+u)),-s*2.71,D,.12,H-D,.075);
  for(let j=1;j<6;j++){
    const y=j*3.32-.17;
    const count=Math.floor(len/2.40), pitch=len/(count+1);
    for(let i=1;i<=count;i++) {
      const a=-len/2+i*pitch, w=.53+((i*7+j*3)%5)*.18;
      k.box(m.dark,fr,a,s*.035,y+.50,w+.16,2.14,.15);
      k.box(m.glass,fr,a,s*.119,y+.59,w,1.96,.05);
      if((i+j)%4!==0)k.box(m.stone,fr,a-w*.32,s*.157,y+.55,.10,2.0,.071);
    }
  }
  const deckU=at(-u*.56), depth=-s*4.83, w=16.0, d=4.8;
  k.box(m.deck,fr,deckU,-s*6.41,D,w+3.5,.15,9.38);
  for(const sv of [-1,1])k.box(m.stone,fr,deckU,depth+sv*(d/2-.17),D+.14,w,.28,.34);
  for(const su of [-1,1]) k.box(m.stone,fr,deckU+su*(w/2-.17),depth,D+.14,.34,.28,d-.67);
  k.box(m.water,fr,deckU,depth,D+.17,w-.69,.08,d-.69);
  // White lightweight canopy with inset roof apertures in the operator photos
  for(let j=0;j<7;j++)k.box(m.stone,fr,deckU-7.17+j*2.39,depth,D+2.55,.51,.16,5.92);
  for(const j of [-1,1])k.box(m.stone,fr,deckU,depth+j*2.87,D+2.55,w-.70,.17,.19);
  for(const j of [-1,1])for(const i of [-1,1])k.box(m.stone,fr,deckU+j*7.17,depth+i*2.86,D+.15,.12,2.4,.12);
  for(const j of [-4,-1.8,.4,2.6,4.8])k.box(m.stone,fr,deckU+j,-s*9.18,D+.15,.72,.37,1.82);
  const entry=at(5.8);
  k.box(m.dark,fr,entry,0,.16,8.6,3.83,.3);
  k.box(m.glass,fr,entry,s*.19,.28,8.10,3.45,.15);
  for(const u of [-4.1,-2.09,0,2.09,4.1])k.box(m.dark,fr,entry+u,s*.28,.23,.09,3.59,.09);
  glazedCanopy(k,m.dark,m.glass,fr,entry,s*1.90,3.87,9.25,3.96,s);
  k.label(m.stone,fr,entry,s*3.96,4.04,'MORRISSEY',...o,.62);
  // Internal pedestrian apron touches the mapped access loop at z≈384 ; no
  // second road or parking feed. Chairs/trees never cross the carriageway.
  k.box(m.paving,fr,entry,s*3.96,-.03,8.8,.15,8.00);
  for(const nu of [-13,16])planter(ctx,k,m.dark,m.leaf,fr,entry+nu,s*2.45,.12,4.4,.85);
  if(FT[fid])Object.assign(FT[fid],{hTxt:'±28 m · piscina en la planta 6',hSrc:'Morrissey Hotel Jakarta · taman dan infinity pool lantai 6, kanopi dan drop-off terhubung ke Jl. K.H. Wahid Hasyim.'});
}

export function buildJambuluwuk(ctx,b,m) {
  const v=edgeSite(ctx,b,[-1,0],.027,7);if(!v)return;
  const {fr,s,o,len}=v,k=kit(ctx,b.fid), {fid,ring,scaleR}=b;
  const {LMK,FT}=ctx,{gable,ext}=ctx.LK;
  const H=28.6, width=Math.min(len-1,20.3);
  const face=(mat,u,v,y,w,h,d)=>k.box(mat,fr,u,s*v,y,w,h,d);
  LMK.put(m.stone,ext([scaleR(ring,.992)],-.14,H),fid);
  face(m.dark,0,.017,.16,width*.93,5.53,.16);
  for(let y=1,i=0;y<=5.1;y+=3.13,i++){
    face(m.glass,0,.132,y,width*.91,2.2,.05);
    for(let j=-width*.43;j<width*.46;j+=1.12)face(m.dark,j,.23,y,.067,2.30,.10);
  }
  face(m.stone,0,.28,6.55,width+.15,.48,.37);
  const N=6,pitch=width/N;
  for(let i=0;i<=N;i++)face(m.stone,-width/2+i*pitch,.08,0,.44,H-.22,.39);
  for(let row=0;row<6;row++){
    const y=7+row*3.48;
    for(let i=0;i<N;i++){
      const u=(i+.5)*pitch-width/2,w=Math.min(1.88,pitch*.77);
      face(m.dark,u,.033,y-.17,w+.16,2.38,.09);
      face(m.glass,u,.087,y,w,2.06,.06);
      face(m.dark,u,.14,y,.075,2.07,.061);
      face(m.stone,u,.40,y-.21,w+.22,.17,.78);
      rail(k,m.dark,fr,u,s*.73,y-.04,w,s,.73);
    }
  }
  glazedCanopy(k,m.dark,m.glass,fr,0,s*1.24,3.83,width*.59,2.88,s);
  k.label(m.stone,fr,0,s*2.70,4.02,'JAMBULUWUK',...o,.51);
  face(m.paving,0,.96,-.04,width*.83,.12,1.98);
  for(const i of [-1,1])planter(ctx,k,m.dark,m.leaf,fr,i*width*.43,s*1.00,.06,width*.107,.83);
  // Rooftop is separate from swimming pool. Grey tiled gable pavilion,
  // wood deck, planter hedge + black tables in operator Sept 2026 gallery.
  const pw=Math.min(9,width*.58),pd=5.8;
  const [px,pz]=fr.P(.94,-s*10.2),roofF=k.frame(px,pz,fr.a);
  face(m.deck,0,-7.3,H+.02,width*.94,.13,12.95);
  face(m.stone,0,-1.0,H+.06,width*.95,1.05,.23);
  face(m.stone,.94,-10.2,H+.15,pw,2.69,pd);
  face(m.glass,.94,-10.2+pd/2,H+.32,pw*.84,2.12,.12);
  const roof=gable(roofF,-pw/2,pw/2,pd/2,H+2.85,H+4.59,.22);
  LMK.put(m.roof,roof.roof,fid);
  LMK.put(m.stone,roof.ends,fid);
  for(const q of [-1,1])planter(ctx,k,m.stone,m.leaf,fr,q*width*.35,-s*1.9,H+.15,width*.24,.68,.48);
  for(let j=-1;j<=1;j++)table(k,m.dark,m.roof,fr,j*3.2,-s*4.1,H+.15);
  for(let j=-1;j<=1;j++)table(k,m.dark,m.roof,fr,j*3.2,-s*6.30,H+.15);
  if(FT[fid])Object.assign(FT[fid],{hTxt:'±29 m · terraza en la azotea',hSrc:'Jl. Riau 5 · fasad putih berpilaster, balkon berpagar hitam, kanopi kaca, serta teras dengan paviliun atap abu-abu.'});
}

// Folded triangular masonry inspired by architect Studio Tonton’s photos.
// Narrow wings at the entrance protect the steps without blocking the route.
export function buildKosenda(ctx,b,m) {
  const v=edgeSite(ctx,b,[0,-1],.012);if(!v)return;
  const k=kit(ctx,b.fid),{fr,s,o,len}=v,{fid,ring,scaleR,cx,cz}=b;
  const {LMK}=ctx,{tris,ext}=ctx.LK;
  const H=24,w=len-.43;
  LMK.put(m.dark,ext([scaleR(ring,.966)],-.20,H+.08),fid);
  const tri=(x,y,z,A,B,C)=>{
    const P=(p)=>{const [a,b]=fr.P(x+p[0],s*(z+p[1]));return [a,y+p[2],b];};
    return [P(A),P(B),P(C)];
  };
  const rows=[[],[]], count=Math.max(4,Math.round(w/1.15)), pitch=w/count,h=1.22;
  for(let j=0;j<17;j++){
    const y=2.73+j*h;
    for(let i=0;i<count;i++){
      const x=(i+.5)*pitch-w/2, p=pitch*.49;
      if(j<2&&Math.abs(x)<w*.26)continue;
      if(j>2&&((i+2*j)%9===5))continue;
      const N=[0,.23,h*.97],W=[-p,.08,h*.47],E=[p,.08,h*.47],S=[0,.23,.03],C=[0,.59,h*.46];
      rows[0].push(...tri(x,y,.07,N,C,W),...tri(x,y,.07,W,C,S));
      rows[1].push(...tri(x,y,.07,N,E,C),...tri(x,y,.07,E,S,C));
    }
  }
  rows.forEach((r,i)=>{if(r.length)LMK.put(m.facets[i],tris(r,true),fid);});
  k.box(m.glass,fr,0,s*.091,.36,Math.min(5.86,w*.75),4.0,.075);
  for(const i of [-1,0,1])k.box(m.dark,fr,i*1.56,s*.15,.3,.078,4.18,.085);
  glazedCanopy(k,m.dark,m.glass,fr,0,s*.91,4.76,w*.85,2.13,s);
  for(let step=0;step<3;step++)k.box(m.paving,fr,0,s*(.34+step*.34),.03,4.34,.47-.15*step,.36);
  for(const a of [-1,1])planter(ctx,k,m.dark,m.leaf,fr,a*w*.40,s*1.14,.05,w*.17,.79);
  k.label(m.letters,fr,0,s*2.00,4.99,'KOSENDA',...o,.40);
  // Roof court stays clear down its middle. Mapped long lot, small stepped
  // open-air zones with lattice shade and planter edge from Awan photos.
  const rf=k.frame(cx,cz,fr.a),travel=Math.min(12.8,b.ring.reduce((v,p)=>Math.max(v,Math.hypot(p[0]-cx,p[1]-cz)),0)-2);
  LMK.put(m.roof,ext([scaleR(ring,.924)],H+.10,H+.22),fid);
  const ly=H+.22;
  for(const x of [-1,1])planter(ctx,k,m.dark,m.leaf,rf,x*w*.407,0,ly,.75,travel*1.76,.5);
  for(const z of [-.7,-.31,.13,.48,.77])table(k,m.dark,m.deck,rf,.06,z*travel,ly);
  for(const x of [-1,1])for(const z of [.22,.78])k.box(m.dark,rf,x*w*.34,z*travel,ly,.115,2.38,.11);
  for(let j=-2;j<=2;j++)k.box(m.dark,rf,j*w*.15,.5*travel,ly+2.36,.07,.10,.67*travel);
  for(let i=0;i<7;i++)k.box(m.dark,rf,0,(.18+.105*i)*travel,ly+2.36,w*.70,.10,.065);
}


// Pullman Jakarta: pool is on the courtyard side of Fit & Spa (level 2);
// rooftop UNA (level 15) is on the north tower in pullman-thamrin.js.
// See operator Fit & Spa / UNA photos, and Esri z19 271180/417717.
export const PULLMAN_COURT = Object.freeze({ x:-396.6,z:996.7,y:4.5,w:25,d:19.6 });
export function buildPullmanCourtyard(ctx,b,m) {
  const k=kit(ctx,b.fid),c=PULLMAN_COURT,f=k.frame(c.x,c.z,.016),y=c.y;
  k.box(m.dark,f,0,0,-.15,c.w,y+.15,c.d);
  k.box(m.paving,f,0,0,y,c.w,.17,c.d);
  poolRim(k,m.stone,f,0,-1.6,y+.17,17.9,11.7,.43,.25);
  k.box(m.water,f,0,-1.6,y+.29,17.1,.08,10.8);
  // Keep a continuous threshold from the south pool edge to Fit & Spa.
  k.box(m.stone,f,-5.25,11.17,-.05,7.47,y+.22,2.71);
  k.box(m.metal,f,-5.25,11.25,y+.17,7.49,.05,2.87);
  for(const u of [-12.27,12.27]){
    k.box(m.metal,f,u,0,y+1.27,.085,.085,19.3);
    for(let j=-3;j<=3;j++)k.box(m.metal,f,u,3.16*j,y+.17,.093,1.1,.095);
  }
  for(const u of [-10.1,-3.7,2.7,9.1])k.box(m.stone,f,u,8.93,y+.17,.17,2.86,.17);
  k.box(m.stone,f,-.5,7.17,y+3.03,20.9,.16,4.45);
  k.box(m.metal,f,-.5,7.17,y+3.19,20.34,.08,3.91);
  for(const u of [-9.9,-7.65,-5.4,-3.15,-.9,1.35,3.6,5.85,8.1]) {
    k.box(m.stone,f,u,6.05,y+.17,.72,.36,1.67);
    k.box(m.dark,f,u,6.63,y+.52,.69,.29,.42);
  }
  for(const u of [-10.83,10.84])planter(ctx,k,m.dark,m.leaf,f,u,-1.25,y+.17,1.20,11.6,.67);
  for(const [u,v] of [[-6,-8.07],[6,-8.07]])planter(ctx,k,m.stone,m.leaf,f,u,v,y+.17,4.25,.66,.62);
  for(const [u,w] of [[-10.6,2.98],[6.08,11.74]]){
    k.box(m.metal,f,u,9.51,y+1.27,w,.085,.085);
    for(const s of [-.49,0,.49])k.box(m.metal,f,u+s*w,9.51,y+.17,.092,1.1,.093);
  }
}

export const MERCURE_ELEV = 19.9;
export const MERCURE_BASIN = [[-286.8,-148.3],[-283.4,-149.4],[-277.0,-150.0],[-274.4,-149.45],[-272.8,-148.3],[-271.9,-146.2],[-272.6,-144.8],[-275.1,-143.5],[-279.4,-143.4],[-282,-144.3],[-285.1,-144],[-287.3,-144.3],[-288,-146.2]];
export function buildMercureSabang(ctx,b,m) {
  const { LMK,FT }=ctx,{rect,ext}=ctx.LK,{fid,ring,scaleR:rScale}=b;
  const rings=ctx.orient(b.r.r.map(ctx.pts2));
  const k=kit(ctx,fid), H=MERCURE_ELEV;
  const ring0=rings[0],inner=rings[1];
  LMK.put(m.dark,ext(rings,-.15,3.9),fid);
  LMK.put(m.stone,ext(rings,3.9,H),fid);
  LMK.put(m.roof,ext(rings,H,H+.22),fid);
  // Main façade glazing is divided into actual bays; courtyard stays pale.
  for(const e of ctx.LK.edges(ring0,4)){
    const f=e.fr, n=Math.floor((e.l-1)/2.29);
    for(let j=1;j<=n;j++)for(let y=4.4;y<H-2.1;y+=2.78){
      const u=j*e.l/(n+1);
      k.box(m.glass,f,u,-.074,y,1.64,1.88,.20);
      k.box(m.metal,f,u,-.177,y,.055,1.86,.09);
    }
  }
  const side=edgeSite(ctx,b,[-1,-.16],.022,10);
  if(side){
    const {fr,s,o,len}=side;
    const w=Math.min(10.8,len*.64);
    k.box(m.glass,fr,0,s*.12,.25,w,3.61,.26);
    glazedCanopy(k,m.metal,m.glass,fr,0,s*2.0,4.36,w+2.4,4.25,s);
    k.box(m.dark,fr,0,s*4.14,4.49,w+2.4,.48,.51);
    k.label(m.letters,fr,0,s*4.45,4.54,'MERCURE',...o,.36);
    k.label(m.letters,fr,len*.19,s*.22,H-1.57,'MERCURE',...o,.75);
    k.box(m.paving,fr,0,s*1.17,-.07,w+1.32,.20,2.4);
    for(const u of [-1,1])planter(ctx,k,m.dark,m.leaf,fr,u*(w*.5+.48),s*.80,.13,1.24,.79,.49);
  }
  // Three low blocks seen on the pale utility roof; no invented solar panels,
  // sky-lounge or swimming on the roof based on nearby commercial seams.
  const eq=k.frame(-284,-126.7,-.21);
  for(const [u,v,w,d] of [[-9,-.1,3.05,2.3],[-4.8,.1,2.9,2.5],[10,-.8,2.5,2.18]])
    k.box(m.metal,eq,u,v,H+.22,w,.74,d);
  if(!inner?.length)return;
  const base=ctx.orient([inner])[0], p=MERCURE_BASIN;
  LMK.put(m.deck,ext([base],.015,.19),fid);
  const cx=p.reduce((s,v)=>s+v[0]/p.length,0),cz=p.reduce((s,v)=>s+v[1]/p.length,0);
  const outer=p.map(([x,z])=>[cx+(x-cx)*1.066,cz+(z-cz)*1.118]);
  LMK.put(m.earth,ext(ctx.orient([outer,p]),.195,.37),fid);
  LMK.put(m.water,ext(ctx.orient([p]),.241,.29),fid);
  const f=k.frame(-280.0,-146.9,-.198);
  for(const u of [-10.8,-7.8,1.7,5.5,9.5]) table(k,m.dark,m.deck,f,u,4.4,.19);
  for(const u of [-11.3,-8.9,5.8,9.2])planter(ctx,k,m.earth,m.leaf,f,u,-4.1,.19,1.4,1.08,.56);
  for(const u of [-8.3,3.7,7.7]) {
    k.box(m.glass,f,u,5.72,.17,2.72,3.31,.16);
    k.box(m.metal,f,u,5.59,3.48,2.94,.18,1.11);
  }
  if(FT[fid])Object.assign(FT[fid],{top:H+2,hTxt:'±20 m · 5–6 plantas',hSrc:'Mercure Jakarta Sabang. Teras Clovia dan kolam melengkung di halaman dalam; tinggi disesuaikan dengan rekaman OSM (17.5–19 m) dan massa foto.'});
}

export const TAMARIN_TERRACE = Object.freeze({x:-90.4,z:460.4,y:6.50,w:9.4,d:22.0});
export function buildTamarin(ctx,b,m) {
  const k=kit(ctx,b.fid),{LMK,FT}=ctx,{ext,gable}=ctx.LK,{fid,ring,scaleR}=b,H=28;
  const shell=scaleR(ring,.991);
  LMK.put(m.stone,ext([shell],-.15,H),fid);
  LMK.put(m.roof,ext([shell],H,H+.13),fid);
  const roof=k.frame(-76.2,437.6,1.573);
  k.box(m.dark,roof,0,0,H+.13,9,1.35,4.55);
  for(const e of ctx.LK.edges(ring,7)){
    const n=Math.max(2,Math.floor(e.l/2.92));
    for(let j=1;j<=n;j++) for(let i=0;i<6;i++){
      const u=(j-.29)/(n+.39)*e.l,y=7.0+i*3.36;
      const t=(j+i*2)%7;
      const mf=t===2||t===5?m.dark:m.red;
      const s=-1;
      k.box(m.dark,e.fr,u,s*.082,y,1.82,1.68,.18);
      k.box(m.glass,e.fr,u,s*.180,y+.12,1.53,1.45,.062);
      for(const a of [-1,1]){
        k.box(mf,e.fr,u+s*a*.88,s*.18,y-.03,.16,1.77,.24);
        k.box(mf,e.fr,u,s*.18,y+(a===-1?-.03:1.57),1.82,.15,.24);
      }
    }
  }
  const a=edgeSite(ctx,b,[.01,-1],.021,6.0);
  if (a) {
    const {fr,s,o,len}=a,w=Math.min(len-1,8.0);
    k.box(m.glass,fr,0,s*.13,.19,w,3.56,.18);
    glazedCanopy(k,m.dark,m.glass,fr,0,s*1.36,3.92,w+.72,3.05,s);
    k.label(m.letters,fr,0,s*2.91,4.17,'TAMARIN',...o,.53);
    k.box(m.paving,fr,0,s*2.42,-.10,w+.6,.17,4.82);
    for(const u of [-1,1])planter(ctx,k,m.dark,m.leaf,fr,u*(w*.52+.61),s*1.4,.07,1.42,.86);
  }
  // Terrace with main / wading pool observed next to the face with red
  // frames, adjacent to the operator-stated 3rd floor restaurant.
  const c=TAMARIN_TERRACE,f=k.frame(c.x,c.z,Math.PI*.50),Y=c.y;
  k.box(m.stone,f,0,0,-.14,c.d,Y+.14,c.w);
  k.box(m.paving,f,0,0,Y,c.d,.15,c.w);
  poolRim(k,m.stone,f,1.15,1.80,Y+.15,11.34,4.70,.30);
  k.box(m.water,f,1.15,1.80,Y+.27,10.75,.057,4.15);
  poolRim(k,m.stone,f,-7.05,1.80,Y+.15,3.76,3.90,.275);
  k.box(m.water,f,-7.05,1.80,Y+.27,3.22,.058,3.37);
  rail(k,m.metal,f,-4.85,1.80,Y+.18,.69,0,.69);
  const walk=k.frame(c.x+4.72,c.z-3.2,Math.PI*.50);
  k.box(m.stone,walk,0,-1.18,Y-.15,8.2,.29,2.94);
  k.box(m.glass,walk,0,-2.56,Y+.14,8.0,2.51,.14);
  const shed=gable(walk,-4.2,4.2,1.22,Y+2.71,Y+3.74,.15);
  LMK.put(m.tile,shed.roof,fid);
  LMK.put(m.stone,shed.ends,fid);
  for(const v of [-8.8,-5.9,-2.4,1.2,4.3,8.5])planter(ctx,k,m.dark,m.leaf,f,v,4.08,Y+.15,1.10,.78,.45);
  if(FT[fid])Object.assign(FT[fid],{top:H+1.48,hTxt:'28 m · 8 plantas',hSrc:'Tamarin Hotel Jakarta · bingkai merah/arang dan teras Harum Manis. Posisi kolam pada podium samping bersifat perkiraan dari foto dan citra udara.'});
}

export function buildHorison(ctx,b,m) {
  const k=kit(ctx,b.fid),{LMK,FT}=ctx,{ext,hollowParapet}=ctx.LK,{fid,ring,scaleR}=b,H=28;
  LMK.put(m.dark,ext([scaleR(ring,.997)],-.14,4.1),fid);
  LMK.put(m.stone,ext([scaleR(ring,.998)],4.1,H-2.65),fid);
  LMK.put(m.blue,ext([scaleR(ring,.992)],H-2.65,H),fid);
  LMK.put(m.roof,ext([scaleR(ring,.968)],H-.35,H+.06),fid);
  LMK.put(m.blue,hollowParapet(scaleR(ring,1.005),H,H+.49,0,.26),fid);
  const edges=ctx.LK.edges(ring,7);
  for(const e of edges) {
    const n=Math.floor(e.l/2.8),d=e.l/(n+1);
    for(let i=1;i<=n;i++)for(let j=0;j<6;j++){
      const y=4.4+j*3.42,u=i*d;
      const tint=(i*3+j*7+(i*j)%3)%4;
      k.box(m.panels[tint],e.fr,u,-.037,y,d-0.025,3.419,.185);
      k.box(m.dark,e.fr,u,-.136,y+.62,.98,1.81,.09);
      k.box(m.glass,e.fr,u,-.196,y+.72,.80,1.59,.055);
      k.box(m.panels[(tint+2)%4],e.fr,u+d*.325,-.14,y+2.37,d*.34,.99,.071);
    }
  }
  const a=edgeSite(ctx,b,[.24,.97],.005,8);
  if(a) {
    const {fr,s,o,len}=a,w=Math.min(9.8,len-1);
    k.label(m.letters,fr,0,s*.105,H-2.09,'ARCADIA',...o,.74);
    k.box(m.glass,fr,0,s*.13,.22,w,3.10,.16);
    glazedCanopy(k,m.dark,m.glass,fr,0,s*1.36,3.39,w+.91,3.09,s);
    k.label(m.letters,fr,0,s*2.98,3.65,'HORISON ARCADIA',...o,.36);
    k.box(m.paving,fr,0,s*1.56,-.02,w+.26,.16,3.49);
    for(const u of [-1,1])planter(ctx,k,m.dark,m.leaf,fr,u*(w*.5+.44),s*1.3,.06,1.21,.85,.54);
  }
  const p=k.frame(b.cx,b.cz,-1.305);
  k.box(m.dark,p,1.48,-.33,H+.07,10.8,1.38,4.3);
  for(const u of [-9,-6.7])k.cyl(m.metal,p,u,2.27,H+.08,.82,.75);
  if(FT[fid]) FT[fid].hSrc='Horison Arcadia, Jl. K.H. Wahid Hasyim 114 · bidang panel biru, signage ARCADIA, lobi dan akses persil.';
}


// Ground surfaces on the plots, not new route nodes. The open threshold
// meets the existing OSM access w895656966 instead of blocking the drive.
export const ALOFT_DRIVE = Object.freeze([[-19,388.5],[-17,315],[-15.8,302.7]]);
export function buildAloft(ctx,b,m) {
  const {LMK,FT}=ctx,{ext,tris,quad}=ctx.LK,{fid,ring,scaleR}=b,k=kit(ctx,fid);
  const H=54.3;
  LMK.put(m.stone,ext([scaleR(ring,.994)],-.15,H),fid);
  LMK.put(m.roof,ext([scaleR(ring,.975)],H,H+.13),fid);
  for(const e of ctx.LK.edges(ring,4.5)){
    const pitch=2.69, n=Math.max(1,Math.floor((e.l-.25)/pitch)), su=1;
    for(let row=0;row<13;row++){
      const Y=8.1+row*3.27;
      for(let u=1;u<=n;u++) {
        const center=(u-.45)*e.l/n;
        const W=(e.l<6.8||n===1)?1.2:1.49;
        k.box(m.dark,e.fr,center,-.065,Y,W+.18,1.75,.19);
        k.box(m.glass,e.fr,center,-.177,Y+.06,W,1.58,.075);
        if((u+row)%4===0)k.box(m.stone,e.fr,center+.22,-.246,Y, .074,1.72,.086);
      }
    }
  }
  // Curved roof canopy falls from sign core toward the east wing. Continuous
  // ruled skin (not repeated vertical roofs) and frame seats carry the span.
  const f=k.frame(-22.45,294.6,.139), L=30.0,W=9.1, N=24;
  const y=(u)=>H+.77+4.30*Math.pow(.50-u/L,2);
  const r=[];
  for(let i=0;i<N;i++){
    const u=-L/2+L*i/N,next=u+L/N;
    r.push(...quad(f.P3(u,-W/2,y(u)),f.P3(next,-W/2,y(next)),f.P3(next,W/2,y(next)),f.P3(u,W/2,y(u))));
    for(const s of [-1,1])r.push(...quad(f.P3(u,s*W/2,y(u)-.23),f.P3(next,s*W/2,y(next)-.23),f.P3(next,s*W/2,y(next)),f.P3(u,s*W/2,y(u))));
  }
  LMK.put(m.metal,tris(r,true),fid);
  for(const u of [-13,-8,-3,2,7,12])for(const s of [-1,1])k.box(m.stone,f,u,s*3.70,H+.13,.18,y(u)-H-.31,.19);
  const e=k.frame(-36.8,301.0,.14);
  k.box(m.dark,e,0,0,H-.34,5.78,2.26,.31);
  k.label(m.letters,e,0,.19,H+.41,'aloft',...e.v,1.34);
  k.label(m.letters,e,0,.19,H-.14,'HOTELS',...e.v,.47);

  const fl=k.frame(-15.84,302.85,.14);
  k.box(m.dark,fl,0,-.08,.08,16.5,6.1,.45);
  k.box(m.glass,fl,0,.235,.29,15.9,5.43,.18);
  for(const s of [-7.89,-5.7,-3.6,-1.2,1.22,3.6,5.7,7.89])k.box(m.metal,fl,s,.38,.34,.12,5.46,.12);
  k.box(m.stone,fl,0,1.69,5.91,16.9,.49,3.94);
  k.box(m.light,fl,0,3.43,5.82,15.83,.072,.081);
  // Splash Pool & Nook outdoor terrace directly above the lobby, supported
  // on the podium. Screened equipment is on the tower roof, not the pool.
  k.box(m.stone,fl,0,3.90,5.92,15.77,.59,7.43);
  k.box(m.deck,fl,0,3.94,6.53,15.56,.11,7.15);
  poolRim(k,m.stone,fl,2.13,4.96,6.66,9.9,3.49,.33,.27);
  k.box(m.water,fl,2.13,4.96,6.81,9.34,.06,2.91);
  for(const u of [-6.2,-3.3])table(k,m.dark,m.deck,fl,u,4.83,6.65);
  for(const u of [-6.5,0,6.5])planter(ctx,k,m.dark,m.leaf,fl,u,7.15,6.65,1.87,.51,.36);
  const a=k.frame(-16.1,308.8,.10);
  k.box(m.paving,a,0,0,-.08,14.4,.22,12.50);
  for(const side of [-1,1]){
    for(const v of [-.1,3.63])planter(ctx,k,m.dark,m.leaf,a,side*6.18,v,.14,1.6,.92,.51);
    k.box(m.dark,a,side*5.34,4.8,.11,.25,1.51,.26);
  }
  if(FT[fid])Object.assign(FT[fid],{top:H+5.2,hTxt:'±56 m · 16 plantas',hSrc:'Aloft Jakarta Wahid Hasyim · atap lengkung, lobi kaca, jalur masuk eksisting dan dek Nook/Splash di podium. Ukuran dek perkiraan.'});
}

export function buildAshleyWahid(ctx,b,m) {
  const {fid,ring,scaleR}=b,k=kit(ctx,fid),{ext}=ctx.LK,{LMK,FT}=ctx,H=32;
  LMK.put(m.stone,ext([scaleR(ring,.994)],-.12,5.20),fid);
  LMK.put(m.glass,ext([scaleR(ring,.970)],5.0,H-.8),fid);
  // Keep the sawtooth plan carried by the actual OSM outline. These strips
  // are brise-soleil and spandrels, not walkable balconies stamped in rows.
  for(let y=5.2;y<H-.9;y+=3.2){
    LMK.put(m.dark,ext([scaleR(ring,.995)],y,y+.89),fid);
    LMK.put(m.stone,ext([scaleR(ring,1.006)],y+.89,y+1.07),fid);
  }
  LMK.put(m.stone,ext([scaleR(ring,1.002)],H-.91,H+.34),fid);
  LMK.put(m.roof,ext([scaleR(ring,.953)],H+.35,H+.44),fid);
  const a=edgeSite(ctx,b,[.13,-.98],0,6);
  if(a) {
    const {fr,len,s,o}=a,w=Math.min(len+1.8,8.6);
    k.box(m.stone,fr,0,s*.38,.06,w+2.58,5.16,.51);
    k.box(m.glass,fr,0,s*.66,.20,w,4.75,.19);
    for (const e of [-1,1]){
      const u=e*(w*.46);
      k.box(m.stone,fr,u,s*1.40,.14,.54,5.04,.71);
      k.box(m.deck,fr,e*.24,s*.81,1.10,.12,2.53,.12);
    }
    k.box(m.stone,fr,0,s*1.7,5.13,w+1.83,.48,3.53);
    k.box(m.light,fr,0,s*3.43,5.075,w+.95,.072,.074);
    k.label(m.dark,fr,0,s*3.50,5.33,'ASHLEY',...o,.51);
    k.box(m.paving,fr,0,s*2.02,-.04,w+1.31,.19,4.65);
    for(const e of [-1,1])planter(ctx,k,m.dark,m.leaf,fr,e*(w*.52+.33),s*2.2,.16,.88,.71,.48);
  }
  const f=k.frame(b.cx,b.cz,.11);
  for (const u of [-2.85,2.85])k.box(m.metal,f,u,1.50,H+.44,2.26,1.56,3.24);
  if(FT[fid])FT[fid].hSrc='Ashley Wahid Hasyim No. 73–75 · pintu kaca berpegangan kayu dan portal batu terang berdasarkan foto operator. Tapak sisi-sisi berundak tidak disamakan dengan balkon.';
}

export function buildAkmani(ctx,b,m) {
  const {fid,ring,scaleR}=b,{ext}=ctx.LK,{LMK,FT}=ctx,k=kit(ctx,fid),H=35;
  LMK.put(m.stone,ext([scaleR(ring,.998)],-.15,3.7),fid);
  LMK.put(m.glass,ext([scaleR(ring,.981)],3.7,8.31),fid);
  LMK.put(m.dark,ext([scaleR(ring,.989)],8.29,8.74),fid);
  const f=k.frame(-206.6,431.8,.136);
  const span=20.2, depth=32.9;
  k.box(m.roof,f,0,0,8.75,span+2.60,.16,depth+3.20);
  // TWS & Partners: solid lower box + exposed pool/bar slot + dark twin
  // front face of the guestroom box. No lounge/pool stamped on the roof.
  for (const u of [-7.3,0,7.3])for(const v of [-10,10])
    k.box(m.stone,f,u,v,8.91,1.23,3.30,1.16);
  k.box(m.glass,f,0,1.7,8.91,span-1.38,3.21,depth-10.3);
  k.box(m.dark,f,0,1.1,12.21,span,.34,depth);
  for (const s of [-1,1]){
    k.box(m.glass,f,s*5.39,1.1,12.56,9.36,H-12.56,depth-1.18);
    k.box(m.dark,f,s*5.41,1.1,H-.42,9.53,.54,depth-1.04);
    for(let j=-4;j<=4;j++){
      k.box(m.dark,f,s*5.36+j*1.01,-15.07,12.56,.37,H-12.57,.47);
      k.box(m.metal,f,s*5.36+j*1.01+.26,-15.35,12.56,.072,H-12.61,.087);
    }
    for(const x of [-1,1]) for(let j=-7;j<=7;j++)
      k.box(m.dark,f,s*5.39+x*4.77,j*2.11+1.13,12.56,.19,H-12.57,.21);
  }
  k.box(m.glass,f,0,1.12,12.56,1.63,H-13.12,depth-1.42);
  for(let y=13.0;y<34.8;y+=3.61)k.box(m.metal,f,0,-14.84,y,1.69,.31,.23);
  k.box(m.roof,f,0,1.1,H+.12,span+.15,.14,depth-1.04);
  k.box(m.metal,f,3.6,4.4,H+.28,4.8,1.20,5.36);
  poolRim(k,m.stone,f,-4.2,-9.4,8.92,10.40,5.80,.40,.25);
  k.box(m.water,f,-4.2,-9.4,9.04,9.69,.065,5.14);
  for(const u of [-7.9,-5.9,-3.9,-1.9])k.box(m.stone,f,u,-13.26,8.91,.67,.37,1.44);

  const e=edgeSite(ctx,b,[.14,-.98],0,15);
  if(e){
    const {fr,s,o,len}=e;const U=fr.u[0]>0?1:-1;
    // A separate entrance portal wraps a slatted dropoff canopy. Landscaping
    // sits on the entry island; keep the first bay clear for cars + pedestrians.
    k.box(m.glass,fr,1.31,s*.2,.18,len*.66,5.27,.25);
    for(let u=-len*.27;u<=len*.34;u+=2.02)k.box(m.dark,fr,u,s*.35,.21,.11,5.33,.11);
    glazedCanopy(k,m.dark,m.glass,fr,U*3.46,s*3.17,5.79,14.2,6.59,s);
    k.box(m.stone,fr,U*9.47,s*3.17,.01,1.12,5.79,6.62);
    k.label(m.letters,fr,U*3.46,s*6.60,5.92,'AKMANI',...o,.72);
    k.box(m.paving,fr,0,s*4.3,-.08,len*.95,.16,9.1);
    planter(ctx,k,m.dark,m.leaf,fr,U*7.10,s*7.64,.09,6.30,2.10,.49);
    k.box(m.metal,fr,U*6.2,s*7.7,.58,.08,5.17,.08);
    k.box(m.red,fr,U*5.69,s*7.7,4.78,1.05,.47,.065);
    k.box(m.stone,fr,U*5.69,s*7.7,4.31,1.05,.46,.065);
  }
  if(FT[fid])FT[fid].hSrc='Akmani · pidangan bawah batu, portal berbilah, kolam di dek antar massa, dan dua bidang kaca vertikal gelap mengikuti desain TWS & Partners.';
}

export function buildOria(ctx,tower,annex,m) {
  const {LMK,FT}=ctx,{ext,tris,quad}=ctx.LK,k=kit(ctx,tower.fid);
  // Only the two known OSM parts (35m tower and 11m annex). No second
  // generator/rooftop pool; distinct terrace availability is not established.
  const H=35;
  LMK.put(m.glass,ext([tower.ring],-.08,H-.22),tower.fid);
  LMK.put(m.roof,ext([tower.scaleR(tower.ring,.966)],H-.23,H+.14),tower.fid);
  const ka=kit(ctx,annex.fid);
  LMK.put(m.glass,ext([annex.ring],-.10,10.98),annex.fid);
  LMK.put(m.roof,ext([annex.scaleR(annex.ring,.978)],10.98,11.20),annex.fid);
  for(const [b,B,y0,y1] of [[tower,k,4.9,H],[annex,ka,2.9,11.0]]){
    for(const e of ctx.LK.edges(b.ring,1.5)){
      for(let y=y0;y<y1-.16;y+=3.55)B.box(m.metal,e.fr,e.l/2,-.085,y,e.l,.34,.30);
      for(let u=.65;u<e.l-.24;u+=1.66)B.box(m.dark,e.fr,u,-.20,y0,.078,y1-y0,.055);
    }
  }
  const a=edgeSite(ctx,tower,[.14,-.98],0,6);
  if(a) {
    const {fr,s,o}=a;
    const E=fr.u[0]>0?1:-1, end=E*1.42;
    const bulge=(y)=>.22+1.67*Math.sin(Math.PI*y/H);
    const pts=[];
    for(let y=0;y<H-.01;y+=.875){
      const z=Math.min(H,y+.875),q=bulge(y),w=bulge(z);
      for(const [u0,u1] of [[end-2.8,end-.67],[end+.67,end+2.8]])pts.push(...quad(
        fr.P3(u0,s*q,y),fr.P3(u1,s*q,y),fr.P3(u1,s*w,z),fr.P3(u0,s*w,z)));
    }
    LMK.put(m.silver,tris(pts,true),tower.fid);
    const side=edgeSite(ctx,annex,[.14,-.98],0,5.0);
    if(side){
      const {fr:aF,s:aS,o:oS,len:aLen}=side;
      const aw=Math.min(10.3,aLen+.84);
      ka.box(m.dark,aF,0,aS*.03,0,aw,4.36,.23);
      ka.box(m.glass,aF,0,aS*.19,.18,aw-.32,3.65,.13);
      glazedCanopy(ka,m.metal,m.glass,aF,0,aS*2.55,4.54,aw+1.25,5.38,aS);
      ka.label(m.letters,aF,0,aS*5.29,4.84,'ORIA HOTEL',...oS,.49);
      ka.box(m.paving,aF,0,aS*3.24,-.06,aw+1.25,.19,6.83);
      for(const x of [-1,1])planter(ctx,ka,m.dark,m.leaf,aF,x*(aw*.50+.50),aS*3.91,.13,1.38,.74,.49);
    }
  }
  if(FT[tower.fid]) FT[tower.fid].hSrc='Oria Hotel · menara 35 m dan aneks 11 m dari building:part OSM, fasad lengkung dan kanopi kaca sesuai foto. Tidak menempatkan kolam di atap tanpa bukti lokasi.';
}


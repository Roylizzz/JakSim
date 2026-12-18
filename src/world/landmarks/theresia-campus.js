import * as THREE from 'three';
import { PLINTH_EMBED_Y, strutBetween } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { put3DText } from './text-3d.js';

// See docs/research/theresia.md. The OSM addresses of individual wings can point
// to Lombok; they must not be confused with the school's published addresses.
export const THERESIA_CURATION = {
  w485813982: { n: 'Gereja Katolik Santa Theresia Menteng', t:'church', own:true, st:3, h:26.7, lv:1, note:'Cagar budaya DKI 400/2025. Atap silang, jendela mawar dan puncak ramping. Tinggi perkiraan.' },
  w486500801: { n:'TK Santa Theresia', t:'kindergarten', own:true, st:3, h:13.7, lv:3, note:'OSM TK Santa Theresia. Sayap H. Agus Salim dan Lombok; tinggi atap perkiraan.' },
  w486500803: { n:'SD Santa Theresia · Gedung A', t:'school', own:true, st:3, h:13.7, lv:3, note:'OSM Gedung A. Sayap bertekuk mengitari lapangan. Tiga tingkat menurut sekolah; tinggi perkiraan.' },
  w127338668: { n:'SD Santa Theresia · Gedung B', t:'school', own:true, st:3, h:14.2, lv:3, note:'OSM Gedung B. Galeri tiga tingkat mengikuti taman; tinggi perkiraan.' },
  w492263530: { n:'Santa Theresia · Sayap Jl. Gereja Theresia', t:'school', own:true, st:3, h:14.6, lv:3, note:'Sayap panjang sejajar jalan. Galeri tiga tingkat, lis hijau dan atap genteng menurut foto kampus. Tinggi perkiraan.' },
  w127338681: { n:'Santa Theresia · Sayap timur', t:'school', own:true, st:3, h:12.4, lv:3, note:'Sayap melintang, atap logam terang dengan ventilasi. Tinggi perkiraan.' },
  w486500807: { n:'Santa Theresia · Gedung parkir dan lapangan futsal', t:'parking', own:true, st:3, h:17.5, lv:5, note:'Empat tingkat parkir dan lapangan di lantai lima menurut sekolah. Perluasan sisi timur dan tinggi perkiraan dari citra.' },
  w486500808: { n:'Santa Theresia · Sayap Lombok', t:'school', own:true, st:3, h:12.9, lv:3, note:'Massa beratap abu terang di sisi Lombok. Bentuk, tingkat dan tinggi perkiraan.' },
  w486500802: { n:'Santa Theresia · Sayap tengah', t:'school', own:true, st:3, h:10.8, note:'Atap pipih di antara dua sayap. Fungsi rinci dan tinggi belum terukur.' },
  w127339335: { n:'Bangunan sisi H. Agus Salim', t:'building', own:true, st:3, h:12.9, note:'Bangunan beratap genteng di selatan gereja. Pemilik dan jumlah lantai belum terverifikasi.' },
  w127338666: { n:'Paviliun beratap genteng', t:'building', own:true, st:3, h:9.6, note:'Tapak bersudut di antara sekolah dan gereja. Tinggi perkiraan, fungsi belum dipastikan.' },
  w127339337: { n:'Paviliun sisi Gereja Theresia', t:'building', own:true, st:3, h:9.8, note:'Atap perisai dekat gereja. Tinggi perkiraan, fungsi belum dipastikan.' },
};

// For the bent wings, each pair of opposing eaves terminates on the same
// ridge, including at the bends. No centroid scaling: that crosses the
// courtyard and moves roof tiers completely off the wall. Nearest-node
// binding is invariant under ring rotation/reversal between the two atlases.
const RIDGES = {
  w486500801:[[-211.5,699.7],[-239.5,699.6],[-239.5,736.5],[-156.5,751]],
  w486500803:[[-182.3,732],[-181.8,702],[-145,702.7],[-121,732.8],[-137,751]],
  w127338668:[[-236.4,684.5],[-236.4,651.1],[-196.3,651.9],[-164.7,621]],
  w492263530:[[-155.3,637.6],[-106.2,687.8]],
  w127339335:[[-237,616],[-237,630.5]],
  w127338666:[[-213,626],[-210.8,631.5]],
  w127339337:[[-189.5,609]],
};
const GALLERY = new Set(['w486500801','w486500803','w127338668','w492263530']);
const sq = (p,q) => (p[0]-q[0])**2+(p[1]-q[1])**2;
export function roofPlan(id, ring) {
  const spine = RIDGES[id];
  if (!spine) return null;
  const nodes=ring.map(p=>spine.reduce((a,b)=>sq(p,a)<sq(p,b)?a:b));
  const tris=[];
  for(let i=0;i<ring.length;i++){
    const j=(i+1)%ring.length;
    tris.push([ring[i],ring[j],nodes[j]]);
    if(nodes[i]!==nodes[j]) tris.push([ring[i],nodes[j],nodes[i]]);
  }
  return {spine,tris};
}

export function buildTheresia(ctx,m) {
  const {LMK,LK,FT,addDet}=ctx;
  const {frame,box,cyl,ext,edges,offR,safeInset,tris,rect,hollowParapet}=LK;
  const {ivory,white,arch,green,glass,tile,red,slate,steel,dark,paving,sand,grass,blue,teal,clay}=m;
  const audit={roofs:[],courts:[],trees:[],beds:[],plots:[],extensions:[]};
  // Thin angled returns and open roof sheets are not closed solids: an
  // axis-aligned volume test overstates embeds on the 45-degree street.
  const put=(fid,mat,g,role)=>{if(g) LMK.put(mat,g,fid,role?{role,allowEmbed:true}:undefined);};
  const B=(fid,mat,f,...args)=>put(fid,mat,box(f,...args),
    Math.min(...args.slice(3))<=.35?'trim':undefined);
  const E=(fid,mat,r,y,t)=>put(fid,mat,ext([r],y,t));
  const bar=(fid,mat,a,b,w,h=w)=>put(fid,mat,strutBetween(a,b,w,h),'trim');
  const rim=(fid,mat,r,y,t,width)=>put(fid,mat,hollowParapet(r,y,t,0,width));
  function landscaped(fid,x,z,w,d,a=0) {
    const f=frame(x,z,a);
    if(ctx.roadIntel?.findGroundRoadAtFootprint(x,z,...f.u,w/2,d/2,.18,true))return;
    B(fid,paving,f,0,0,PLINTH_EMBED_Y,w,.48-PLINTH_EMBED_Y,d);
    B(fid,grass,f,0,0,.48,w-.24,.10,d-.24);
    audit.beds.push(rect(f,-w/2,w/2,-d/2,d/2));
    const shrubs=globalThis.window && (window.__EXTRA_SHRUBS ||= []);
    const n=Math.floor(w/.91);
    for(let i=0;i<n;i++) {
      const [px,pz]=f.P((i-(n-1)/2)*.91,0);
      shrubs?.push([px,.58,pz,i*.6,.8,.64,.75,i%6===1?.42:.21,.45,.18,'shrubPucuk']);
    }
  }
  function tree(x,z,sp,sc){
    if(ctx.roadIntel?.findGroundRoadAtFootprint(x,z,1,0,1,1,.5,true)) return;
    const t=[x,z,sp,sc,1.1,2];
    (ctx.state.EXTRA_TREES ||= []).push(t);audit.trees.push(t);
  }
  function reserve(x,z,w,d,a=0) {
    registerParcelExclusion(ctx,x,z,w/2,d/2,a,'theresia');
    audit.plots.push([x,z,w,d,a]);
  }
  function tiledRoof(fid,id,ring,y,t) {
    const base=offR(ring,.29);
    const {spine,tris:facets}=roofPlan(id,base);
    const P=p=>[p[0],spine.includes(p)?t:y,p[1]];
    E(fid,green,base,y-.18,y);
    put(fid,tile,tris(facets.flat().map(P)),'roof');
    for(let i=1;i<spine.length;i++) bar(fid,red,P(spine[i-1]),P(spine[i]),.26,.18);
    // Hip and valley caps at real bends only, not random parallel boxes.
    for(const [a,b,c] of facets) if(!spine.includes(b)) {
      const angle=Math.hypot(b[0]-c[0],b[1]-c[1]);
      if(angle>3) bar(fid,tile,P(b),P(c),.14);
    }
    audit.roofs.push({id,base,spine,facets});
  }
  function gallery(b,id) {
    const {ring,fid}=b, rec=THERESIA_CURATION[id], main=GALLERY.has(id);
    const n=rec.lv??(id==='w127339335'?3:2);
    const eave=rec.h-(id==='w492263530'?3.95:3.15);
    const step=(eave-.61)/n;
    E(fid,slate,ring,PLINTH_EMBED_Y,.43);
    const windows=safeInset(ring,.61);
    const sill=safeInset(ring,.15);
    for(let i=0;i<n;i++){
      const y=.43+i*step;
      E(fid,main&&i===0?ivory:white,ring,y,y+.43);
      E(fid,main?ivory:sand,sill,y+.43,y+1.1);
      E(fid,white,sill,y+step-.35,y+step);
      if(i>0&&main)E(fid,green,ring,y+1.1,y+1.2);
      E(fid,glass,windows,y+(i>0&&main?1.2:1.1),y+step-.35);
    }
    for(const e of edges(ring,2.5)){
      const count=Math.max(1,Math.round(e.l/(main?4.1:3.6))),w=e.l/count;
      for(let k=0;k<count;k++){
        const s=(k+.5)*w;
        B(fid,main&&id!=='w486500803'?arch:ivory,e.fr,k*w+.61,.072,.62,.34,eave-.89,.57);
        for (let j=0;j<n;j++){
          const start=j>0&&main?1.2:1.1;
          B(fid,white,e.fr,s+.1,.465,.43+j*step+start,.115,step-start-.35,.46);
        }
        if(id==='w486500803' && k%2===0 && e.l>18)
          B(fid,red,e.fr,k*w+1.22,.032,step+.74,.69,2*step-.87,.33);
      }
    }
    tiledRoof(fid,id,ring,eave,rec.h);
  }

  // Roofed eastern halls: precise sidewalls; the light seam roof on Lombok
  // and the darker metal shed beside it do not share a tile hip or pitch.
  function hall({ring,fid},id){
    const parking=id==='w486500807', center=id==='w486500802';
    const t=THERESIA_CURATION[id].h, y=parking?13.48:center?t-.6:t-1.22;
    const n=parking?4:3;
    E(fid,slate,ring,PLINTH_EMBED_Y,.37);
    const windows=safeInset(ring,.57);
    for(let i=0;i<n;i++) {
      const step=(y-.53)/n, k=.37+i*step;
      E(fid,i===0?sand:white,ring,k,k+1.22);
      if(!parking) E(fid,ivory,safeInset(ring,.21),k+step-.48,k+step);
      E(fid,parking?dark:glass,windows,k+1.22,k+step-(parking?0:.48));
    }
    for(const e of edges(ring,4)){
      const n=Math.ceil(e.l/4.5);
      for(let k=0;k<n;k++) B(fid,arch,e.fr,k*e.l/n+.45,.08,.52,.34,y-.78,.56);
    }
    E(fid,parking?slate:ivory,offR(ring,.19),y-.16,y+.06);
    if(center){
      rim(fid,white,ring,y+.05,t,.27);
      const f=frame(-195.8,716.3,.022);
      B(fid,steel,f,-2,12,y+.06,2.7,.52,6);
      B(fid,white,f,3,-12,y+.06,3,.36,9);
      return;
    }
    const e=edges(ring).sort((a,b)=>b.l-a.l)[0];
    const a=Math.atan2(e.t[1],e.t[0]), x=ring.reduce((s,p)=>s+p[0],0)/4, z=ring.reduce((s,p)=>s+p[1],0)/4;
    const f=frame(x,z,a), l=e.l/2-.3, d=edges(ring).sort((a,b)=>a.l-b.l)[0].l/2-.34;
    const top=parking?14.24:t;
    const g=LK.gable(f,-l,l,d,y+.06,top,.18);
    put(fid,parking?slate:steel,g.roof,'roof');
    put(fid,white,g.ends,'gable');
    for(let u=-l+2;u<l-1;u+=4.5) for(const side of [-1,1])
      bar(fid,parking?dark:white,f.P3(u,side*d,y+.08),f.P3(u,0,top+.06),.085,.055);
    if(id==='w127338681') for(const u of [-11,-4,3,10]) {
      B(fid,slate,f,u,0,top-.18,1.1,.38,.86);
      B(fid,steel,f,u,0,top+.2,1.26,.12,1);
    }
  }

  function court(fid,f,l,w,y,kind){
    const football=kind==='futsal',small=kind==='badminton';
    const fill=teal;
    const H=l/2,W=w/2;
    const rim=(mat,u,v,a,b,level=.04)=>B(fid,mat,f,u,v,y+level,a,.025,b);
    B(fid,fill,f,0,0,y-.095,l+.38,.11,w+.38);
    audit.courts.push({fid,kind,ring:rect(f,-H-.19,H+.19,-W-.19,W+.19),y});
    const circle=(u,r,mat,dy,from=0,to=2*Math.PI)=>{
      const ring=Array.from({length:25},(_,i)=>{
        const a=from+(to-from)*i/24;
        return f.P(u+r*Math.cos(a),r*Math.sin(a));
      });
      if(mat)E(fid,mat,ring,y+dy,y+dy+.021);
      else for(let k=1;k<ring.length;k++) {
        const [x,z]=ring[k-1],[X,Z]=ring[k];
        bar(fid,white,[x,y+dy,z],[X,y+dy,Z],.094,.032);
      }
    };
    for(const side of [-1,1]){
      rim(white,side*H,0,.11,w,.09);
      rim(white,0,side*W,l,.11,.09);
      if(small){
        rim(white,side*l*.16,0,.085,w);
        rim(white,side*l*.465,0,.085,w);
      }else if(football){
        rim(white,side*(H-5),0,.1,10);
        rim(white,0,side*(W-.08),l,.07);
        for(const sign of [-1,1]){
          rim(white,side*(H-2.5),5*sign,5,.1);
          B(fid,white,f,side*H,sign*1.5,y+.07,.11,1.95,.11);
        }
        B(fid,white,f,side*H,0,y+2.02,.11,.11,3.1);
      }else{
        const r=Math.min(W-.44,l*.21),u=side*H;
        const start=side===1?Math.PI/2:-Math.PI/2;
        circle(u,r,blue,.05,start,start+Math.PI);
        circle(u,r,null,.084,start,start+Math.PI);
        rim(clay,side*(H-r*.34),0,r*.63,Math.min(4.1,W),.095);
        const stand=side*(H+.61);
        B(fid,white,f,stand,0,y,.13,3.17,.16);
        B(fid,white,f,side*(H+.07),0,y+3.11,1.35,.1,.13);
        B(fid,white,f,side*(H-.57),0,y+2.85,.09,.91,1.66);
        B(fid,red,f,side*(H-.8),0,y+3.04,.49,.085,.47);
      }
    }
    rim(white,0,0,.1,w,.12);
    if(small)rim(white,0,0,l,.09,.08);
    if(!small){
      circle(0,football?2.8:1.65,football?null:blue,.044);
      if(!football)circle(0,1.65,null,.094);
    }
  }

  // The open fifth-level court adjoins the dark metal shed, on its SE side.
  // Tie it to the same parking owner for picking and structural response.
  function rooftop(fid) {
    const f=frame(-67.4,751.2,-.796),l=21,w=14.1;
    const r=rect(f,-l,l,-w,w);
    reserve(f.cx,f.cz,2*l,2*w,f.a);
    audit.extensions.push(r);
    (ctx.CUSTOM_NO_TREE_RECTS||=[]).push([-82,-51,741,763],[-77,-62,760,777],[-60,-45,732,748]);
    E(fid,dark,safeInset(r,1.1),PLINTH_EMBED_Y,0);
    for(let i=0;i<=4;i++){
      const y=i*3.27;
      E(fid,i===4?slate:white,r,y,y+.53);
      if(i!==4){rim(fid,ivory,r,y+.53,y+1.11,.2);E(fid,dark,safeInset(r,1.1),y+.53,y+3.27);}
    }
    for(const e of edges(r)){
      const n=Math.ceil(e.l/5);
      for(let i=0;i<n;i++)B(fid,white,e.fr,.46+e.l*i/n,.10,.17,.34,13.34,.49);
      for(let i=0;i<n;i++)B(fid,slate,e.fr,i*e.l/n,.09,14.46,.09,2.96,.09);
      B(fid,slate,e.fr,e.l/2,.09,17.42,e.l,.08,.09);
    }
    rim(fid,white,r,13.61,14.46,.27);
    court(fid,f,35.2,20.4,13.68,'futsal');
  }

  function courts(fid) {
    reserve(-168,677.8,40,36.2);
    (ctx.CUSTOM_NO_TREE_RECTS||=[]).push([-182.3,-146.4,660,693.4]);
    const f=frame(-165,677.9,.024);
    B(fid,red,f,0,0,PLINTH_EMBED_Y,37,.40,34.7);
    B(fid,paving,f,0,0,.245,34.9,.069,33.1);
    court(fid,frame(-173,677.7,-1.547),26.35,14,.39,'basket');
    court(fid,frame(-157,677.9,-1.547),17.4,9.8,.39,'badminton');
    for(let i=0;i<3;i++)B(fid,i===2?red:sand,f,-17.2-i*.68,0,.318,.67,.35+i*.36,19);
    for(const s of [-1,1]) landscaped(fid,-133+s*6.6,673+s*6.6,10.6,1.33,.79);
    // Existing west garden remains planted, rather than extending the court.
    const garden=frame(-209.2,677.1,0);
    B(fid,grass,garden,0,0,PLINTH_EMBED_Y,38,.38,32);
    B(fid,paving,garden,0,0,.23,2,.045,31.5);
    for(const s of [-1,1])B(fid,paving,garden,s*10,-2,.23,18,.045,1.7);
    for(const [x,z,s,h] of [[-223,666,1,.86],[-215,668,0,.76],[-218,687,0,.75],[-201,667,1,.77],[-195,675,0,.8],[-201,687,0,.92],[-143,670,1,.54],[-133,680,1,.62],[-123,690,0,.66]]) tree(x,z,s,h);
  }
  function south(fid){
    reserve(-154.5,726.2,41,30);
    (ctx.CUSTOM_NO_TREE_RECTS||=[]).push([-174,-148,717,735]);
    const f=frame(-160,726.6,0);
    B(fid,paving,f,0,0,PLINTH_EMBED_Y,30.8,.47,20.2);
    court(fid,f,24.75,12.05,.4,'basket');
    landscaped(fid,-163,710.9,20,1.8);
    landscaped(fid,-170,739.4,11,1.35,.17);
    for(const [x,z] of [[-141,723],[-138,731],[-148,739],[-166,713]])tree(x,z,1,.64);
    const g=frame(-219.5,718.9,.019);
    B(fid,paving,g,0,0,PLINTH_EMBED_Y,29.35,.41,22.4);
    B(fid,grass,g,0,0,.26,24,.052,17.6);
    for(const [x,z] of [[-229,714],[-220,721],[-211,716],[-227,725]])tree(x,z,0,.66);
    for(const s of [-1,1]){
      B(fid,ivory,g,0,s*9.8,3.1,28,.24,2.05);
      for(const u of [-13,-8,-3,2,7,12])B(fid,white,g,u,s*9.8,.25,.21,2.88,.21);
    }
  }

  function church({fid,ring}){
    const f=frame(-231.5,572,Math.atan2(.925,.38)), y=6.95, top=16.4;
    const arm=frame(...f.P(21.18,0),f.a+Math.PI/2);
    E(fid,slate,ring,PLINTH_EMBED_Y,.71);
    E(fid,ivory,ring,.71,y+.03);
    // Both steep gables meet at the same ridge. Set the arm pitch to the
    // transept width, not to the bounding box of the entire building.
    for (const [g,u0,u1,w] of [[f,0,30.24,7.65],[arm,-10.22,11.88,9.25]]) {
      const roof=LK.gable(g,u0,u1,w,y,top,.28);
      put(fid,tile,roof.roof,'roof');put(fid,ivory,roof.ends,'gable');
      bar(fid,red,g.P3(u0-.3,0,top+.04),g.P3(u1+.28,0,top+.04),.23);
      for(const u of [u0-.27,u1+.29])for(const s of [-1,1])
        bar(fid,white,g.P3(u,s*(w+.28),y-.36),g.P3(u,0,top+.09),.31,.4);
    }
    const apse=ring.filter(([x,z])=>(x+231.5)*.38+(z-572)*.925>30);
    const cap=[];
    for(let i=1;i<apse.length;i++){
      const [x,z]=apse[i-1],[X,Z]=apse[i];
      if(Math.hypot(x-X,z-Z)<8)cap.push([x,y+.08,z],[X,y+.08,Z],f.P3(28.5,.8,11.32));
    }
    put(fid,red,tris(cap),'roof');
    // Front rose with a deep rim, fine spokes, louvres and a covered entry.
    const disc=(u,mat,r)=>{
      const a=f.P3(u,0,7.92);
      put(fid,mat,new THREE.CylinderGeometry(r,r,.094,32).rotateZ(-Math.PI/2).rotateY(-f.a).translate(...a));
    };
    disc(-.19,white,2.05);disc(-.285,dark,1.85);disc(-.38,glass,1.73);
    for(let k=0;k<12;k++){
      const a=k*Math.PI/6;
      bar(fid,white,f.P3(-.42,0,7.92),f.P3(-.42,1.81*Math.sin(a),7.92+1.81*Math.cos(a)),.07);
    }
    disc(-.5,white,.38);disc(-.57,dark,.28);
    for(const s of [-1,0,1]){
      B(fid,dark,f,-.10,s*2.54,.3,.23,4.05,1.94);
      B(fid,slate,f,-.064,s*2.54,4.63,.34,.61,1.78);
    }
    B(fid,paving,f,-1.33,0,PLINTH_EMBED_Y+.08,3.2,.4,9.46);
    B(fid,ivory,f,-1.26,0,4.24,3.22,.25,9.04);
    for(const v of [-4.29,-1.27,1.27,4.29])B(fid,white,f,-2.39,v,.32,.29,3.92,.36);
    for(const e of edges(ring,9)){
      if(Math.hypot((e.a[0]+e.b[0])/2+231.5,(e.a[1]+e.b[1])/2-572)<3)continue;
      const n=Math.floor(e.l/2.83);
      for(let i=0;i<n;i++){
        const s=(i+.5)*e.l/n;
        B(fid,glass,e.fr,s,-.031,1.46,1.31,3.92,.14);
        B(fid,white,e.fr,s,-.143,1.54,.10,3.77,.215);
        B(fid,white,e.fr,s,-.192,4.67,1.47,.13,.235);
      }
    }
    const u=1.29;
    B(fid,white,f,u,0,14.35,1.95,4.25,1.99);
    B(fid,dark,f,u,0,18.6,1.65,1.2,1.63);
    for(const x of [-.87,.87])for(const z of [-.87,.87])B(fid,ivory,f,u+x,z,18.45,.21,1.41,.21);
    for(const ry of [16.8,17.23,17.66,18.09,18.46,19.8])B(fid,white,f,u,0,ry,2.15,.108,2.16);
    B(fid,slate,f,u,0,19.85,3.21,.21,3.24);
    put(fid,dark,new THREE.ConeGeometry(1.84,5.64,4).rotateY(Math.PI/4-f.a).translate(...f.P3(u,0,22.86)));
    B(fid,dark,f,u,0,25.53,.094,1.17,.094);
    B(fid,dark,f,u,0,26.26,.11,.096,.73);
    // Keep the mapped drive unobstructed. Landscape only the planted wedge.
    landscaped(fid,-225.3,552.2,12.4,1.73,.36);
    landscaped(fid,-245,557,8.7,1.63,-.89);
    for(const [x,z] of [[-239,555],[-228,547],[-216,552],[-213,561],[-206,567],[-198,580],[-252,585],[-248,601]])tree(x,z,0,.8);
    const sign=frame(-229,547.5,.175);
    B(fid,ivory,sign,0,0,PLINTH_EMBED_Y,12.9,1.91,.5);
    const [x,z]=sign.P(0,-.28);
    put3DText(LMK,dark,'GEREJA SANTA THERESIA',x,1.14,z,-sign.v[0],-sign.v[1],.37,.064,fid,.066,.085);
  }

  for(const [id,spec] of Object.entries(THERESIA_CURATION)) addDet(id,b=>{
    if(id==='w485813982')church(b);
    else if(RIDGES[id])gallery(b,id);
    else if(id==='w486500808'||id==='w127338681'||id==='w486500802'||id==='w486500807') hall(b,id);
    if(id==='w486500807')rooftop(b.fid);
    if(id==='w492263530')courts(b.fid);
    if(id==='w486500803')south(b.fid);
    if(FT?.[b.fid]){
      const feat=FT[b.fid];
      feat.hSrc=spec.note;feat.top=spec.h;
      if(id!=='w485813982'&&spec.t!=='building') feat.compoundLabel='Campus Santa Theresia';
      if(spec.t==='building') feat.compoundLabel='Alrededor de la iglesia Santa Theresia';
    }
  });
  return audit;
}


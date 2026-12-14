import { PLINTH_EMBED_Y, strutBetween } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { placeGunawarmanContext } from './gunawarman-context-detail.js';
import { put3DText } from './text-3d.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';
import { GUNAWARMAN_SOUTH_CURATION as lots } from './gunawarman-south-plan.js';

// Each target is the *outer* edge of Gunawarman's public walk, not a guessed
// cardinal face. +v points from the door to the road. On the bend a short
// transition trapezoid absorbs the difference between wall and road axes.
export function buildGunawarmanSouth(ctx, m) {
  const { LK, LMK, addDet } = ctx;
  const { frame, edges, ext, box, cyl, safeInset, safeRoofBox, hollowParapet, polyLimasan } = LK;
  const plants = [];
  // host        sidewalk x,z       section          wall      roof      court
  for (const [id,x,z,kind,finish,top,court] of [
    ['w528351527',-2209.46,5704.44, 'loggia',     'sand',    'clay',  'park'],
    ['w528351539',-2198.94,5715.14, 'porch',      'stone',   'slate', 'walk'],
    ['w528351514',-2199.40,5778.25, 'screen',     'brick',   'deck',  'walk'],
    ['w528351518',-2209.60,5791.75, 'exquise',    'cream',    'deck',  'park'],
    ['w528351511',-2199.40,5791.25, 'porch',      'cream',   'clay',  'walk'],
    ['w528332226',-2209.63,5814.53, 'loft',       'brick',   'deck',  'park'],
    ['w528332257',-2199.66,5822.27, 'awning',     'cream',   'deck',  'walk'],
    ['w528332228',-2210.30,5837.26, 'loggia',     'sand',    'slate', 'park'],
    ['w528332261',-2200.57,5851.63, 'awning',     'sand',    'deck',  'park'],
    ['w528332230',-2211.13,5859.62, 'screen',     'navy',    'deck',  'walk'],
    ['w528332263',-2201.20,5866.10, 'balcony',    'cream',   'deck',  'walk'],
    ['w528332232',-2213.46,5881.22, 'loggia',     'cream',   'slate', 'park'],
    ['w528332265',-2202.53,5877.70, 'lattice',    'bronze',  'deck',  'walk'],
    ['w528332267',-2204.95,5890.47, 'cuomo',      'sand',    'deck',  'drop'],
    ['w528332234',-2218.66,5903.82, 'porch',      'sand',    'clay',  'park'],
    ['w528332269',-2209.11,5907.76, 'balcony',    'stone',   'deck',  'walk'],
    ['w528332236',-2224.26,5925.15, 'loft',       'navy',    'deck',  'park'],
    ['w528332238',-2229.02,5942.47, 'loggia',     'sand',    'slate', 'walk'],
    ['w528332240',-2236.20,5968.75, 'quartier',   'cream',   'deck',  'drop'],
    ['w528332317',-2222.30,5956.55, 'balcony',    'sand',    'deck',  'park'],
    ['w528332319',-2226.52,5972.00, 'loft',       'brick',   'deck',  'park'],
    ['w528332242',-2241.52,5988.43, 'glasshouse', 'dark',    'light', 'drop'],
    ['w528332321',-2230.74,5987.64, 'lattice',    'stone',   'deck',  'park'],
    ['w528332244',-2247.65,6013.12, 'loggia',     'cream',   'slate', 'park'],
    ['w528332323',-2235.32,6004.80, 'screen',     'sand',    'deck',  'park'],
    ['w528332325',-2239.73,6025.52, 'awning',     'brick',   'deck',  'drop'],
    ['w528332327',-2243.61,6060.57, 'porch',      'wood',    'clay',  'park'],
    ['w528332251',-2253.27,6078.10, 'balcony',    'cream',   'slate', 'park'],
    ['w528332248',-2251.99,6100.12, 'livehouse',     'dark',    'deck',  'walk'],
  ]) {
    addDet(id,({fid, ring})=>{
      const site = lots[id], wall = m[finish];
      const walls=edges(ring,3);
      const front=walls.find(e=>e.n[0]*(x-e.a[0])+e.n[1]*(z-e.a[1])>1);
      if (!front) throw new Error('Gunawarman: invalid public edge '+id);
      const f=frame(...front.fr.P(front.l/2,0),front.fr.a+Math.PI);
      const W=front.l, a=W/2, H=site.h;
      const u=(x-f.cx)*f.u[0]+(z-f.cz)*f.u[1], reach=(x-f.cx)*f.v[0]+(z-f.cz)*f.v[1];
      const blocked=[];
      const reserve=(i,v,w,d)=>blocked.push([i-w/2,i+w/2,v-d/2,v+d/2]);
      const terrace=kind==='loggia'||kind==='balcony';
      const hip=top==='clay'||top==='slate';
      const eave=H-(hip?1.85:top==='light'?1.64:1.08);
      const tall=kind==='cuomo'||kind==='glasshouse';
      const door=kind==='quartier'?-a+2.3:kind==='cuomo'?2.32:Math.min(a-2,Math.max(2-a,u));
      const band=site.st===1?eave-.5:4.02;
      const put=(mat,g)=>LMK.put(mat,g,fid);
      const B=(mat,...args)=>put(mat,box(f,...args));
      const slab=(mat,r,lo,hi)=>put(mat,ext([r],lo,hi));
      const post=(mat,i,j,y,h,r)=>put(mat,cyl(...f.P(i,j),y,h,r,r,10));
      const letters=(name,mat,i,v,y,h)=>{
        const [wx,wz]=f.P(i,v);
        put3DText(LMK,mat,name,wx,y,wz,...f.v,h,.07,fid,.1,.039);
      };
      const railing=(i,v,w,y,n)=>{
        for (let j=0;j<=n;j++) B(m.dark,i+(j/n-.5)*w,v,y,.056,.95,.06);
        for (const h of [.17,.93]) B(m.dark,i,v,y+h,w+.06,.056,.066);
      };
      const inner=safeInset(ring,.72);
      const cap=safeInset(ring,.113);
      slab(m.stone,safeInset(ring,.13),PLINTH_EMBED_Y,.58);
      // Tuck the upper enclosure back inside the host line, exposing a real
      // floor with a soffit, jambs and rail rather than painting a terrace.
      if (terrace) {
        slab(m.glass,inner,.57,band);
        const retreat=inner.map(([px,pz])=>{
          const d=Math.max(0,(px-f.cx)*f.v[0]+(pz-f.cz)*f.v[1]+1.59);
          return [px-f.v[0]*d,pz-f.v[1]*d];
        });
        slab(m.glass,retreat,band-.08,eave-.08);
      } else slab(m.glass,inner,.57,eave-.08);
      // Return walls retain the setback. The adjacent party lines are opaque;
      // the back wall keeps a shaded service window band and mullions.
      for (const edge of walls) {
        if (edge===front) continue;
        const r=frame(...edge.fr.P(edge.l/2,0),edge.fr.a+Math.PI);
        const back=edge.n[0]*f.v[0]+edge.n[1]*f.v[1]<-.9;
        const len=edge.l-.94;
        put(wall,box(r,0,-.44,.56,len,back?1.44:eave-.64,.55));
        if(back) {
          put(wall,box(r,0,-.44,3.14,len,eave-3.23,.55));
          for (const t of [-.49,-.17,.17,.49]) put(m.dark,box(r,t*len,-.49,1.97,.11,1.21,.57));
        }
      }
      // A lantern needs a real roof opening rather than glazing on a solid slab.
      if(top!=='light') slab(wall,cap,eave-.22,eave);
      if (hip) put(m[top],polyLimasan(cap,eave-.025,H-eave-.015,0,Math.min(6,a*.86),3));
      else {
        put(wall,hollowParapet(cap,eave-.025,eave+.41,0,.24));
        put(m.stone,hollowParapet(cap,eave+.39,eave+.48,0,.28));
        const s=safeRoofBox(cap,{margin:1.8,minW:2.5,minD:2,maxW:top==='light'?13:5.8,maxD:top==='light'?11:3.2});
        if(!s && top==='light') slab(wall,cap,eave-.22,eave);
        if(s) {
          const rf=frame(s.cx,s.cz,s.ang);
          const roof=(mat,...args)=>put(mat,box(rf,...args));
          if (top==='light') {
            // Greyhound's glazed lantern: two ridged slopes with exposed ribs.
            const b=s.pd*.5, w=s.pw*.5;
            const hole=LK.rect(rf,-w+.19,w-.19,-b+.19,b-.19);
            put(wall,ext([cap,hole.reverse()],eave-.22,eave));
            for(const end of [-w,w]) {
              put(m.glass,LK.tris([rf.P3(end,b,eave+.08),rf.P3(end,-b,eave+.08),rf.P3(end,0,H-.045)],true));
              roof(m.dark,end,0,eave-.02,.13,.17,s.pd);
            }
            for (const side of [-1,1]) {
              const edge=side*b, y=eave+.11, peak=H-.045;
              const {quad,tris}=LK;
              put(m.glass,tris(quad(rf.P3(-w,edge,y),rf.P3(w,edge,y),rf.P3(w,0,peak),rf.P3(-w,0,peak)),true));
              for (let j=-3;j<=3;j++)put(m.dark,strutBetween(rf.P3(j*w/3,edge,y-.04),rf.P3(j*w/3,0,peak),.09,.09));
              roof(m.dark,0,edge,eave-.02,s.pw,.17,.13);
            }
            roof(m.dark,0,0,H-.112,s.pw,.112,.15);
          } else {
            roof(m.stone,0,0,eave-.01,s.pw,.18,s.pd);
            roof(m.steel,0,0,eave+.15,s.pw-.35,.66,s.pd-.32);
            for(const side of [-1,1]) roof(m.slate,0,side*(s.pd/2-.065),eave+.12,s.pw-.03,H-eave-.12,.12);
            const n=Math.ceil(s.pw/.67);
            for(let i=0;i<n;i++)roof(m.dark,(i-(n-1)/2)*s.pw/n,0,eave+.8,.18,.11,s.pd-.17);
          }
        }
      }

      // Street bay assembly. Gaps either side make room for the actual
      // column widths and keep the elevation off its neighbours' walls.
      const piers=(lo,hi,n,v,d,w,mat,y,h)=>{
        for(let i=0;i<=n;i++) B(mat,lo+(hi-lo)*i/n,v,y,w,h,d);
      };
      const outer=a-.47;
      const bayCount=Math.max(3,Math.round((W-.98)/(kind==='screen'?2:3.54)));
      if(!tall && site.st>1) slab(wall,safeInset(ring,.16),band-.21,band+.12);
      for(const side of [-1,1]) B(wall,side*outer,-.56,.56,.57,eave-.66,.87);
      function canopyPost(mat,i,v,size) {
        reserve(i,v,size+.17,size+.17);
        // Some outer posts are beyond the narrower driveway's tapered edge.
        B(m.stone,i,v,PLINTH_EMBED_Y,size+.17,.82,size+.17);
        B(mat,i,v,.64,size,2.69,size);
      }
      if(kind==='exquise'){
        // No.18: the bakery's tall window modules and creased, projecting
        // shade sit above a pedestrian return, leaving both car bays clear.
        const span=W-1.45;
        B(m.cream,0,-.42,3.41,span+.25,1.43,.89);
        B(m.cream,0,-.40,eave-.75,span+.31,.72,.93);
        piers(-outer+.22,outer-.22,5,-.37,.88,.45,m.cream,4.8,eave-5.43);
        for(const sign of [-1,1]){
          const edge=door+sign*1.25, end=sign*(outer-.36);
          piers(edge,end,4,-.49,.69,.106,m.bronze,.57,2.96);
          B(m.cream,(edge+end)/2,-.27,.55,Math.abs(edge-end),.35,.94);
          B(m.bronze,(edge+end)/2,-.24,2.98,Math.abs(edge-end),.067,.29);
        }
        const shade=frame(0,0,0);
        B(m.navy,0,1.36,3.04,span,.27,.096);
        B(m.gold,0,1.414,3.04,span,.048,.047);
        put(m.navy,box(shade,0,0,-.053,span,.105,1.74).rotateX(.24)
          .rotateY(f.ry).translate(...f.P3(0,.54,3.45)));
        for(let j=-2;j<=2;j++) put(m.dark,strutBetween(f.P3(j*span*.239,-.29,3.03),
          f.P3(j*span*.239,1.34,3.23),.057,.052));
        letters('EXQUISE',m.bronze,0,.024,4.08,.59);
        letters('BISTRO  PATISSERIE',m.bronze,0,.023,3.75,.20);
      } else if(kind==='livehouse'){
        // One public entrance to the whole No.44 pair. Couple the raised,
        // slanted name and lower strip to the same lintel, not to the roof.
        for(const side of [-1,1]){
          const mid=side*(a+1.28)/2;
          B(m.steel,mid,-.41,.56,a-1.56,2.51,.66);
          piers(side*1.43,side*(a-.46),7,-.09,.35,.087,m.dark,.56,2.57);
        }
        B(m.dark,0,-.12,3.00,W-.64,1.43,1.19);
        B(m.steel,0,.72,2.93,W-.85,.14,1.69);
        B(m.bronze,0,1.52,2.91,W-.79,.21,.14);
        const [x,z]=f.P(0,.465);
        put3DText(LMK,m.cream,"Helen's",x,3.56,z,...f.v,.665,.082,fid,.03,.04,{italic:.21});
        letters('NIGHT MART',m.gold,0,.463,3.23,.22);
        for(const i of [-1,1])put(m.bronze,strutBetween(f.P3(i*(a-.87),.42,4.13),
          f.P3(i*(a-.87),1.49,3.065),.075,.077));
      } else if(kind==='quartier') {
        // Six separate blue shop windows, left-hand timber door, cream
        // shuttered apartment face above, with a rounded stair return.
        const L=-a+4.4,R=a-.73;
        const span=R-L,mid=(L+R)/2;
        piers(L,R,6,-.33,.79,.32,m.navy,.57,3.53);
        B(m.navy,mid,-.21,.57,span,.61,.73);
        B(m.navy,mid,-.27,3.21,span,.93,.88);
        B(m.gold,mid,.185,3.36,span,.045,.08);
        for(let i=0;i<6;i++) {
          const centre=L+span*(i+.5)/6;
          B(m.navy,centre,-.34,2.83,span/6,.10,.17);
          B(m.bronze,centre,-.46,1.15,.06,2.15,.27);
        }
        B(m.cream,0,-.26,4.14,W-.43,.71,.72);
        B(m.cream,0,-.25,eave-1,W-.45,.91,.81);
        piers(L+.08,R-.08,3,-.4,.74,.85,m.cream,4.72,eave-5.6);
        for(let j=0;j<3;j++){
          const c=L+span*(j+.5)/3;
          for(const sign of [-1,1]) {
            B(m.sand,c+sign*1.82,-.22,4.72,1.32,eave-5.58,.42);
            B(m.cream,c+sign*1.05,-.18,4.72,.36,eave-5.6,.51);
          }
          B(m.dark,c,-.57,4.72,.10,eave-5.6,.29);
          railing(c,.16,1.96,4.74,5);
        }
        post(m.sand,-a+1.1,-.57,4.13,eave-4,.92);
        B(m.cream,door,0,4.01,4.25,.28,1.85);
        railing(door,.89,3.92,4.23,9);
        B(m.wood,door,-.28,3.04,2.35,.64,.51);
        letters('Le Quartier',m.gold,door,-.01,3.24,.208);
      } else if(kind==='cuomo') {
        // Tall recessed hall, no spandrel through the double-height window.
        for(const s of [-1,1]) {
          B(m.sand,s*(a-.99),-.26,.55,1.43,eave-.63,1.19);
          B(m.brick,s*(a-2.04),-.26,.55,.7,eave-1.23,.97);
        }
        piers(-a+2.4,a-2.4,5,-.54,.42,.103,m.bronze,.56,eave-1.8);
        for(const h of [3.12,6.17,9.01]) B(m.bronze,0,-.52,h,W-4.73,.127,.44);
        B(m.brick,0,-.29,eave-1.89,W-3.3,1.77,.96);
        B(m.sand,0,-.08,eave-1.05,W-.46,.95,.91);
        for(const i of [door-1.65,door+1.65]) {
          reserve(i,1.23,.68,.68);
          post(m.bronze,i,1.23,.54,4.15,.24);
          for(const h of [.55,4.45])post(m.wood,i,1.23,h,.23,.34);
        }
        B(m.sand,door,.42,4.61,4.32,.26,2.31);
        B(m.bronze,door,1.42,4.83,4.19,.12,.22);
        letters('CASA CUOMO',m.gold,door,1.47,4.93,.418);
      } else if(kind==='glasshouse') {
        piers(-outer,outer,12,-.41,.77,.12,m.dark,.56,eave-.63);
        for(const h of [2.97,5.69]) B(m.dark,0,-.4,h,W-.9,.13,.77);
        for(const s of [-1,1]){
          B(m.dark,s*(a-2.3),.6,3.33,4.12,.19,2.57);
          for(const i of [a-4.14,a-.45])canopyPost(m.dark,s*i,1.76,.096);
        }
      } else {
        const trim=kind==='lattice'?m.wood:kind==='loft'?m.bronze:m.dark;
        const bottom=site.st===1?eave-.25:band-.17;
        for(const [lo,hi] of [[-outer,door-1.2],[door+1.2,outer]]) if(hi-lo>.72) {
          piers(lo,hi,Math.max(1,Math.ceil((hi-lo)/2.42)),-.52,.55,.14,trim,.57,bottom-.57);
          B(wall,(lo+hi)/2,-.34,.555,hi-lo,.48,.71);
          B(trim,(lo+hi)/2,-.49,2.92,hi-lo,.092,.55);
        }
        if(site.st>1) {
          const h=eave-band-.18;
          if(terrace){
            const span=W-.96;
            B(wall,0,-.66,band-.13,span,.31,2.62);
            for(const s of [-1,1])B(wall,s*(a-.61),-.77,band,.22,h,1.74);
            railing(0,.56,span-.21,band+.15,Math.ceil(span/.89));
            piers(-a+.71,a-.71,bayCount,-1.44,.38,.12,m.dark,band+.12,h-.04);
            if(kind==='loggia')piers(-a+.73,a-.73,bayCount,-.16,.61,.44,wall,band+.12,h);
            B(wall,0,-.59,eave-.37,span,.22,2.51);
          } else if(kind==='lattice'||kind==='screen'){
            piers(-a+.64,a-.64,Math.ceil(W/(kind==='lattice'?.53:.85)),-.24,.52,kind==='lattice'?.12:.26,
              kind==='lattice'?m.wood:wall,band+.08,h);
            B(m.stone,0,-.31,eave-.36,W-.64,.2,.86);
          } else {
            piers(-outer,outer,bayCount,-.35,.78,kind==='loft'?.23:.53,wall,band+.07,h);
            B(wall,0,-.32,band+.04,W-.74,.6,.76);
            B(trim,0,-.52,eave-.8,W-1,.09,.45);
          }
        }
        const d=kind==='porch'?2.16:kind==='awning'?1.55:1.13;
        const w=kind==='porch'?W-.88:Math.min(W-1.18-2*Math.abs(door),kind==='awning'?9.36:4.22);
        const anchor=kind==='porch'?0:door;
        const lip=kind==='awning'?m.clay:trim;
        B(lip,anchor,(d-.82)/2,3.24,w,.19,d+.84);
        B(trim,anchor,d-.04,3.09,w,.2,.14);
        for(const s of [-1,1]){
          const i=anchor+s*(w/2-.17);
          if(kind==='porch')canopyPost(trim,i,d-.16,.16);
          else put(m.dark,strutBetween(f.P3(i,-.57,3.88),f.P3(i,d-.12,3.38),.055,.055));
        }
      }
      if(id==='w528332325'){
        // The number belongs to the brand, not a new address at No.43.
        B(m.bronze,door,1.50,3.18,5.25,.69,.21);
        letters('PECENONGAN 43',m.cream,door,1.595,3.36,.36);
        B(m.wood,door-2.75,.15,1.14,2.66,.12,1.12);
        for(const i of [door-3.87,door-1.58])B(m.bronze,i,.21,.55,.17,.63,.52);
        reserve(door-2.75,.15,2.66,1.12);
      }
      const jamb=kind==='quartier'?m.wood:m.bronze;
      for(const s of [-1,1]) {
        B(jamb,door+s*1.03,-.31,.57,.165,2.58,.96);
        B(jamb,door+s*.13,-.52,1.41,.049,.73,.44);
      }
      B(jamb,door,-.31,3.03,2.21,.14,.9);
      B(m.stone,door,-.2,.557,2.18,.058,1.14);

      // Limit the court to its side lines. In particular the detached
      // outbuildings near Le Quartier, ZUI, Maple & Pecenongan stay put.
      const cut=({
        w528351539:[1.22,7.8], w528332238:[-4.8,7.4],
        w528332240:[-10.5,4],  w528332325:[-5.7,5.3],
        w528332251:[-.65,8.95], w528332244:[-9.17,5.1],
        w528332269:[-4.5,5.83], w528332232:[-9.2,9.2],
      })[id];
      const [l,r]=cut||[1.25-a,a-1.25];
      const channel=court==='walk'?1.05:2.15;
      const run=Math.min(reach-.54,kind==='quartier'?5.8:7.11);
      const mid=(l+r)/2;
      // Grounded spread and an exactly trimmed tongue from the sidewalk;
      // do not cap the remainder of the public strip with storefront asphalt.
      const courtRing=[
        [l,.02],[r,.02],[r,run],[u+channel,reach],[u-channel,reach],[l,run],
      ].map(([du,dv])=>f.P(du,dv));
      slab(court==='walk'?m.paver:m.stone,courtRing,PLINTH_EMBED_Y,.552);
      registerParcelExclusion(ctx,...f.P(mid,run/2),(r-l)/2,run/2,f.a,'gunawarman-yard');
      registerParcelExclusion(ctx,...f.P(u,(run+reach)/2),channel,(reach-run)/2,f.a,'gunawarman-walk');
      if(court==='walk') {
        const w=.83;
        slab(m.sand,[[door-w,.074],[door+w,.074],[u+w,reach-.045],[u-w,reach-.045]]
          .map(([i,v])=>f.P(i,v)),.538,.568);
      } else {
        const [left,right]=[Math.min(l,door-1.05),Math.max(r,door+1.05)];
        B(m.paver,(left+right)/2,.65,.546,right-left,.035,1.23);
      }
      function bed(i,v,length) {
        reserve(i,v,length,.67);
        B(m.stone,i,v,.542,length,.49,.67);
        B(m.soil,i,v,1.017,length-.14,.041,.55);
        const n=Math.max(1,Math.floor(length/.61));
        for(let j=0;j<n;j++){
          const [px,pz]=f.P(i+length*((j+.5)/n-.5),v);
          plants.push([px,1.05,pz,f.a+j*.33,.54,.48+.08*(j%3),.54,.17,.36,.12,j%3===1?'shrubPucuk':'shrub']);
        }
      }
      // A bay is real geometry only if the 4.9 m length, 2.5 m width,
      // manoeuvring strip and walking edge all fit beside the access.
      for(const side of [-1,1]){
        const bound=side>0?r:l;
        const limit=side>0?Math.max(u+channel,door+1.33):Math.min(u-channel,door-1.33);
        const space=side*(bound-limit);
        if(space<1.17)continue;
        if(court==='park' && space>5.38 && run>5.14) {
          const i=bound-side*2.61;
          reserve(i,2.85,5.12,2.66);
          for(const j of [1.59,4.12])B(m.cream,i,j,.548,4.96,.024,.073);
          B(m.cream,i+side*2.42,2.85,.548,.074,.024,2.58);
          B(m.paver,i+side*1.91,2.85,.54,.19,.16,1.64);
          bed(i+side*.58,run-.44,3.21);
        } else if(run>2.19) {
          const len=Math.min(space-.24,3.4), centre=bound-side*(len/2+.13);
          bed(centre,Math.min(run-.58,kind==='porch'?2.98:1.42),len);
          if(kind==='glasshouse'||kind==='balcony'||kind==='lattice') {
            const size=Math.min(2.31,len);
            reserve(centre,2.4,size,.47);
            for(const sign of [-1,1]) B(m.dark,centre+sign*(size*.38),2.4,.54,.094,.46,.42);
            B(m.wood,centre,2.4,.96,size,.086,.47);
          }
        }
      }
      // Parameterise the open strips, not the whole parcel: the access
      // tongue is often skew on this bend and remains empty. Park/drop
      // courtyards keep the full 4.3 m throat except the raised doorstep.
      const program=venueFronts[id];
      if(!program) return;
      const [use,label]=program;
      const zones=[];
      const pad=(bounds,y,...kinds)=>zones.push({bounds,y,kinds});
      const pedestrian=court==='walk';
      if(door-.76>l && door+.76<r) pad([door-.77,door+.77,.41,1.18],
        pedestrian ? .568 : .581,'threshold');
      const atDoor=use==='dinner'||use==='bar'?'host':'menu';
      // Welcome staff face out from a landing; the pavement beyond the
      // landing can only take extra props on the outer shoulders.
      if(!pedestrian){
        pad([l+.09,r-.09,.44,1.19],.581,atDoor);
        reserve(u,(run+1.42)/2,2*channel,run-1.42);
      }
      const sidePad=(s,back,out,...kinds)=>{
        const low=s<0?l+.09:Math.max(u+channel,door+1.19);
        const high=s>0?r-.09:Math.min(u-channel,door-1.19);
        if(high-low>.65 && out-back>.55)pad([low,high,back,out],.552,...kinds);
      };
      if(pedestrian) sidePad(-1,.55,Math.min(run-.1,3.2),atDoor);
      if(label) sidePad(1,Math.max(pedestrian ? .53 : 1.47,run-3.37),run-.13,'sign');
      if(use==='terrace')for(const s of [-1,1])sidePad(s,2.94,run-.17,'table');
      placeGunawarmanContext(ctx,m,{id,fid,frame:f,door:[door,.17],walk:[u,reach],
        blocked,zones,plants,label});
    });
  }
  submitScbdPlanting(ctx,'gunawarman-south',plants);
}


// Venue activity guides the layout. Unknowns stay unmarked, shared
// addresses get one modest wayfinder, upstairs venues keep the ground
// entrance public, and terraces require positive evidence.
const venueFronts={
  w528351539:['bar','ZUI'], w528351514:['bar','ABOUT ALL DAY'],
  w528351518:['bakery'], w528351511:['dinner'], w528332226:['dinner'],
  w528332257:['quick'], w528332228:['coffee'], w528332261:['coffee'],
  w528332263:['bakery','SUCRE'], w528332265:['dinner'], w528332267:['dinner'],
  w528332234:['dinner'], w528332240:['dinner'], w528332317:['dinner','COSTA'],
  w528332319:['takeaway','SAINT ANNA'], w528332242:['terrace'],
  w528332321:['dinner','KUROFUNE'], w528332325:['takeaway'],
  w528332327:['dinner'], w528332251:['terrace'], w528332248:['bar'],
};

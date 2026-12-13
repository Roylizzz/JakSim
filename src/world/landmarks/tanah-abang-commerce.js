import { civicKit } from './civic-kit.js';
import { minimarketLogoGeo } from '../arch/minimarket-logo-geo.js';
import { put3DText } from './text-3d.js';

// Matching order and roof silhouettes, NOT a land/tenant survey. Google Maps:
// https://www.google.com/maps/@-6.17027,106.8192,154m/data=!3m1!1e3
// https://www.google.com/maps/@-6.1716991,106.8202522,139m/data=!3m1!1e3
// No.12 PPI reference (arched heads, shutters, terracotta trim): https://www.ptppi.co.id/asset-management/detail/12
// No.12 II has multiple registrations. Use the mapped tenant as frontage, not a corporate registry as a logo.
// https://companieshouse.id/mustika-land ; https://companieshouse.id/budi-mustika
// Google Maps + canonical n13588921001 locate Indomaret FYZK. n6187463785 is west of Citi M;
// https://nawilis.com/lokasi-kontak distinguishes the two Tanah Abang workshops.
// https://www.traveloka.com/en-id/hotel/indonesia/citi-m-hotel-tanah-abang-gambir-3000010002379 (6 floors)
// https://ak-d.tripcdn.com/images/0584t12000sotdc626827_R_960_660_R5_D.jpg (facade)
// https://www.booking.com/hotel/id/citi-m.html (canopy & entrance)
// https://companieshouse.id/provis-garuda-services (No.8)
// Buildings are split on mapped boundaries; shop widths, openings, signs and heights are interpretations.
export const TANAH_ABANG_COMMERCE_CURATION = {
  w493644187: { own:true, n:'Delta Building · Medtek / Bukan Main Studio', h:9.4, st:3, t:'commercial', note:'Blok di antara dua jalan servis; sayap barat–selatan beratap siku, unit timur terpisah. Tinggi dan batas unit perkiraan.' },
  w493644091: { own:true, n:'Nawilis · Tanah Abang I', h:10.5, st:3, t:'commercial', note:'Bengkel di barat Citi M, POI OSM n6187463785. Bukan blok kantor di seberang jalan.' },
  w364444601: { own:true, n:'Citi M Hotel', h:20.8, st:3, t:'hotel', note:'Tanah Abang I No.11. Enam lantai, fasad berbingkai putih, bidang merah dan sirip hitam. Tinggi taksiran.' },
  w1130508779: { own:true, n:'Mustika Land · PT Budi Mustika', h:10.5, st:3, t:'office', note:'No.12 II, POI Mustika Land. OSM dan registrasi juga mencatat PT Budi Mustika pada alamat yang sama.' },
  ov_b292d68f7d: { own:true, n:'Indomaret Tanah Abang 1', h:6.8, st:3, t:'commercial', note:'Minimarket FYZK, n13588921001 di dalam jejak Overture. Geometri fasad perkiraan.' },
  ov_b9a211f6d5: { own:true, n:'', h:4.2, st:1, t:'service', note:'Bangunan kecil di belakang ruko. Fungsi spesifik belum diketahui.' },
  ov_74a297f1a3: { own:true, n:'', h:10.2, st:3, t:'commercial', note:'Jejak Overture bersiku; fasad ruko mengacu foto PPI. Penyewa tidak ditetapkan.' },
  ov_2932dcd848: { own:true, n:'', h:4.2, st:3, t:'commercial', note:'Jejak Overture di peralihan deret; tinggi dan fungsi perkiraan.' },
  w499231810: { own:true, n:'Deret Tanah Abang I · Provis Garuda Services', h:14, st:3, t:'commercial', note:'Deret niaga dan kantor di depan lapangan. Provis di bagian selatan, pembagian unit perkiraan.' },
  w501954789: { own:true, n:'', h:7, st:6, t:'house', note:'Unit rendah dekat gang selatan. Fungsi dan tampak perkiraan.' },
  w501954788: { own:true, n:'', h:7, st:6, t:'house', note:'Unit sambung belakang menghadap gang, tanpa asumsi merek.' },
};

const mix = (a,b,t) => [a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];
const P = ([x,z],h)=>[x,h,z];
const nearest = (edges,nx,nz) => {
  const score=e=>e.n[0]*nx+e.n[1]*nz;
  return edges.reduce((a,b)=>score(a)>score(b)?a:b);
};

export function initTanahAbangCommerce(ctx) {
  const { LMK, addDet, matSolar:smoke, matAndesite:slate, matCoolGrey:zinc, woodLM:wood } = ctx;
  const { ext, box, edges, safeInset, hollowParapet, quad, tris, offR, cyl } = ctx.LK;
  const { cream, white, glass, teal, deck, iron, brick, path, pave, solid, tones, upright, outward } = civicKit(ctx);
  const red=solid(0xa62832,'taCarmine');
  const yellow=solid(0xe7b82c,'taGold');
  const blue=solid(0x13539a,'taBlue');

  // Use the real oriented edge rather than an OBB (especially the angled south mouth).
  function kit({fid,ring},id,inset,frontDirection=[-1,0],setback=0) {
    const h=TANAH_ABANG_COMMERCE_CURATION[id].h;
    const put=(m,g)=>LMK.put(m,g,fid);
    const lot=safeInset(ring,id==='w493644187'?0.62:0.15);
    const walls=safeInset(ring,inset);
    if(setback) {
      const e=nearest(edges(walls),...frontDirection);
      for(const pt of [e.a,e.b]) {
        pt[0]-=setback*e.n[0]; pt[1]-=setback*e.n[1];
      }
    }
    const sides=edges(walls);
    const front=nearest(sides,...frontDirection);
    const B=(e,m,u,v,y,w,height,d)=>put(m,box(e.fr,u,-v,y,w,height,d));
    const word=(e,m,name,u,v,y,size,italic=0)=>{
      const [x,z]=e.fr.P(u,-v);
      put3DText(LMK,m,name,x,y,z,e.n[0],e.n[1],size,0.09,fid,0.09,0.045,{italic});
    };
    const ledge=(outline,y,m,overhang=0.13)=>put(m,ext([offR(outline,overhang)],y-0.16,y));
    const cap=(outline,y,top)=>{
      ledge(outline,y,deck);
      put(tones[0],hollowParapet(outline,y,top-0.103,0,0.15));
      put(tones[2],hollowParapet(outline,top-0.103,top,0.035,0.22));
    };
    const window=(e,u,y,w,height,m=glass)=>{
      B(e,m,u,0.033,y,w,height,0.104);
      B(e,zinc,u,0.108,y,0.068,height,0.071);
      B(e,tones[2],u,0.113,y-0.12,w+0.18,0.12,0.25);
    };
    const door=(e,u,w)=>{
      B(e,glass,u,0.045,0.225,w,2.55,0.13);
      B(e,iron,u,0.132,0.225,0.084,2.54,0.071);
      for(const s of [-1,1]) B(e,zinc,u+s*0.128,0.184,1.07,0.047,0.56,0.068);
      B(e,path,u,0.266,0.224,Math.min(2.2,w),0.052,0.5);
    };
    // The slab and covered walk stop inside the footprint; the public apron has a separate owner.
    put(pave,ext([lot],-0.12,0.225));
    return {h,put,walls,sides,front,B,word,ledge,cap,window,door};
  }

  function row(b,id,kind) {
    const corner=kind==='end', shed=kind==='service', long=kind==='row', store=kind==='shop';
    const {h,put,walls,sides,front,B,word,ledge,cap,window,door}=kit(b,id,0.37,corner?[0,1]:[-1,0],shed?0.55:store?1.49:1.23);
    const roof=h-0.54;
    const floors=Math.round(h/3.5);
    const party=nearest(sides,1,0);
    const n=long?7:kind==='pair'?2:1;
    const bay=front.l/n;
    const trim=kind==='mustika'?slate:kind==='house'||corner?wood:brick;
    put(shed?tones[0]:cream,ext([walls],0.225,roof-0.16));
    cap(walls,roof,h);
    for(let k=1;k<floors;k++) ledge(walls,3.44+(k-1)*3.34,tones[2]);
    // Party walls remain solid. Separate the rear loading face from the storefronts.
    if(!corner&&!shed) for(let i=0;i<n;i++) {
      const u=(i+0.5)*party.l/n;
      B(party,iron,u,0.051,0.24,1.07,2.21,0.16);
      for(let j=1;j<floors;j++) window(party,u,j*3.36+0.84,1.41,1.19,smoke);
    }
    if(shed) {
      B(front,iron,front.l/2,0.06,0.225,2.16,2.45,0.18);
      for(let k=0;k<4;k++) B(front,zinc,front.l/2,0.14,2.82+0.14*k,2,0.064,0.17);
      return;
    }
    if(long||kind==='mustika'||corner) {
      const side=nearest(sides,...(corner?[1,0]:[0,-1]));
      for(let j=1;j<floors;j++) for(let k=1;k<=2;k++)
        window(side,side.l*k/3,3.36*j+0.75,1.23,1.42);
    }
    const f=outward(front,walls);
    // Extruded segmental heads and paired mullioned lights seen in the owner's photos.
    const arch=(u,y,w)=>{
      const points=(half,offset)=>Array.from({length:5},(_,i)=>{
        const t=i/2-1;
        return [front.l/2-u+t*half,y+offset+0.24*(1-t*t)];
      });
      put(brick,upright(f,[...points(w/2+0.15,0.14),...points(w/2,0).reverse()],0.18,-0.012));
      put(glass,upright(f,[...points(w/2,0),[front.l/2-u+w/2,y-0.05],[front.l/2-u-w/2,y-0.05]],0.079,-0.012));
    };
    for(let i=0;i<n;i++) {
      const u=bay*(i+0.5);
      const accent=long?[tones[0],brick,tones[2],trim,slate,cream,brick][i]:trim;
      const arched=(long&&(i===0||i===3||i===4))||kind==='pair';
      const shutter=(long&&i===2)||kind==='low';
      if(shutter) {
        B(front,zinc,u,0.062,0.225,bay-1,2.52,0.146);
        for(let j=0;j<6;j++) B(front,iron,u,0.146,0.46+j*0.38,bay-1,0.051,0.061);
      } else {
        door(front,u,bay-0.8);
        for(const s of [-1,1]) B(front,zinc,u+s*0.91,0.125,0.225,0.076,2.54,0.076);
      }
      B(front,slate,u,0.58,2.83,bay-0.05,0.14,1.28);
      B(front,store?white:accent,u,1.18,2.945,bay-0.06,store?0.88:0.52,0.15);
      for(const s of [-1,1]) B(front,tones[2],u+s*(bay/2-0.25),0.97,0.225,0.21,2.605,0.23);
      for(let level=1;level<floors;level++) {
        const y=level*3.34+0.82;
        for(const s of [-1,1]){
          const center=u+s*bay*0.195, w=bay*0.29;
          window(front,center,y,w,1.42,arched?glass:teal);
          if(arched&&level===floors-1) arch(center,y+1.42,w);
        }
        B(front,accent,u,0.14,y-0.29,bay-0.65,0.16,0.36);
      }
      // Dividing curb on the roof tracks the same party line as the arcade below.
      if(i>0){
        const p=front.fr.P(i*bay,0), q=party.fr.P(party.l*(1-i/n),0);
        const depth=Math.hypot(q[0]-p[0],q[1]-p[1]);
        B(front,tones[2],i*bay,-depth/2,roof,0.13,0.29,depth-1.1);
      }
    }
    if(store) {
      for(const [k,m] of [red,yellow,blue].entries()) B(front,m,bay/2,1.271,3.027+0.23*k,bay-0.1,0.23,0.06);
      const [x,z]=front.fr.P(bay/2,-1.296);
      put(ctx.stallLM,minimarketLogoGeo(0,x,3.376,z,Math.atan2(front.n[0],front.n[1]),3.58,1.05));
      // One pair of protective bollards clear of the two centre doors.
      for(const s of [-1,1]) {
        const pos=front.fr.P(bay/2+s*1.87,-1.22);
        put(iron,cyl(...pos,0.225,0.72,0.072,0.072,8));
        put(yellow,cyl(...pos,0.816,0.084,0.08,0.08,8));
      }
    } else if(kind==='mustika') word(front,white,'MUSTIKA LAND',bay/2,1.257,3.012,0.36);
    else if(long) word(front,white,'PROVIS',1.5*bay,1.257,3.012,0.36);
  }

  function hotel(b) {
    const {h,put,walls,sides,front:e,B,word,ledge,cap,window,door}=kit(b,'w364444601',0.66,[0,-1],2.61);
    const w=e.l, u=w/2;
    put(tones[0],ext([walls],0.225,h-0.84));
    cap(walls,h-0.68,h);
    const upper=3.94;
    for(let j=0;j<5;j++){
      const y=upper+j*3.14;
      ledge(walls,y,white,0.21);
      for(const side of sides) {
        if(side===e)continue;
        const n=Math.floor(side.l/3.7);
        for(let i=0;i<n;i++)window(side,(i+0.5)*side.l/n,y+0.7,1.52,1.56,smoke);
      }
    }
    // Asymmetric curtain wall and red recessed blade flanked by black vertical fins.
    B(e,teal,u,0.11,upper,w-0.72,15.74,0.28);
    B(e,red,w*0.23,0.37,upper,0.21*w,15.73,0.31);
    for(let i=0;i<4;i++) B(e,iron,w*0.07+i*0.31,0.42,upper,0.129,15.73,0.63);
    for(let i=0;i<6;i++) B(e,white,w*(0.37+i*0.116),0.343,upper,0.12,15.7,0.24);
    for(let j=0;j<5;j++) B(e,white,w*0.642,0.34,upper+0.57+j*3.14,0.618*w,0.18,0.25);
    for(const s of [-1,1]) B(e,white,u+s*(u-0.31),0.38,upper,0.55,h-upper-0.4,0.91);
    B(e,white,u,0.39,h-0.8,w,0.56,0.92);
    word(e,white,'M',w*0.23,0.537,16.48,2.41);
    word(e,white,'CITI M HOTEL',w*0.23,0.536,15.57,0.34);
    door(e,u,w-0.9);
    B(e,teal,u,0.04,2.79,w-0.92,0.87,0.17);
    for(const s of [-1,1]) {
      B(e,iron,u+s*4.6,1.44,0.225,0.46,3.16,0.62);
      B(e,iron,u+s*1.43,0.19,0.225,0.117,2.56,0.16);
      for(let i=0;i<3;i++) B(e,white,u+s*2.57,2.38-0.44*i,0.225,1.94,0.06+0.073*i,0.43);
    }
    B(e,slate,u,1.29,3.3,11,0.17,2.73);
    B(e,red,u,2.581,3.38,11.04,0.44,0.21);
    // Split rear roof finish as seen from above. No speculative pool/restaurant.
    B(e,zinc,u,-18.6,h-0.68,w-0.9,0.082,14.6);
    B(e,brick,u,-5.64,h-0.68,w-0.83,0.068,10.3);
    for(let i=0;i<3;i++) {
      B(e,slate,u-5.9+i*2.84,-23,h-0.6,2.63,0.23,1.57);
      B(e,zinc,u-5.9+i*2.84,-23,h-0.37,2.15,0.09,1.15);
    }
  }

  function workshop(b) {
    const {h,put,walls,sides,front:e,B,word,ledge,cap,window}=kit(b,'w493644091',0.58,[0,-1]);
    const {l,fr}=e;
    // Open-bay depth is real: pull only the ground floor back; carry the upper level
    // on paired piers, no painted roller doors closing the drop-off.
    const rear=walls.map(pt=>pt===e.a||pt===e.b?[pt[0]-6.77*e.n[0],pt[1]-6.77*e.n[1]]:pt);
    put(tones[0],ext([rear],0.225,4.02));
    put(tones[2],ext([walls],4.02,h-0.82));
    ledge(walls,4.08,slate,0.23);
    cap(walls,h-0.66,h);
    for(let i=0;i<4;i++) B(e,iron,0.34+i*(l-0.68)/3,-0.38,0.225,0.45,3.82,0.56);
    for(let i=0;i<3;i++) {
      const u=0.34+(i+0.5)*(l-0.68)/3;
      B(e,slate,u,-3.51,0.225,3.46,0.05,6.38);
      for(const s of [-1,1]) {
        B(e,yellow,u+s*1.64,-3.51,0.275,0.089,0.02,6.32);
        B(e,teal,u+s*0.83,-3.67,0.278,0.48,0.19,4.6);
        B(e,red,u+s*1.4,-4.1,0.278,0.22,2.61,0.33);
      }
      B(e,iron,u,-6.7,1.39,3.12,0.21,0.26);
    }
    B(e,red,l/2,0.115,3.48,l-0.19,1.09,0.343);
    word(e,white,'NAWILIS',l/2,0.29,3.66,0.72,0.13);
    for(const side of sides){
      const count=Math.floor(side.l/3.6);
      for(let j=0;j<2;j++)for(let i=0;i<count;i++){
        const u=(i+0.5)*side.l/count;
        window(side,u,4.93+j*2.65,side.l/count-0.9,1.35);
      }
    }
    // Corrugated steel rear and a separate strip of northlights.
    B(e,path,l/2,-14.32,h-0.66,l-0.8,0.09,14.94);
    for(let i=0;i<4;i++){
      const u=(i+0.5)*l/4;
      put(slate,ext([[fr.P(u-1.7,0.97),fr.P(u+1.7,0.97),fr.P(u+1.7,5.93),fr.P(u-1.7,5.93)]],h-0.66,h-0.41));
      B(e,smoke,u,-3.45,h-0.41,3.18,0.125,4.76);
    }
  }

  function delta(b) {
    const {h,put,walls,sides,front:north,B,word,ledge,window,door}=kit(b,'w493644187',1.97,[0,-1]);
    const east=nearest(sides,1,-0.3);
    const south=nearest(sides,-0.32,1);
    const west=nearest(sides,-1,0.3);
    const eave=7.18;
    put(cream,ext([walls],0.225,eave-0.16));
    ledge(walls,eave,deck,0.17);
    ledge(walls,3.66,slate,0.22);
    for(const e of sides){
      const count=Math.max(2,Math.round(e.l/(e===east?5.31:5.88)));
      const width=e.l/count;
      const front=e===north||e===south;
      for(let i=0;i<count;i++){
        const u=(i+0.5)*width;
        const accent=e===east?[brick,tones[0],tones[1],tones[2]][i%4]:e===west?slate:tones[2];
        const entry=front||e===east||i===Math.floor(count/2);
        B(e,accent,i*width+0.165,0.135,0.225,0.29,eave-0.48,0.48);
        window(e,u,4.24,width-1.18,1.93);
        B(e,accent,u,0.192,6.22,width-0.57,0.21,0.54);
        if(entry) door(e,u,width-1.09);
        else window(e,u,0.91,width-1.25,1.7,smoke);
        B(e,slate,u,0.577,2.93,width-0.09,0.14,1.26);
        B(e,accent,u,1.124,2.99,width-0.08,0.51,0.151);
      }
    }
    word(north,iron,'MEDTEK',north.l*0.1,1.212,3.064,0.36);
    word(east,white,'BUKAN MAIN',east.l*0.3125,1.212,3.075,0.336);
    // South-facing street meets a folded wing. The eastern half has its own
    // pitched corner and separate shallow roof plates, NOT a sports terrace.
    const [A,B0,C,D,E]=Array.from({length:5},(_,i)=>walls[(walls.indexOf(north.a)+i)%5]);
    const q=(u,v)=>mix(mix(A,E,v),mix(B0,C,v),u);
    const F=q(0.424,0), G=q(0.424,0.691), K=mix(D,C,0.16);
    const H=mix(E,D,0.51);
    const U=P(mix(A,F,0.5),h), V=P(mix(E,G,0.51),h), W=P(mix(H,K,0.5),h-0.19);
    const [a,d,e,f,g,k,hh]=[A,D,E,F,G,K,H].map(pt=>P(pt,eave));
    put(tones[2],tris([...quad(a,U,V,e),...quad(U,f,g,V),...quad(e,V,W,hh),...quad(V,g,k,W),hh,W,d,d,W,k]));
    put(tones[0],tris([a,U,f],true));
    // Separate north-east hip, then shallow adjoining service roofs.
    const hip=[q(0.49,0.027),q(0.977,0.027),q(0.977,0.245),q(0.49,0.245)];
    const peak=P(q(0.73,0.143),h-0.18);
    put(path,tris(hip.flatMap((pt,i)=>[P(pt,eave),P(hip[(i+1)%4],eave),peak])));
    const divisions=[0.27,0.44,0.58,0.745,0.857,0.971];
    for(let i=1;i<divisions.length;i++){
      const left=i>3?0.72:0.53;
      const lo=divisions[i-1], hi=divisions[i]-0.01;
      const r=[q(left,lo),q(0.973,lo),q(0.973,hi),q(left,hi)];
      const height=eave+[0,0.47,0.81,0.44,0.63,0.39][i];
      put([deck,zinc,tones[0],brick,path,slate][i],ext([r],eave,height));
      put(cream,hollowParapet(r,height,height+0.25,0,0.145));
    }
  }

  addDet('w493644187',delta);
  addDet('w364444601',hotel);
  addDet('w493644091',workshop);
  addDet('w1130508779', b=>row(b,'w1130508779','mustika'));
  addDet('ov_b292d68f7d', b=>row(b,'ov_b292d68f7d','shop'));
  addDet('ov_b9a211f6d5', b=>row(b,'ov_b9a211f6d5','service'));
  addDet('ov_74a297f1a3', b=>row(b,'ov_74a297f1a3','pair'));
  addDet('ov_2932dcd848', b=>row(b,'ov_2932dcd848','low'));
  addDet('w499231810', b=>row(b,'w499231810','row'));
  addDet('w501954789', b=>row(b,'w501954789','house'));
  addDet('w501954788', b=>row(b,'w501954788','end'));
}

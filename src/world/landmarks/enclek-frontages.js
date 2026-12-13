import { LatheGeometry, Vector2 } from 'three';
import { civicKit } from './civic-kit.js';

// Public facades, not a survey of unit boundaries or current tenancy.
// IV, Apr 2025 https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.1728568,106.8174996&heading=196&pitch=43
// IV, Apr 2025 https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.1729728,106.817836&heading=276
// XIII, Aug 2024 https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.1727989,106.8179063&heading=286
// XIII, Aug 2024 https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.1728846,106.817883&heading=287
// Bu Marti https://www.google.com/maps/search/?api=1&query=Warung+Nasi+Uduk+Kuning+Bu+Marti&query_place_id=ChIJPXR2JG_3aS4R9vPziScz0Ds
// Satellite https://www.google.com/maps/@-6.17286,106.81764,139m/data=!3m1!1e3
// Suluh (not "Sulul" in the extract), distinct from Al-Fauz inside the civic compound:
// https://dki.kemenag.go.id/berita/stq-kecamatan-gambir-ajang-seleksi-mengikuti-stq-tingkat-kota-jakarta-pusat-7Px5S
export const ENCLEK_FRONTAGES_CURATION = {
  w155115582: { own: true, h: 7.8, st: 6, n: 'Masjid Suluh Islam', t: 'mosque', note: 'Jl. Petojo Enclek IV. Fasad putih berlis hijau, menara barat dan kubah; dimensi taksiran.' },
  w501954568: { own: true, h: 7, st: 6, n: '', t: 'house', note: 'Rumah sudut bercat putih, balkon dan kanopi lengkung; tampak dua lantai di Street View.' },
  w501954569: { own: true, h: 7, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954570: { own: true, h: 7, st: 6, n: 'Nasi Uduk Kuning Murni', t: 'restaurant', note: 'Spanduk No. 23A, Enclek XIII (Agustus 2024). Kegiatan terkini belum dipastikan.' },
  w501954572: { own: true, h: 7, st: 6, n: '', t: 'house', note: 'Pagar kayu dan balkon No. 23. Pin Warung CeCe berdekatan; tak ada plang terkonfirmasi.' },
  w501954575: { own: true, h: 7, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954576: { own: true, h: 3.5, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954601: { own: true, h: 7, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954600: { own: true, h: 7, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954702: { own: true, h: 10.5, st: 6, n: '', t: 'retail', note: 'Warung sudut Enclek IV dan XIII dengan terpal biru dan peneduh hijau. Batas unit taksiran.' },
  w501954701: { own: true, h: 7, st: 6, n: 'Warung Nasi Uduk Kuning Bu Marti', t: 'restaurant', note: 'Pin tempat No. 22 di jejak ini; batas kios terhadap bangunan sudut diperkirakan.' },
  w496828137: { own: true, h: 3.5, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w496828100: { own: true, h: 7, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w496828167: { own: true, h: 3.5, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954567: { own: true, h: 7, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954579: { own: true, h: 7, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954580: { own: true, h: 7, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954578: { own: true, h: 7, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954586: { own: true, h: 7, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954703: { own: true, h: 7, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954704: { own: true, h: 3.5, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954708: { own: true, h: 7, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501940764: { own: true, h: 3.5, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501940694: { own: true, h: 3.5, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501940695: { own: true, h: 3.5, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501940696: { own: true, h: 3.5, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501940701: { own: true, h: 3.5, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954587: { own: true, h: 7, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954590: { own: true, h: 3.5, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954592: { own: true, h: 3.5, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954598: { own: true, h: 7, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954599: { own: true, h: 3.5, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954605: { own: true, h: 3.5, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954643: { own: true, h: 3.5, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954644: { own: true, h: 3.5, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954639: { own: true, h: 7, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954637: { own: true, h: 7, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954636: { own: true, h: 7, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954647: { own: true, h: 10.5, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954603: { own: true, h: 3.5, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954604: { own: true, h: 7, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954602: { own: true, h: 3.5, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954606: { own: true, h: 3.5, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
  w501954607: { own: true, h: 3.5, st: 6, n: '', t: 'house', note: 'Petojo Enclek. Jejak OSM; detail rumah ditafsirkan.' },
};

const compass = { N: [0.31,-0.95], S: [-0.31,0.95], W: [-0.95,-0.31], E: [0.95,0.31] };
const mix = (p,q,t) => [p[0]+(q[0]-p[0])*t, p[1]+(q[1]-p[1])*t];
const dist = (p,q) => Math.hypot(q[0]-p[0],q[1]-p[1]);
const xyz = ([x,z],h) => [x,h,z];

export function initEnclekFrontages(ctx) {
  const { addDet, LMK, matAndesite: slate, matSolar: window, matCoolGrey: zinc,
    matCourtGreen: green, matCourtBlue: blue, spbuYel: yellow, matMaroon: red,
    woodLM: wood, tileM: tile } = ctx;
  const { box,edges,ext,safeInset,quad,tris,hollowParapet,polyLimasan } = ctx.LK;
  const K = civicKit(ctx);
  const { white, cream, brick, deck, iron, gothic, path, pave, soil, tones, upright, outward, text } = K;
  const [stone,,pale] = tones;
  const color = { white, cream, brick, stone, pale,
    blue: K.solid(0x7294aa, 'enclekBlue'), mint: K.solid(0x9baf8a,'enclekMint') };
  const shrubs = [];
  const edge = (ring,dir) => {
    const [x,z] = compass[dir];
    const score = e => e.n[0]*x+e.n[1]*z;
    return edges(ring).sort((a,b)=>score(b)-score(a))[0];
  };

  // Project just the frontage back along its party walls. The two ends keep
  // their measured depth; no duplicated shell or oversized enclosing rectangle.
  function retreat(ring,dir,d) {
    const i = ring.indexOf(edge(ring,dir).a);
    const [a,b,c,e] = [...ring.slice(i),...ring.slice(0,i)];
    return [mix(a,e,d/dist(a,e)),mix(b,c,d/dist(b,c)),c,e];
  }

  function parcel({ring,fid},dir,back=0) {
    const put = (m,g) => LMK.put(m,g,fid);
    const floor = safeInset(ring,0.21);
    const base = back ? retreat(floor,dir,back) : floor;
    const on = (r,d) => {
      const e = edge(r,d), f = outward(e,r);
      const part = (m,u,v,y,w,h,s) => put(m,box(f,u,v,y,w,h,s));
      const pot = (u,v,y,size=0.2) => {
        const [x,z] = f.P(u,v);
        // Open pot: only a tapered outside, rim and soil surface. No buried caps.
        const surface = (mat,profile) => put(mat,new LatheGeometry(
          profile.map(([r,h])=>new Vector2(size*r,h)),8).translate(x,y,z));
        surface(slate,[[0.76,0],[1,0.37],[0.84,0.37]]);
        surface(soil,[[0.84,0.37],[0,0.37]]);
        shrubs.push([x,y+0.37,z,f.a,size*1.7,size*1.5,size*1.7,0.18,0.43,0.16,'shrubPucuk']);
      };
      return { f, w:e.l, part, pot };
    };
    put(slate,ext([base],-0.14,0.19));
    put(pave,ext([safeInset(base,0.04)],0.19,0.235));
    return { put, base, on };
  }

  addDet('w155115582', b => {
    const { put, base, on } = parcel(b,'N');
    const walls = retreat(base,'N',1.68);
    const { f,w,part,pot } = on(walls,'N');
    put(white,ext([walls],0.235,7.42));
    put(deck,ext([base],7.42,7.56));
    put(white,hollowParapet(base,7.56,7.8,0,0.23));
    put(green,hollowParapet(base,7.8,7.91,0.022,0.26));

    // Deep three-bay porch with continuous soffits, not a printed arch.
    part(white,0,0.63,3.67,w-0.27,0.28,1.43);
    part(green,0,1.33,3.89,w-0.21,0.095,0.12);
    for (const u of [-3.46,-1.43,1.43,3.46]) {
      part(cream,u,1.11,0.235,0.29,2.55,0.38);
      part(white,u,1.11,2.61,0.46,0.26,0.52);
    }
    const curve = (x,y,r,rise) => Array.from({length:11},(_,j) =>
      [x-r*Math.cos(j*Math.PI/10),y+rise*Math.sin(j*Math.PI/10)]);
    for (const [u,r,rise] of [[-2.445,1.015,0.57],[0,1.43,0.83],[2.445,1.015,0.57]]) {
      const inner = curve(u,2.77,r-0.105,rise), outer = curve(u,2.77,r-0.01,rise+0.14);
      put(white,upright(f,[...inner,[u+r-0.105,3.76],[u-r+0.105,3.76]],1.23,0.06));
      put(green,upright(f,[...inner,...outer.reverse()],0.105,1.265));
    }
    part(white,0,0.49,3.95,5.2,4.46,1.12);
    part(green,0,0.53,8.41,5.36,0.11,1.23);
    part(white,0,1.06,7.66,5.19,0.65,0.18);
    text(green,'MASJID SULUH ISLAM',f,0,1.15,7.81,0.305,b.fid,0.075,0.075);
    for (const u of [-0.58,0.58]) part(wood,u,0.05,0.235,1.13,2.38,0.14);
    for (const u of [-5.12,-3.54,-1.07,1.07,3.54,5.12]) {
      const grille = Math.abs(u)<2, v=grille?1.045:0;
      const r = grille?0.97:0.67;
      for (const [mat,a,z] of [[green,r,v+0.01],[iron,r-0.12,v+0.05]]) {
        put(mat,upright(f,[[u-a,4.62],...curve(u,6.21,a,a*0.82),[u+a,4.62]],0.09,z));
      }
      for(let j=0;j<5;j++) {
        if(grille) part(gothic,u+(j-2)*0.31,v+0.15,4.62,0.08,1.84,0.055);
        part(grille?green:slate,u,v+0.155,4.8+j*0.31,2*r-0.2,0.075,0.065);
      }
      if (!grille) {
        put(iron,upright(f,[[u-0.54,0.85],...curve(u,2.01,0.54,0.72),[u+0.54,0.85]],0.09,0));
        part(green,u,0.10,0.78,1.28,0.1,0.16);
        pot(u,1.09,0.235,0.27);
      }
    }
    const spin = (u,v,m,profile,segments=8) => {
      const [x,z]=f.P(u,v);
      put(m,new LatheGeometry(profile.map(([r,y])=>new Vector2(r,y)),segments).translate(x,0,z));
    };
    // The photo shows a tall white octagonal west minaret and a much shorter
    // east finial. The muted green dome sits well behind the entrance.
    spin(0,-7.0,white,[[4,7.52],[4,8.04],[3.83,8.21]],20);
    spin(0,-7.0,gothic,[[3.9,8.05],[3.88,8.63],[3.69,9.38],[3.21,10.26],[2.5,11.01],[1.48,11.58],[0.45,11.86],[0,11.98]],24);
    spin(0,-7.0,green,[[0.21,11.85],[0.2,12.11],[0,12.91]]);
    for(const [u,h,r] of [[4.83,17.55,1.08],[-4.83,9.42,0.7]]) {
      spin(u,-1.4,white,[[r*1.23,7.54],[r*1.16,8.48],[r*0.92,8.86],[r*0.92,h],[r*0.65,h+0.31],[r*0.65,h+0.88]]);
      for(const y of [8.36,h-0.22,h+0.25]) spin(u,-1.4,green,[[0.61*r,y],[1.27*r,y+0.16],[1.27*r,y+0.30],[0.61*r,y+0.32]]);
      spin(u,-1.4,green,[[r*0.85,h+0.83],[r*0.85,h+0.98],[0,h+1.03+1.62*r]]);
      if(h>10) {
        spin(u,-1.4,green,[[0.89,11.4],[1.49,11.75],[1.49,12.14],[0.93,12.28]]);
        for(let j=0;j<8;j++) {
          const a=(j+0.5)*Math.PI/4, g=ctx.LK.frame(...f.P(u,-1.4),a);
          for(const [y,s] of [[9.05,1.93],[12.85,3.5],[17.04,0.35]])
            put(gothic,box(g,0,0.93,y,0.32,s,0.055));
        }
      }
    }
  });

  function rowhouse(b,id,dir,roof,tint,kind,flank,back) {
    const {put,base,on} = parcel(b,dir,back);
    const h = ENCLEK_FRONTAGES_CURATION[id].h;
    const depth = Math.min(...edges(base).map(e=>e.l));
    const stall = kind==='murni' || kind==='corner' || kind==='stall';
    const setback = Math.min(stall?1.58:1.15,depth*0.34);
    const walls = retreat(base,dir,setback);
    const {f,w,part,pot} = on(walls,dir), hw=w/2;
    const flat = roof==='flat';
    const rise = flat?0.43:Math.min(depth*0.145,h>4?1.3:0.66);
    const eave = h-rise;
    const wall = color[tint];
    put(wall,ext([walls],0.235,eave-0.12));
    put(slate,ext([base],eave-0.12,eave));
    if(flat) {
      put(wall,hollowParapet(base,eave,h-0.09,0,0.18));
      put(pale,hollowParapet(base,h-0.09,h,0.025,0.23));
      put(deck,ext([safeInset(base,0.25)],eave-0.035,eave+0.036));
    } else if (roof==='hip') {
      put(tile,polyLimasan(base,eave,rise,0,depth*0.38,2));
    } else {
      const [a,c,d,e] = base;
      const [p,q,r,s]=dist(a,c)<dist(a,e)?[a,c,d,e]:[c,d,e,a];
      const A=xyz(p,eave), B=xyz(q,eave), C=xyz(r,eave), D=xyz(s,eave);
      const near=mix(p,q,0.5), far=mix(s,r,0.5);
      const M=xyz(near,h), N=xyz(far,h);
      put(roof==='tile'?tile:(tint==='stone'?path:zinc),tris([...quad(A,M,N,D),...quad(M,B,C,N)]));
      put(wall,tris([A,M,B,D,C,N],true));
      const line = ctx.LK.frame(...near,Math.atan2(far[1]-near[1],far[0]-near[0]));
      const len=dist(near,far);
      put(roof==='tile'?brick:slate,box(line,len/2,0,h-0.04,len-0.09,0.095,0.145));
    }
    const balcony = h>=7 && ['blind','check','rail','gate'].includes(kind);
    const bays = Math.max(1, Math.min(4,Math.floor(w/1.74)));
    const door = w<3.4 ? 0 : -hw+Math.min(1.13,w*0.26);
    const glazing = (p,u,y,width) => {
      p(window,u,0.018,y,width,1.28,0.08);
      p(slate,u,0.083,y,0.07,1.30,0.07);
      p(pale,u,0.062,y-0.08,width+0.16,0.115,0.16);
    };
    for(let j=1;j<h/3.5;j++) {
      for(let i=0;i<bays;i++) {
        const u = -hw+(i+0.5)*w/bays;
        if(balcony && j===1 && i===0) {
          part(iron,u,0.03,3.5,1.04,2.3,0.11);
          part(wood,u,0.094,3.5,0.91,2.18,0.066);
        } else glazing(part,u,j*3.5+0.82,Math.min(1.39,w/bays*0.72));
      }
      if(!balcony || j>1)part(pale,0,0.064,j*3.5-0.15,w-0.21,0.18,0.23);
    }
    if (flank) {
      const side = on(walls,flank);
      const count=Math.max(1, Math.round(side.w/3.6));
      for(let j=0;j<h/3.5;j++) for(let i=0;i<count;i++) {
        glazing(side.part,side.w*((i+0.5)/count-0.5),1.01+j*3.5,Math.min(1.55,side.w/count*0.56));
      }
    }
    const rail = (u,v,y,width) => {
      const n=Math.ceil(width/0.48);
      part(iron,u,v,y+0.85,width+0.05,0.075,0.065);
      // Open-ended balusters batched as one run; ends seat in the bottom and top rails.
      const pickets = [];
      for(let i=0;i<=n;i++) {
        const x = u-width/2+i*width/n;
        const pts = [[x-0.032,v+0.025],[x+0.032,v+0.025],[x,v-0.035]];
        for(let j=0;j<3;j++) {
          const a = pts[j], b = pts[(j+1)%3];
          pickets.push(...quad(f.P3(...a,y),f.P3(...b,y),f.P3(...b,y+0.88),f.P3(...a,y+0.88)));
        }
      }
      put(iron,tris(pickets));
    };
    const lip=setback*0.84;
    if(balcony) {
      const span = w-0.54;
      part(wall,0,lip*0.5-0.015,3.19,span+0.14,0.31,lip+0.10);
      rail(0,lip,3.5,span);
      for (const sign of [-1,1])part(iron,sign*span/2,lip/2,4.35,0.06,0.075,lip);
      if (kind==='blind')part(path,0,lip-0.07,4.29,span-0.09,eave-4.43,0.06);
      if (kind==='gate') {
        for(const u of [-0.18,0,0.18])pot(u*w,lip*0.64,3.51,0.15);
        part(wood,0,lip-0.08,0.32,span,1.26,0.082);
        rail(0,lip-0.08,1.04,span);
      }
    }
    if(kind==='check') {
      // No. 21: checkerboard entry, striped dado, bowed rain hood.
      const checker=[];
      for(let j=0;j<3;j++)for(let i=0;i<16;i++)if((i+j)%2) {
        const u=(i-8)*0.34, v=j*0.34, P=(x,z)=>f.P3(x,z,0.246);
        checker.push(...quad(P(u,v),P(u+0.34,v),P(u+0.34,v+0.34),P(u,v+0.34)));
      }
      put(pale,tris(checker));
      for(let i=0;i<4;i++)part(slate,0,0.018,0.35+0.19*i,w-0.27,0.076,0.067);
      const skin=[];
      for(let i=0;i<5;i++) {
        const pt=(s,t)=>f.P3(door+s,0.06+t*0.91,2.87-0.26*t*t);
        skin.push(...quad(pt(-0.83,i/5),pt(0.83,i/5),pt(0.83,(i+1)/5),pt(-0.83,(i+1)/5)));
      }
      put(zinc,tris(skin,true));
    }
    if (stall) {
      const span = Math.min(4.5,w-0.6);
      const mid = kind==='corner'?hw-span/2-0.28:0;
      const v=lip*0.95;
      part(iron,mid,0.043,0.235,span-0.11,2.38,0.14);
      part(wood,mid+span*0.13,0.6,0.24,span*0.6,0.75,0.62);
      part(pale,mid+span*0.13,0.61,0.99,span*0.63,0.084,0.71);
      for(let j=0;j<2;j++) {
        const u=mid+span*0.14;
        part(zinc,u,0.4,1.38+0.42*j,span*0.54,0.074,0.42);
        for(let i=0;i<4;i++)part([cream,red,blue,wood][(i+j)%4],u+(i-1.5)*0.32,0.47,1.454+0.42*j,0.275,0.19,0.22);
      }
      for(const s of [-1,1]) {
        part(iron,mid+s*span*0.27+span*0.14,0.48,1.06,0.055,0.82,0.055);
        part(slate,mid+s*(span/2-0.08),v,0.235,0.085,2.57,0.085);
      }
      const P=(s,d)=>f.P3(mid+s*span/2,d,3.03-0.185*d);
      put(kind==='murni'?pale:gothic,tris(quad(P(-1,0),P(1,0),P(1,v),P(-1,v)),true));
      if(kind==='murni') {
        part(yellow,mid,v,2.23,span-0.2,0.57,0.081);
        text(red,'NASI UDUK KUNING MURNI',f,mid,v+0.04,2.405,Math.min(0.2,(span-0.38)/20),b.fid,0.041,0.051);
      } else {
        part(gothic,mid,v,2.42,span,0.4,0.08);
        if(kind==='corner') {
          const [a,c]=[mid+span/2-0.55,mid+span/2-0.03];
          put(blue,tris(quad(f.P3(a,v,2.43),f.P3(c,v,2.43),f.P3(c,v+0.16,0.5),f.P3(a,v+0.16,0.5)),true));
          for(let i=0;i<3;i++)part(wood,mid+0.15+i*0.44,v-0.17,0.235,0.395,0.32,0.37);
          for(let i=0;i<3;i++)glazing(part,-hw+1.48+i*2.68,1.04,1.62);
        }
      }
      return;
    }
    part(slate,door,0.054,0.235,1.11,2.39,0.12);
    part(wood,door,0.115,0.245,0.96,2.09,0.071);
    part(window,door,0.119,2.4,0.92,0.15,0.068);
    part(stone,door,0.23,0.235,1.145,0.096,0.46);
    if(w>3.4) {
      const span=hw-door-1.17;
      glazing(part,door+0.78+span/2,1.11,Math.min(2.05,span-0.1));
      if(kind==='grill')rail(hw-0.38-span/2,lip,0.235,span);
      if(kind==='rail' || kind==='blind')pot(hw-0.61,0.53,0.235,0.21);
    }
    if(kind==='cart') {
      // One cart per kerb, drawn within the private apron, not on the lane.
      const u=hw-1.07;
      part(green,u,0.59,0.39,1.18,0.69,0.55);
      for(const s of [-1,1])part(slate,u+s*0.48,0.6,0.235,0.095,1.6,0.095);
      part(zinc,u,0.61,1.82,1.43,0.092,0.76);
      part(blue,u,0.61,1.06,1.22,0.085,0.64);
    }
  }

  // Explicit street face, roof, plaster, entrance, optional exposed side,
  // and only where needed a measured offset to clear Enclek III asphalt.
  for (const [id,dir,roof,tint,kind,side,trim] of [
    // XIII and XIV
    ['w501954568','E','flat','white','check','S'],
    ['w501954569','E','sheet','blue','blind'],
    ['w501954570','E','flat','cream','murni'],
    ['w501954572','E','hip','cream','gate'],
    ['w501954575','E','sheet','stone','rail'],
    ['w501954576','E','sheet','stone','grill'],
    ['w501954601','E','flat','pale','rail'],
    ['w501954600','N','flat','stone','grill','E',1.32],
    ['w501954702','E','flat','pale','corner','N'],
    ['w501954701','E','sheet','cream','stall'],
    ['w496828137','E','sheet','brick','grill'],
    ['w496828100','E','hip','pale','rail'],
    ['w496828167','S','sheet','cream','grill'],
    // IV
    ['w501954567','S','sheet','stone','blind'],
    ['w501954579','S','tile','mint','rail'],
    ['w501954580','S','tile','pale','gate'],
    ['w501954578','S','sheet','cream','grill'],
    ['w501954586','S','hip','cream','gate','W'],
    ['w501954703','N','sheet','stone','rail'],
    ['w501954704','N','tile','blue','grill'],
    ['w501954708','N','sheet','mint','blind'],
    ['w501940764','N','tile','brick','grill'],
    ['w501940694','S','sheet','cream','grill'],
    ['w501940695','S','tile','pale','grill'],
    ['w501940696','S','sheet','stone','grill'],
    ['w501940701','S','tile','cream','grill'],
    // West alley and III
    ['w501954587','W','tile','pale','rail'],
    ['w501954590','W','sheet','brick','grill'],
    ['w501954592','W','sheet','stone','grill'],
    ['w501954598','W','tile','cream','grill'],
    ['w501954599','W','sheet','stone','grill'],
    ['w501954605','W','tile','brick','grill','N'],
    ['w501954643','E','sheet','cream','grill'],
    ['w501954644','E','tile','stone','grill'],
    ['w501954639','E','sheet','pale','rail'],
    ['w501954637','E','tile','cream','grill'],
    ['w501954636','N','sheet','pale','rail'],
    ['w501954647','N','flat','stone','gate'],
    ['w501954603','N','sheet','pale','grill'],
    ['w501954604','N','tile','brick','rail'],
    ['w501954602','N','sheet','cream','cart',null,0.86],
    ['w501954606','S','sheet','stone','cart','E'],
    ['w501954607','S','tile','cream','grill'],
  ]) addDet(id,b=>rowhouse(b,id,dir,roof,tint,kind,side,trim));
  if (ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs('enclek-frontages',shrubs);
  else (globalThis.__EXTRA_SHRUBS ||= []).push(...shrubs);
}

import { civicKit } from './civic-kit.js';

// Map: https://www.google.com/maps/@-6.16916,106.8188,185m/data=!3m1!1e3
// Street view: https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.16950,106.81860&heading=357&pitch=27&fov=90
// Grha Baramulti, A-8: https://cms.mitrabaraadiperdana.co.id/storage/files/MBAP%20-%20Resume%20RUPST.pdf
// A-5 https://sdianmandiri.co.id/contact/ and A-11 https://asuransiramayana.co.id/hubungi-kami/klaim
// confirm the complex, NOT individual door locations. Avoid assigning tenancy
// to either unnamed OSM record. Dimensions of trim, roof plant and doors inferred.
export function initHarmoniPlazaCampus(ctx) {
  const { LMK, addDet, edges, box, cyl, ext, stoneLM, matAndesite, w1SkyGlass } = ctx;
  const { safeInset, frame, offR, hollowParapet } = ctx.LK;
  const { outward, white, cream, deck, iron, glass, text, solid } = civicKit(ctx);
  const sand = solid(0xb08a63,'hpSandstone',.7);
  const bronze = solid(0x674e3e,'hpBronze',.51,.29);
  const silver = solid(0xbac3c5,'hpAluminium',.37,.56);
  const slate = solid(0x4c5964,'hpSlate',.55,.2);
  const faces = ring => edges(ring,1).map(e=>({...outward(e,ring),L:e.l}));
  function facing(fs,x,z){
    return fs.reduce((a,b)=>Math.hypot(a.cx-x,a.cz-z)<Math.hypot(b.cx-x,b.cz-z)?a:b);
  }
  const batch = fid => (m,g)=>LMK.put(m,g,fid);

  // Preserve the surveyed index and native polygon. Only two corners get
  // a local setback where filleted service lanes cut into the packed shell.
  function settle(ring,x,z,dx,dz) {
    return ring.map(p=>Math.hypot(p[0]-x,p[1]-z)<.6?[p[0]+dx,p[1]+dz]:p);
  }
  function cap(put,ring,y) {
    put(slate,ext([ring],y-.29,y));
    put(deck,ext([safeInset(ring,.16)],y-.08,y+.07));
    put(cream,hollowParapet(ring,y-.13,y+.76,.04,.27));
    put(silver,hollowParapet(ring,y+.75,y+.84,.095,.38));
  }
  function louvres(put,f,x,z,y,width,depth,h){
    put(iron,box(f,x,z,y,width,h,depth));
    for(let i=0;i<5;i++) put(slate,box(f,x,z,y+.14+i*(h-.34)/4,width+.13,.105,depth+.13));
    put(silver,box(f,x,z,y+h,width+.36,.16,depth+.36));
  }
  function lobby(put,f,w,d,label,fid){
    // Passengers alight on the service loop, not the busway.
    put(stoneLM,box(f,0,d*.5,-.15,w+.8,.383,d+.4));
    put(glass,box(f,0,.005,.23,w-.35,3.04,.18));
    for(const s of [-1,1]){
      put(sand,box(f,s*(w/2-.14),.04,.23,.46,3.14,.47));
      put(silver,box(f,s*(w*.2),.135,.23,.11,3.04,.14));
      put(bronze,box(f,s*.15,.16,1.04,.065,.69,.09));
      put(stoneLM,cyl(...f.P(s*(w/2-.4),d-.33),.23,3.02,.16,.14,10));
      put(iron,box(f,s*(w/2-.38),.24,2.3,.15,.55,.18));
    }
    put(iron,box(f,0,.15,.23,.075,3.05,.1));
    put(bronze,box(f,0,d/2,3.17,w+.62,.22,d+.33));
    put(sand,box(f,0,d/2,3.39,w+.76,.38,d+.49));
    put(cream,box(f,0,d/2,3.77,w+.92,.13,d+.61));
    if(label) text(white,label,f,0,d+.26,3.395,.29,fid,.07);
  }

  addDet('w121986330',({baseRing,ring,fid})=>{
    const put=batch(fid), r=settle(baseRing||ring,-962,-1623.5,-.7,.36);
    const fs=faces(r), H=28;
    // Eight floors. Match the rounded return, separating the silver nosing
    // from the recessed blue glazing and the heavier ground-floor plinth.
    put(matAndesite,ext([safeInset(r,.14)],-.15,.5));
    put(glass,ext([safeInset(r,.28)],.49,4.16));
    put(w1SkyGlass,ext([safeInset(r,.19)],4.12,H-.1));
    for(let k=0;k<7;k++){
      const y=4.04+k*(H-4.04)/7;
      put(slate,ext([safeInset(r,.07)],y,y+.44));
      put(silver,ext([r],y+.35,y+.55));
    }
    for(const f of fs){
      const n=Math.max(1,Math.round(f.L/3.35));
      for(let i=0;i<n;i++){
        const u=f.L*((i+.5)/n-.5);
        put(iron,box(f,u,-.18,.43,.1,H-.58,.17));
        if(f.L>10&&i%3===0) put(cream,box(f,u,-.08,.08,.42,H-.15,.31));
      }
    }
    const door=facing(fs,-975.5,-1612.5);
    lobby(put,door,5.18,3.8,'GRHA BARAMULTI',fid);
    for(const s of [-1,1]) {
      put(iron,cyl(...door.P(s*2.65,3.81),.23,.78,.079,.079,8));
      put(silver,cyl(...door.P(s*2.65,3.81),1.01,.08,.086,.086,8));
    }
    cap(put,r,H);
    // Long parallel grey roof strips, with an open perimeter service path.
    const f=frame(-986,-1637,Math.atan2(37.5,25));
    put(slate,box(f,0,0,H+.07,34,.38,14.2));
    for(let i=-6;i<=6;i++) put(deck,box(f,0,i*1.05,H+.45,33.92,.12,.115));
    louvres(put,f,-4,10.1,H+.07,8.2,3.6,1.92);
  });

  addDet('w121986292',({baseRing,ring,fid})=>{
    const put=batch(fid), r=baseRing||ring, fs=faces(r);
    const front=facing(fs,-1003,-1579);
    // Packed OSM lv=12. One setback at the crown, not a generic terraced
    // apartment. The office glazing wraps onto the short end walls.
    put(matAndesite,ext([r],-.15,.4));
    put(glass,ext([safeInset(r,.29)],.4,4.62));
    put(sand,ext([offR(r,.28)],3.95,4.52));
    put(bronze,ext([offR(r,.34)],4.47,4.69));
    put(cream,ext([offR(r,.2)],4.69,4.82));
    put(w1SkyGlass,ext([safeInset(r,.12)],4.8,40.95));
    for(let i=1;i<=10;i++){
      const y=4.78+i*3.26;
      put(slate,ext([r],y-.34,y+.06));
      put(silver,ext([offR(r,.08)],y,y+.18));
    }
    for(const f of fs) {
      const n=Math.round(f.L/2.94);
      for(let i=0;i<n;i++){
        const u=f.L*((i+.5)/n-.5);
        put(iron,box(f,u,-.09,4.82,.083,36,.16));
        if(f!==front||Math.abs(u)>6.1) put(sand,box(f,u,-.08,.26,.36,3.86,.5));
      }
      for(const s of [-1,1]) put(silver,box(f,s*(f.L/2-.44),-.08,4.7,.64,36.55,.31));
    }
    put(white,box(front,-7.55,.08,4.57,1.4,37.93,.42));
    put(silver,box(front,-7.55,.31,4.62,.41,37.81,.12));
    lobby(put,front,10.5,2.75,null,fid);
    // Keep the western rest strip substantially clear of the motor loop.
    for(const u of [-16.1,-11.7]) {
      put(stoneLM,box(front,u,1.5,-.15,3.58,.366,2.63));
      for(const i of [-1,1]) put(iron,box(front,u+i*.88,1.18,.21,.16,.38,.58));
      for(const v of [.92,1.15,1.38]) put(bronze,box(front,u,v,.59,2.53,.092,.18));
    }
    put(cream,ext([offR(r,.18)],40.73,41.11));
    const crown=safeInset(r,1.06);
    put(slate,ext([crown],41.1,42));
    cap(put,crown,42);
    for(const f of faces(crown)){
      const n=Math.round(f.L/2);
      for(let i=0;i<n;i++) put(silver,box(f,f.L*((i+.5)/n-.5),.16,41.1,.13,1.73,.42));
    }
    louvres(put,front,-5,-8.5,42.07,11,5.4,2.18);
    for(const u of [4.6,8.6,12.6]){
      put(silver,box(front,u,-8.5,42.07,3.1,.93,3.53));
      put(iron,cyl(...front.P(u,-8.5),43,.15,1.14,1.14,16));
    }
  });

  addDet('w493644114',({baseRing,ring,fid})=>{
    const put=batch(fid),r=settle(baseRing||ring,-912,-1612,-1.38,-2.28);
    const fs=faces(r),front=facing(fs,-935,-1598);
    // East row: shallow sidewalk. Recess the entries and the upper bays;
    // do not project the whole building into the narrowing service lane.
    put(matAndesite,ext([r],-.15,.34));
    put(glass,ext([safeInset(r,.47)],.33,10.4));
    for(const y of [3.27,6.76]) put(cream,ext([safeInset(r,.06)],y,y+.75));
    for(const f of fs){
      const n=f===front?8:Math.round(f.L/5.8),w=f.L/n;
      for(let i=0;i<n;i++){
        const x=w*(i+.5-n/2),tone=[cream,white,sand,white,deck][i%5];
        put(tone,box(f,x-w/2+.2,-.27,.09,.41,10.54,.56));
        put(iron,box(f,x,-.42,.31,.092,9.95,.16));
        if(f!==front) continue;
        for(const s of [-1,1]) put(tone,box(f,x+s*w*.32,-.26,3.7,.2,6.56,.5));
        const d=i<4?1.02:.44;
        put(tone,box(f,x,.015,3.06,w-.17,.71,.24));
        put(slate,box(f,x,d/2-.16,2.87,w-.23,.21,d+.4));
        put(cream,box(f,x,d-.06,2.86,w-.21,.15,.11));
        put(stoneLM,box(f,x,.03,-.15,w-.13,.382,.91));
        if(i<4) put(iron,box(f,x,1.12,.16,w-.3,.042,.12));
        if(i%3!==1) louvres(put,f,x,-4.92,10.57,2.7,1.84,1.02);
        put(tone,box(f,x-w/2+.27,-7.2,10.54,.23,.44,12.5));
      }
    }
    cap(put,r,10.5);
  });
}

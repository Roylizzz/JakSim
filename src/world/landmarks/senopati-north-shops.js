import { northShopCarriers, buildNorthYard } from './senopati-north-yards.js';
import * as THREE from 'three';
import { PLINTH_EMBED_Y, strutBetween } from '../arch/tectonic-kernel.js';
import { measure3DText, put3DText } from './text-3d.js';

// Shopfronts on the north side of Senopati; Bluebell opens the *other* way,
// onto Tulodong Atas. See docs/research/senopati-north-shops.md for sources.
// The two atlases start their contours on different vertices. Select the
// actual end wall by normal, then work in street-facing (u, v) metres.
export function buildSenopatiNorthShops(ctx, sites, m) {
  const { frame, edges, box, cyl, ext, safeInset, hollowParapet } = ctx.LK;
  const planting = [];
  const carriers = northShopCarriers(ctx.ROADS);
  for (const [id, shop, height, reach] of sites) ctx.addDet(id, ({ fid, ring }) => {
    const alley = shop === 'bluebell';
    const [nx,nz] = alley ? [.24,-.97] : [-.40,.916];
    const walls = edges(ring, 3);
    const front = walls.find(e => e.n[0]*nx + e.n[1]*nz > .97);
    if (!front) throw new Error('Missing shopfront on ' + id);
    const f = frame(...front.fr.P(front.l/2,0), front.fr.a + Math.PI);
    const w = front.l;
    const depth = -Math.min(...ring.map(([x,z]) => (x-f.cx)*f.v[0] + (z-f.cz)*f.v[1]));
    const put = (mat, g) => ctx.LMK.put(mat, g, fid);
    const part = (mat, ...a) => put(mat, box(f,...a));
    const post = (mat, u,v,y,h,r) => put(mat,cyl(...f.P(u,v),y,h,r,r,8));
    const slab = (mat, r, y0,y1) => put(mat, ext([r], y0,y1));
    const brace = (mat, a,b,size) => put(mat, strutBetween(f.P3(...a),f.P3(...b),size,size));
    const run = (n,fn) => { for(let i=0; i<n; i++) fn(i); };
    // Profile in the vertical wall plane. Returns, lips and logos have depth.
    function profile(mat, shape, u, v, y, d) {
      const geo = new THREE.ExtrudeGeometry(shape,{depth:d, bevelEnabled:false, curveSegments:8});
      put(mat,geo.translate(u,y,v).rotateY(f.ry).translate(f.cx,0,f.cz));
    }
    function letters(text,mat,u,v,y,size,maxW) {
      const h = Math.min(size, maxW / measure3DText(text,1,.105));
      const [x,z] = f.P(u,v);
      put3DText(ctx.LMK,mat,text,x,y,z,...f.v,h,.075,fid,.105,.034);
    }
    // Glass closes each mullion channel at the back; header and sill
    // close both ends. Retain the exposed front and both reveal faces.
    function channel(fr,mat,u,v,y,span,h,d) {
      const {quad,tris}=ctx.LK;
      const verts=[];
      const a=u-span/2,b=u+span/2;
      for (const [x,z,X,Z] of [[a,v-d,a,v],[a,v,b,v],[b,v,b,v-d]]) {
        verts.push(...quad(fr.P3(x,z,y),fr.P3(X,Z,y),fr.P3(X,Z,y+h),fr.P3(x,z,y+h)));
      }
      put(mat,tris(verts));
    }
    function lights(u, v, y, width, h, n, trim=m.dark) {
      part(m.glass,u,v-.09,y,width,h,.17);
      for (const dy of [0,h]) part(trim,u,v,y+dy-.05,width+.09,.10,.105);
      run(n+1, i => channel(f,trim,u+width*(i/n-.5),v+.069,y,.076,h,.12));
    }
    function entrance(u, v=-.31) {
      lights(u,v,.57,1.85,2.71,2);
      for (const side of [-1,1]) {
        part(m.bronze,u+side*.17,v+.106,1.46,.047,.63,.082);
        part(m.dark,u+side*.97,v-.03,.54,.134,2.83,.32);
      }
      part(m.stone,u,v/2,.53,2.06,.065,Math.abs(v)+.15);
    }
    function tray(u,v,size) {
      part(m.stone,u,v,.54,size,.45,.74);
      part(m.soil,u,v,.96,size-.12,.063,.62);
      const n=Math.max(1,Math.floor(size/.54));
      run(n,i=>{
        const [x,z] = f.P(u+((i+.5)/n-.5)*size,v);
        planting.push([x,1.01,z,f.a+.31*i,.56,.52+(i%3)*.085,.58,.21,.41,.14,
          i%3===1?'shrubPucuk':'shrub']);
      });
    }
    function bench(u,v,len) {
      for (const s of [-1,1]) part(m.dark,u+s*len*.37,v,.54,.11,.44,.43);
      run(3,i=>part(m.teak,u,v+(i-1)*.19,.97,len,.074,.164));
    }
    function awning(u, span, y, d, mat) {
      part(mat,u,(d-.46)/2,y,span,.136,d+.46);
      part(m.dark,u,d-.04,y-.124,span,.136,.088);
      for(const s of [-1,1]){
        const a = u+s*(span/2-.23);
        brace(m.dark,[a,-.15,y+.59],[a,d-.2,y+.1],.056);
      }
    }
    function parking(side) {
      const u=side*(w/2-1.64);
      for(const du of [-1.22,1.22]) part(m.cream,u+du,reach-2.56,.524,.065,.022,4.72);
      part(m.stone,u,reach-4.26,.53,1.63,.142,.19);
      for (const s of [-1,1]) part(m.gold,u+s*.45,reach-4.26,.656,.21,.029,.17);
    }

    const yard=buildNorthYard(ctx,m,carriers,{shop,f,w,reach,id,fid,slab,bench,tray,plants:planting});
    if(!yard) {
      // The other three addresses and atlas previews without roads.
      const apron=[[-w/2+.08,0],[w/2-.08,0],[w/2-.08,reach],
        [shop==='jiwa'?-2.93:-w/2+.08,reach]];
      if(shop==='jiwa') apron.push([-w/2+.08,2.86]);
      slab(m.concrete,apron.map(p=>f.P(...p)),PLINTH_EMBED_Y,.53);
      part(m.trim,alley?1.42:shop==='pantja'?1.12:0,reach/2,.513,1.92,.045,reach);
    }
    // Structural returns and glass are inset; do not extrude a solid wall
    // through the recessed door or let fins continue across the threshold.
    const cocoa=shop==='rr', coffee=shop==='anomali', pub=shop==='bluebell';
    const arch=shop==='pantja', gym=shop==='f45', burger=shop==='flip';
    const blind=shop==='court' || shop==='studio';
    const wall = coffee || burger ? m.brick : arch || gym ? m.navy :
      cocoa ? m.corten : pub ? m.wood : shop==='studio' ? m.tile : m.cream;
    const eave = height - (coffee ? 1.22 : .44);
    const inner=safeInset(ring,.62);
    slab(m.stone,ring,PLINTH_EMBED_Y,.57);
    slab(m.glass,inner,.565,eave-.11);
    for (const edge of walls) {
      if (edge===front) continue;
      const side = frame(...edge.fr.P(edge.l/2,0),edge.fr.a+Math.PI);
      const pitch = (eave-.52)/(height>=10.5?3:2);
      for (let y=.56; y<eave-.6; y+=pitch) {
        put(wall,box(side,0,-.34,y,edge.l-.18,.92,.45));
      }
      const bays = Math.ceil(edge.l/3.52);
      run(bays+1,i=>channel(side,wall,(i/bays-.5)*(edge.l-.52),-.055,
        1.44,.34,eave-1.49,.65));
    }
    for(const s of [-1,1]) part(wall,s*(w/2-.22),-.33,.54,.34,eave-.54,.78);
    slab(m.slate,ring,eave-.22,eave);
    if(coffee){
      // Low corrugated double pitch with a projecting eave and ridge cap.
      const half=w/2+.13, length=depth+1.33;
      const fall=height-eave-.16, slope=Math.atan2(fall,half);
      for(const s of [-1,1]){
        const panel = new THREE.BoxGeometry(Math.hypot(half,fall),.13,length)
          .rotateZ(-s*slope).translate(s*half/2,eave+fall/2,1.16-length/2)
          .rotateY(f.ry).translate(f.cx,0,f.cz);
        put(m.silver,panel);
        run(9,i=>{
          const u=s*(i+.5)*half/9, y=eave+fall*(1-Math.abs(u)/half)+.073;
          part(m.stone,u,1.16-length/2,y,.055,.054,length);
        });
      }
      part(m.dark,0,1.16-length/2,height-.18,.21,.18,length);
      const gable=new THREE.Shape();
      gable.moveTo(-half,0); gable.lineTo(0,fall); gable.lineTo(half,0); gable.closePath();
      for(const v of [-depth,-.16]) profile(m.corten,gable,0,v,eave-.015,.16);
    } else {
      put(wall,hollowParapet(ring,eave-.08,height,0,.23));
      // Service lanterns and drained covers sit below parapet height.
      const u=(gym||cocoa||blind?-1:1)*w*.22;
      const len=arch||pub ? 2.7 : 4.4, v=-depth*.62;
      if (pub || arch || shop==='studio') {
        part(m.dark,u,v,eave-.015,2.44,.215,len);
        part(m.silver,u,v,eave+.19,2.32,.092,len-.14);
        run(5,i=>part(m.stone,u,v+(i-2)*len*.17,eave+.275,2.33,.063,.095));
      } else if (shop==='jiwa'||shop==='giora'||cocoa) {
        const span=w*(cocoa ? .63 : .45);
        part(m.stone,0,v,eave-.025,span,.249,2.04);
        part(m.glass,0,v,eave+.21,span-.23,.082,1.88);
        run(4,i=>part(m.silver,span*(i-1.5)/4,v,eave+.283,.07,.08,1.94));
      } else {
        const n=gym?4:3;
        run(n,i=>part(m.silver,u,(i-(n-1)/2)*.95+v,eave-.045,2.77,.18,.88));
      }
      if (gym||burger||cocoa) {
        part(m.trim,-u,-depth*.38,eave-.02,2.64,.33,2.17);
        for (const s of [-1,1]) post(m.dark,-u+s*.63,-depth*.38,eave+.295,.085,.49);
      }
    }

    if (shop==='jiwa') {
      // Three operators share one atlas roof: distinct openings, no separate
      // pretend buildings. Only the coffee corner has a deep recessed porch.
      const l=-w*.315, r=w*.315;
      lights(0,-.39,4.77,w-.94,2.19,9,m.stone);
      part(m.cream,0,-.18,7.01,w-.24,.45,.51);
      part(m.dark,0,-.11,3.29,w-.12,1.43,.76);
      entrance(0); entrance(l); entrance(r);
      for(const u of [-5.97,-3.23,-1.55,1.55,3.23,5.97]) lights(u,-.32,.79,1.02,2.44,1);
      for(const s of [-1,1]) part(m.cream,s*2.39,-.08,.56,.36,2.85,1.02);
      part(m.red,0,.29,3.68,4.22,.76,.124);
      letters('Janji Jiwa',m.cream,0,.353,3.83,.50,3.98);
      letters('CULTURE',m.cream,1.19,.27,3.40,.19,1.79);
      letters('LE GOURMET',m.cream,r,.27,3.81,.40,3.94);
      letters('APOTIK',m.cream,l,.27,3.8,.39,3.36);
      awning(0,4.74,3.27,1.73,m.stone);
      tray(1.81,1.64,1.13); tray(-1.72,1.64,1.18);
      if(!yard) bench(2.29,2.96,2.13);
    } else if(coffee) {
      lights(0,-.20,4.65,w-.63,eave-4.88,8);
      part(m.dark,0,-.124,6.23,w-.56,.10,.136);
      part(m.corten,0,-.07,3.56,w,.97,.69);
      letters('ANOMALI COFFEE',m.red,0,.275,3.79,.57,w-.95);
      entrance(0);
      for(const s of [-1,1]){
        part(m.brick,s*2.65,-.19,.56,3.16,.71,.62);
        lights(s*2.65,-.13,1.31,3.05,2.19,3);
        tray(s*3.55,s===1?1.69:2.32,1.39);
      }
      bench(-2.47,1.09,2.56);
      // Two small framed inserts on the brick return. Do not turn a
      // changing drinks promotion into a permanent tenant or text label.
      for(const u of [-3.53,-2.83]) {
        part(m.dark,u,.003,1.64,.65,1.12,.095);
        part(m.cream,u,.058,1.72,.52,.95,.033);
        part(u<-3?m.corten:m.red,u,.079,2.05,.44,.51,.028);
        for(const h of [1.92,1.81]) part(m.wood,u,.083,h,.33,.042,.026);
      }
    } else if(cocoa) {
      lights(0,-.41,4.21,w-.64,eave-4.48,6,m.wood);
      // Screen carried off the glass; alternating battens let the windows
      // read behind it instead of painting a brown band across the front.
      run(21,i=>part(i%2?m.teak:m.corten,(i-10)*(w-.75)/20,-.056,4.16,.152,eave-4.24,.38));
      run(9,i=>part(m.wood,0,-.12,4.28+i*(eave-4.69)/8,w-.52,.112,.23));
      part(m.wood,0,.164,4.42,w-.98,.98,.10);
      letters('THE RR CHOCOLATE',m.cream,0,.214,4.68,.51,w-1.44);
      part(m.corten,0,.70,3.65,w-.12,.52,2.24);
      entrance(0);
      for(const s of [-1,1]) {
        lights(s*2.6,-.26,.66,3.05,2.92,2,m.bronze);
        tray(s*3.31,1.14,1.4);
      }
    } else if(shop==='giora'){
      // Shared coffee/barber address: one street entrance, small separate
      // tenant lettering, no second incompatible pin on the chocolate store.
      lights(0,-.43,4.75,w-.57,eave-5.08,4,m.trim);
      part(m.wood,0,-.08,3.50,w-.23,1.23,.57);
      letters('GIORA',m.cream,-1.98,.205,3.86,.57,3.21);
      letters('TOHANG',m.trim,2.01,.205,3.92,.40,3.13);
      entrance(0);
      for (const s of [-1,1]) lights(s*2.74,-.24,.78,3.16,2.59,2,m.wood);
      awning(-2.23,4.19,3.3,2.08,m.trim);
      tray(-2.9,2.85,2.71); bench(-2.87,2.25,2.51);
      for(const u of [-3.52,-1.98]){
        post(m.dark,u,1.32,.55,.73,.075);
        post(m.teak,u,1.32,1.26,.091,.42);
      }
      tray(3.66,1.25,1.32);
    } else if(gym||burger) {
      // Two neighbouring atlas contours maintain the same upper cornice
      // and sill lines for the Senopati 27–29 multi-tenant complex.
      for(const y of [4.33,7.37]){
        part(wall,0,-.16,y-.57,w-.22,.82,.68);
        lights(0,-.23,y+.32,w-.74,2.08,5,m.silver);
      }
      part(wall,0,-.23,9.83,w-.36,eave-9.75,.71);
      entrance(0);
      for(const s of [-1,1]) lights(s*w*.28,-.25,.77,w*.32,2.74,2);
      if(gym){
        part(m.navy,0,-.036,3.36,w-.55,1.37,.62);
        part(m.red,0,.314,3.51,2.53,1.08,.125);
        letters('F45',m.cream,0,.377,3.68,.74,2.14);
        awning(0,4.93,3.21,1.84,m.stone);
        tray(-3.18,1.61,2.1);
        if(!yard) parking(1);
      }else{
        part(m.trim,2.37,.229,3.83,3.59,.69,.12);
        letters('RAI FITNESS',m.navy,2.37,.289,4,.32,3.25);
        // Red projecting roundel centred on its own pier, never over the door.
        part(m.cream,-2.60,.01,.55,2.33,3.23,.56);
        const circle = new THREE.Shape();
        circle.absarc(0,0,1.025,0,Math.PI*2,false);
        profile(m.red,circle,-2.60,.25,2.02,.192);
        for(const s of [-1,1]){
          const arc=new THREE.Shape();
          arc.absarc(0,0,.807,s*.84,s*2.30,s<0);
          arc.absarc(0,0,.694,s*2.30,s*.84,s>0);
          arc.closePath();
          profile(m.gold,arc,-2.60,.425,2.02,.085);
        }
        letters('FLIP',m.cream,-2.60,.443,2.01,.386,1.42);
        letters('BURGER',m.cream,-2.60,.443,1.63,.283,1.49);
        const strip=4.43/17;
        run(17,i=>{
          const u=1.46+(i-8)*strip, mat=i%2?m.cream:m.red;
          const g=new THREE.BoxGeometry(strip,.094,1.68).rotateX(.28)
            .translate(u,3.62,.52).rotateY(f.ry).translate(f.cx,0,f.cz);
          put(mat,g);
          part(mat,u,1.31,3.20,strip,.23,.088);
        });
        tray(3.37,2.43,1.91);
        if(!yard) parking(-1);
      }
    } else if(pub) {
      part(m.charcoal,0,-.17,3.36,w,1.54,1.04);
      part(m.cream,0,-.16,4.90,w-.18,eave-4.92,.61);
      for(const s of [-1,1]) lights(s*1.67,.18,5.43,2.11,1.68,2,m.wood);
      letters('THE',m.trim,1.38,.35,4.5,.196,1.12);
      letters('BLUEBELL',m.cream,1.38,.35,3.94,.423,3.71);
      letters('PUBLIC HOUSE',m.trim,1.38,.35,3.54,.17,2.78);
      entrance(1.42,-.39);
      lights(-1.6,-.28,1.62,3.84,1.71,2,m.wood);
      part(m.wood,-1.6,-.16,.53,3.96,1.1,.43);
      part(m.bronze,-1.6,.11,1.56,4.11,.11,.22);
      for(const u of [-.08,2.94]){
        part(m.trim,u,-.15,.55,.77,2.81,.42);
        part(m.wood,u,.087,.53,.79,1.08,.094);
        brace(m.bronze,[u,.02,2.72],[u,.31,2.54],.069);
        post(m.cream,u,.31,2.29,.261,.134);
      }
      tray(2.97,1.23,1.26); tray(-2.62,5.21,1.79);
      post(m.wood,-1.36,1.47,.53,1.01,.38);
      post(m.bronze,-1.36,1.47,1.52,.077,.52);
    } else if(arch) {
      const c=1.12, radius=2.724;
      lights(c,-.38,3.78,5.32,3.67,5);
      part(m.dark,c,-.15,3.28,5.69,.53,.58);
      part(m.navy,-3.19,-.06,.54,2.67,eave-.60,.71);
      letters('PANTJA',m.cream,-3.49,.295,5.30,.347,1.82);
      const a = new THREE.Shape();
      a.moveTo(-3.46,0); a.lineTo(-radius,0);
      a.absarc(0,3.93,radius,Math.PI,0,true);
      a.lineTo(radius,0); a.lineTo(3.46,0); a.lineTo(3.46,eave-.54);
      a.lineTo(-3.46,eave-.54); a.closePath();
      profile(m.brick,a,c,-.44,.54,1.14);
      part(m.brick,c,.43,eave-.31,6.92,.52,1.87);
      entrance(c);
      for(const s of [-1,1]) lights(c+s*1.87,-.28,.66,1.42,2.61,2);
      tray(-3.11,1.82,2.19); tray(3.33,1.82,1.43);
      // Operator lists the bakery at Pantja, not an independent building.
      part(m.bronze,-3.49,.31,1.68,1.76,.54,.106);
      letters('Dough Lab',m.cream,-3.49,.363,1.83,.231,1.62);
      bench(-3.06,2.66,2.18); parking(-1); parking(1);
    } else {
      // Unresolved tenancies: distinguish service court from shaded balcony,
      // but no promotional banners, fabricated business names or logos.
      const court=shop==='court';
      part(wall,0,-.27,3.39,w-.19,1.06,.77);
      lights(0,-.36,4.54,w-.74,eave-4.87,5,m.stone);
      entrance(0);
      for (const s of [-1,1]) {
        lights(s*w*.28,-.29,.81,w*.32,2.53,3,m.charcoal);
        if(!court) run(4,i=>part(m.wood,s*(1.23+i*.76),-.13,4.39,.134,eave-4.43,.53));
      }
      if(court) {
        awning(0,w-.23,3.35,2.26,m.silver);
        for (const s of [-1,1]) {
          part(m.dark,s*3.83,2.05,.54,.136,2.86,.136);
          parking(s);
        }
        tray(2.41,1.19,2.04);
      } else {
        part(m.trim,0,.38,4.12,w-.28,.23,1.88);
        part(m.dark,0,1.27,5.29,w-.46,.088,.10);
        run(12,i=>part(m.bronze,(i/11-.5)*(w-.59),1.27,4.31,.073,1.01,.081));
        tray(-3.29,1.06,1.57); tray(3.11,1.03,2.015);
      }
    }
  });
  if(planting.length) ctx.streetStreamer?.enqueueShrubs?.('senopati-north-and-bluebell',planting);
}

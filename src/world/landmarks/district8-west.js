/* District 8 west: atlas 0.5m parcel grid. References and confidence in
 * docs/research/d8-senopati.md. All coordinates are site-local metres,
 * +v points toward Senopati, except the Revenue court which faces north. */
export function district8West(ctx, m, sign) {
  const { frame, box, ext, quad, tris, hollowParapet, rect } = ctx.LK;
  const site = frame(-2442, 5089, .248);
  const bushes = [];
  const finishBeds = fid => {
    if (bushes.length) ctx.streetStreamer?.enqueueShrubs?.('d8w:'+fid, bushes.splice(0));
  };
  const put = (fid, mat, geo) => ctx.LMK.put(mat, geo, fid);
  const inFrame = (fid, f) => (mat, ...args) => put(fid, mat, box(f, ...args));

  // Beds are structural. Palm anchors are carried by the city's native tree
  // pipeline; the roof height is not a request for another ground tree.
  function bed(fid, f, u, v, y, w, depth, palms = false) {
    const b = inFrame(fid, f);
    b(m.stone, u, v, y, w, .48, depth);
    b(m.soil, u, v, y + .47, w - .25, .05, depth - .25);
    const count = Math.max(1, Math.floor(Math.max(w, depth) / 1.13)), rows = [];
    for (let i = 0; i < count; i++) {
      const t = (i + .5) / count - .5;
      const [x,z] = f.P(u + (w >= depth ? t*w : 0), v + (w < depth ? t*depth : 0));
      rows.push([x,y+.5,z,i*1.37,.85,.74,.8,.28,.44,.15,'shrubPucuk']);
    }
    bushes.push(...rows);
    if (palms) {
      const [x,z] = f.P(u,v);
      (ctx.state.EXTRA_TREES ||= []).push([x,z,'palem',.65,.31,3,y+.52]);
    }
  }

  function portal(fid, f, width, y = .23, h = 4.9) {
    const b = inFrame(fid, f);
    b(m.black, 0,-.48,y, width+.46,h+.22,1.28);
    b(m.cyan, 0,.21,y, width-.22,h-.15,.16);
    for (const u of [-.5,-.17,0,.17,.5])
      b(m.steel, width*u,.32,y, u === 0 ? .08 : .17,h,.23);
    b(m.steel,0,.34,y+h*.74,width,.12,.25);
    b(m.warm,0,.33,y+h-.06,width,.065,.18);
  }

  function officeDoor(fid, e, reach) {
    const f = frame(e.ef.ox,e.ef.oz,Math.atan2(-e.nx,e.nz));
    const b = inFrame(fid,f);
    portal(fid,f,8.8);
    b(m.stone,0,reach/2,.04,15.2,.19,reach);
    for (const s of [-1,1]) {
      b(m.steel,s*5.55,reach-.45,.23,.22,.78,.22);
      bed(fid,f,s*8.24,1.86,.08,1.4,3.5);
    }
    b(m.dark,0,reach-.17,.23,10.24,.02,.12);
    finishBeds(fid);
  }

  // A broad sunken fountain, not a traffic circle. Keep w915043563
  // intact; both the straight return and its eastern turn must remain open.
  function revenue(fid) {
    const f = frame(-2279.5,4835,.118), b = inFrame(fid,f);
    portal(fid, frame(...f.P(22,-.64),f.a+Math.PI),9.2);
    b(m.steel,22,-1.93,.04,18,.19,3.85);
    b(m.black,22,-2.14,5.76,19.7,.38,4.65);
    b(m.cyan,22,-2.19,6.14,19.3,.11,4.32);
    for (let u = 13; u <= 31; u += 1.5) b(m.steel,u,-2.2,5.53,.19,.27,4.58);
    for (const u of [11.2,32.8]) bed(fid,f,u,-1.47,.1,3.15,2.64,true);
    const oval = (rx,rz) => Array.from({length:24},(_,i)=>{
      const a = i*Math.PI/12;
      return f.P(29+rx*Math.cos(a),-19.8+rz*Math.sin(a));
    });
    put(fid, m.stone,ext([oval(7.5,3.85)],.07,.33));
    put(fid, m.black,ext([oval(6.72,3.03)],.32,.61));
    put(fid, m.water,ext([oval(6.45,2.76)],.61,.665));
    put(fid, m.dark,ext([oval(3.1,.92)],.665,.82));
    for (const u of [20,38.15]) bed(fid,f,u,-20,.11,2.5,7.1,true);
    b(m.black,20.1,-24.25,.1,3.66,5.34,.65);
    b(m.steel,20.1,-24.26,5.44,3.78,.19,.74);
    sign(f,20.1,-24.6,4.15,-1,'QNB',.82,.13,m.white,fid,{track:.1,embed:.055});
    for (let i=0;i<4;i++) b(m.steel,20.1,-24.61,.9+i*.8,3.27,.075,.08);
    finishBeds(fid);
  }

  // Paired rising curves divide the exposed plant courts. Two nested
  // sampled arcs keep the coping concentric instead of a row of boxes.
  function crown(fid,f,w,d,top,finish) {
    const b = inFrame(fid,f);
    b(m.soil,0,0,top-6.4,w,1,d);
    put(fid,finish,hollowParapet(rect(f,-w/2,w/2,-d/2,d/2),top-5.41,top-3.6,0,.52));
    for (const s of [-1,1]) {
      const arc = t => Array.from({length:15},(_,i)=>{
        const a = Math.PI*(i/14-.5);
        return f.P(s*(w*.43-t)*Math.cos(a),s*(d*.241+(d*.246-t)*Math.sin(a)));
      });
      const y = top - (s>0 ? 0 : 1.15);
      put(fid,finish,ext([[...arc(0),...arc(.72).reverse()]],top-5.43,y));
      put(fid,m.steel,ext([[...arc(-.08),...arc(.82).reverse()]],y,y+.13));
      b(m.dark,-s*3.15,s*d*.23,top-5.4,w*.42,2.3,d*.19);
      for (let i=-2;i<=2;i++) b(m.steel,-s*3.15+i*w*.08,s*d*.23,top-3.1,.27,.26,d*.19);
    }
  }

  function residence(fid,f) {
    const b = inFrame(fid,f);
    const W = f.L-1.75, D = f.W-1.65;
    const half = D/2, side = (W-11.6)/2, stride = (181.6-16)/39;
    b(m.smoke,0,0,16,W,165.6,D-4.8);
    for (const s of [-1,1]) {
      // Solid cheeks wrap the returns; individual balcony decks meet the
      // rear doors, with a central privacy wall and two clear glazing bays.
      b(m.glass,s*(side/2+5.8),0,16,side,165.6,D-.92);
      for (const u of [5.75,W*.365,W*.492])
        b(m.cream,s*u,0,16,.68,166.4,D+.15);
      for (const a of [-1,1]) b(m.bronze,a*2.9,s*(half-2.37),16,.18,165.6,.28);
      b(m.cream,0,s*(half-1.26),16,.37,166,2.61);
      const apron = [], rail = [], fascia = [];
      for (let i=0;i<39;i++) {
        const y = 16+i*stride;
        const at = (u,v,h) => f.P3(u,s*(half-v),y+h);
        apron.push(...quad(at(-5.8,0,.24),at(5.8,0,.24),at(5.8,2.46,.24),at(-5.8,2.46,.24)),
          ...quad(at(-5.8,0,0),at(5.8,0,0),at(5.8,0,.24),at(-5.8,0,.24)));
        rail.push(...quad(at(-5.8,.12,.24),at(5.8,.12,.24),at(5.8,.12,1.36),at(-5.8,.12,1.36)));
        for (const k of [-1,1]) fascia.push(...quad(at(k*5.8,.31,0),at(k*W/2,.31,0),at(k*W/2,.31,.44),at(k*5.8,.31,.44)));
      }
      put(fid,m.cream,tris(apron,true)); put(fid,m.cyan,tris(rail,true));
      put(fid,m.steel,tris(fascia,true));
    }
    crown(fid,f,W,D,188,m.cream);
  }

  function putRoofPoolAndCourt(fid) {
    const f = site, b = inFrame(fid, f), Y = 16.45;
    // A and B share a private podium; don't close the fire loop (max u=45.83).
    b(m.smoke,61.95,-86.68,.06,24.1,Y-.75,35);
    b(m.cream,61.85,-86.6,Y-.73,25.7,.73,37.2);
    for (const u of [50.2,73.45]) for (let v=-102;v<-68;v+=8)
      b(m.cream,u,v,-.08,.68,Y,.83);
    portal(fid,frame(...f.P(49.75,-84),f.a+Math.PI/2),6.35);
    portal(fid,frame(...f.P(33,-105.18),f.a),6.35);
    b(m.stone,33,-103.93,.05,13,.18,3.38);
    b(m.stone,48.97,-84,.04,1.94,.19,10.2);
    b(m.bronze,33,-103.75,5.5,13.2,.37,3.05);
    b(m.bronze,48.6,-84,5.5,2.85,.37,11.5);
    sign(f,33,-102.16,5.65,1,'RESIDENCE 8',.74,.16,m.gold,fid,{embed:.08});
    // Split the parapets, land the two bridges inside the glazing and
    // reserve a continuous 3m L-shaped walk past the water and seating.
    const guard = (u,v,w,d) => {
      b(m.cyan,u,v,Y,w,1.12,d);
      b(m.steel,u,v,Y+1.12,w+.04,.09,d+.04);
    };
    guard(49.12,-86.6,.1,37);
    guard(61.85,-68.12,25.52,.1);
    guard(49.87,-105.05,1.5,.1);
    guard(64.37,-105.05,20.4,.1);
    guard(74.54,-89.1,.1,31.9);
    guard(74.54,-68.88,.1,1.54);
    b(m.cream,52.4,-106.2,Y-.57,3.6,.57,2);
    b(m.cream,75.9,-71.4,Y-.58,2.4,.58,3.6);
    for (const v of [-73.15,-69.65]) guard(75.4,v,1.75,.1);
    portal(fid,frame(...f.P(52.4,-106.13),f.a),3.26,Y,3.1);
    portal(fid,frame(...f.P(75.57,-71.4),f.a+Math.PI/2),3.24,Y,3.1);
    put(fid,m.cream,hollowParapet(rect(f,56.8,67.8,-100.8,-76.2),Y,Y+.3,0,.47));
    b(m.water,62.3,-88.5,Y,10.12,.24,23.75);
    b(m.wood,70.9,-88.6,Y,5.8,.055,24.3);
    for (const v of [-96,-92,-86,-82]) {
      b(m.bronze,70.45,v,Y+.055,2.2,.23,.85);
      b(m.cream,70.43,v,Y+.285,2.14,.12,.81);
      b(m.cream,71.29,v,Y+.405,.42,.14,.79);
    }
    for (const v of [-97,-83]) bed(fid,f,55.34,v,Y,1.55,6.7,true);
    for (const u of [60,68,72.6]) bed(fid,f,u,-103,Y,2.7,2.3,true);
    bed(fid,f,73.18,-87,Y+.055,1.4,11.8);
    finishBeds(fid);
  }

  function office(fid) {
    const f = site, b = inFrame(fid,f);
    // The OSM way encloses a whole plot. The western garage has a real gap
    // for both mapped lanes w1291211063 and w1291211246, not facade paint.
    const floor = [[1,-60],[5,-65],[104,-65],[104,-36],[99,-32],[57,-32],[57,-2],
      [55,-.7],[8,-.7],[1,-6]].map(([u,v])=>f.P(u,v));
    put(fid,m.black,ext([floor],5,15.22));
    put(fid,m.steel,ext([floor],15.22,15.55));
    put(fid,m.stone,hollowParapet(floor,15.55,16.62,.05,.46));
    b(m.smoke,24,-33,-.1,43.8,5.1,63.6);
    b(m.stone,74.8,-48.7,-.1,57.8,5.1,31.6);
    b(m.black,51.5,-21,-.05,11.2,5.07,21.9);
    b(m.cream,57.46,-5,-.05,1.23,5.05,9.96);
    b(m.black,57.45,-1.21,1.24,1.34,1.64,2.4);
    b(m.steel,57.45,-1.21,2.88,1.55,.24,2.65);
    for (const u of [49.18,54.24]) b(m.warm,u,-2.2,4.84,3.18,.16,.23);
    // Shaded parking facade and the western projecting glass visor.
    for (let i=0;i<8;i++) {
      const y=5.24+i*1.25;
      b(i%2 ? m.dark : m.steel,31,-.64,y,46.7,.23,.55);
      b(m.steel,1,-32.9,y,.62,.17,53.6);
      b(m.steel,78.4,-31.88,y,41.92,.19,.58);
    }
    b(m.cyan,23,-.17,4.45,24.6,.25,2.62);
    for (let u=11;u<=35;u+=3)
      b(m.steel,u,-.14,4.68,.17,.21,2.76);
    bed(fid,f,22,-.07,.08,21.7,1.85);
    bed(fid,f,38,-.07,.08,6.4,1.85,true);
    b(m.black,9,-.1,.12,4.84,6.9,.9);
    for (const [text,y,h] of [['OFFICE 8',5.45,.67],['KREDITPLUS',3.96,.46],['BNI',2.42,.62],['ATM',1.23,.46]]) {
      b(m.steel,9,.36,y-.23,4.51,.073,.09);
      sign(f,9,.39,y,1,text,h,.12,m.white,fid,{embed:.05,track:.06});
    }
    // Wall confirmed from Jl Senopati. No guessed tenant or public pool.
    b(m.stone,81.8,-16.51,.012,47.6,.16,30.62);
    b(m.cream,82,-1.06,.06,47.9,3.63,.6);
    b(m.stone,105.7,-16.62,.06,.55,3.63,30.62);
    for (let u=60;u<=104;u+=5.5) b(m.stone,u,-1,.06,.35,3.78,.84);
    bed(fid,f,81,-3,.17,42,2.36);
    // Roof landscape only above the east return, with its own headhouse.
    b(m.dark,63,-52,15.55,8.65,3.97,11);
    b(m.steel,63,-52,19.52,9.33,.31,11.68);
    portal(fid,frame(...f.P(67.28,-52),f.a-Math.PI/2),3.72,15.55,3.11);
    for (const u of [72,81,90,99]) {
      bed(fid,f,u,-61.9,15.55,8.2,3.35,true);
      bed(fid,f,u,-36.18,15.55,7.9,3.83,true);
    }
    const tf = frame(...f.P(23.6,-32),f.a), t = inFrame(fid,tf);
    // The paired glass wings run N–S, across the short axis of the way.
    t(m.smoke,0,0,15.55,25.25,139.1,49.56);
    for (const s of [-1,1]) {
      t(m.glass,0,s*13.97,15.55,28.9,139.05,22.62);
      for (const v of [-24.97,-13.82,-2.68,2.68,13.82,24.97]) t(m.steel,s*14.4,v,15.55,.55,139.1,.52);
      t(m.bronze,s*13.62,0,15.55,2.36,141.4,1.4);
      t(m.steel,0,s*25.31,15.55,.86,139.1,.56);
    }
    for (const y of [46.2,86.2,126.2,151.45])
      put(fid,m.steel,hollowParapet(rect(tf,-14.67,14.67,-25.42,25.42),y,y+.62,0,.61));
    crown(fid,tf,29.12,50.66,161,m.steel);
    sign(tf,0,25.51,148.1,1,'BAYAN',2.98,.35,m.white,fid,{carrierMat:m.dark});
    finishBeds(fid);
  }
  return { residence, putRoofPoolAndCourt, office, officeDoor, revenue };
}

// Infinity and Eternity: the existing deck stopped in mid-air on both
// sides. Split only the two affected rails; dimensions fit the actual
// oblique wall planes of w513330880 and w513330878.
export function connectTwinDeck(ctx, fid, f, y, {glass,steel,stone}) {
  const b=(mat,...args)=>ctx.LMK.put(mat,ctx.LK.box(f,...args),fid);
  const rail=(u,v,w,d)=>{
    b(glass,u,v,y,w,1.05,d);
    b(steel,u,v,y+1.05,w+.04,.09,d+.04);
  };
  for (const s of [-1,1]) {
    rail(15*s,0,.1,12.9);
    rail(-5.9,s*6.4,18.2,.1);
    rail(10.9,s*6.4,8.2,.1);
    const end=s<0 ? 13.6 : 11.65, span=end-6.5;
    b(stone,5,s*(6.5+span*.5),y-.57,3.6,.57,span);
    for (const u of [3.25,6.75]) {
      rail(u,s*(6.5+span*.5),.1,span);
      b(stone,u,s*7.09,-.05,.45,y-.5,.64);
    }
    const v=s<0 ? -12.55 : 10.55;
    b(glass,5,v,y,3.52,3.32,.31);
    for (const u of [3.21,5,6.79]) b(steel,u,v,y,.13,3.36,.53);
    b(steel,5,v,y+3.36,4.3,.28,1.58);
  }
}

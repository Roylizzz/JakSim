// Private thresholds, not new footprints. Local u runs along a facade;
// -v always looks out to the street. See docs/scbd-north-gate.md for evidence.
export function northGateKit(ctx, M, lettering, helipad) {
  const { frame, box, cyl } = ctx.LK;
  const { pale, stone, metal, gloss, graphite, bronze, clear, charcoal, warm } = M;
  const put = (fid,mat,g) => ctx.LMK.put(mat,g,fid);
  function kit(f,fid) {
    const block = (mat,...dims) => put(fid,mat,box(f,...dims));
    const post = (mat,u,v,y,h,r) => put(fid,mat,cyl(...f.P(u,v),y,h,r,r,10));
    function bed(u,v,l,y=.08,species=null) {
      block(stone,u,v,y-.11,l,.56,1.42);
      block(charcoal,u,v,y+.44,l-.24,.08,1.24);
      const plants = [];
      for(let du=.55-l/2;du<l/2-.28;du+=.91) {
        const [x,z] = f.P(u+du,v);
        plants.push([x,y+.52,z,.63*du,.80,.53,.7,.17,.41,.16,'shrubPucuk']);
      }
      if (ctx.streetStreamer?.enqueueShrubs)
        ctx.streetStreamer.enqueueShrubs(['north',fid,f.cx,u,v].join(':'),plants);
      else (globalThis.__EXTRA_SHRUBS ||= []).push(...plants);
      if (species) (ctx.state.EXTRA_TREES ||= []).push([...f.P(u,v),species,species==='palem' ? .72 : .47,.35,3,y+.52]);
    }
    function doors(u,v,w,h,bays,trim=metal) {
      block(gloss,u,v,.18,w,h,.42);
      block(stone,u,v-.63,-.03,w+.48,.24,1.75);
      for(let i=0;i<=bays;i++) block(trim,u+w*(i/bays-.5),v-.35,.20,.12,h,.38);
      block(trim,u,v-.32,3.04,w,.14,.34);
      for (const sign of [-1,1]) block(trim,u+sign*.27,v-.39,1.04,.08,1.05,.12);
    }
    return { block,post,bed,doors };
  }

  function exchange(fid) {
    const front = frame(-2127.75,4367.5,Math.atan2(-30,44.5));
    const portal = kit(front,fid);
    // The low granite wall is the furthest plane. The metal mullions and
    // limestone fins run *outside* it, not in a second box inside the atrium.
    portal.block(stone,0,0,-.12,38,17.32,6.50);
    portal.block(stone,0,0,17.2,24,3.2,6.8);
    portal.block(stone,0,0,20.4,13,2.8,7.0);
    for(const side of [-1,1]) {
      for(const x of [5.2,9.5,15.35]) {
        portal.block(gloss,side*x,-3.38,1.35,x>12?4.9:2.4,14.85,.44);
        for(const y of [5.3,10.5]) portal.block(stone,side*x,-3.55,y,x>12?5:2.55,.93,.26);
      }
      for (const [x,height] of [[2.9,22.6],[7.2,21.2],[11.9,19.9],[18.3,18.6]])
        portal.block(pale,side*x,-3.38,0,1.18,height,.86);
      portal.bed(side*14,-5.15,7.5);
    }
    portal.doors(0,-3.6,4.86,4.5,4);
    portal.block(metal,0,-4.85,4.68,6,.19,3.45);
    // Split the granite crest, back the exchange name and articulate the
    // illuminated return to the east of the globe (no second corner LED).
    for(const sign of [-1,1]){
      portal.block(stone,sign*2.1,-.12,23.15,3.74,.82,6.78);
      portal.block(pale,sign*2.1,-.12,23.93,3.8,.18,6.85);
    }
    portal.block(stone,0,-3.66,11.11,9.2,1.08,.45);
    portal.block(metal,0,-3.48,14.35,4.48,.19,.5);
    lettering(front,0,-3.3,12.35,-1,'IDX',1.68,.22,graphite,fid,{embed:.08});
    for(const u of [19.33,26.26]){
      portal.block(stone,u,-.12,.04,.94,20.65,1.29);
      portal.block(pale,u,-.12,20.68,1.04,.19,1.40);
    }
    portal.block(gloss,22.8,.09,.16,6.54,16.41,.55);
    for(const y of [5.54,9.74,13.91]) portal.block(stone,22.8,-.21,y,6.44,.86,.4);
    for(const u of [21.66,23.94]) portal.block(graphite,u,-.24,.22,.14,16.32,.19);
    // Ground-level glazing below the western LED, with a sheltered return.
    portal.block(gloss,-25.44,1.94,.15,13.48,5.46,11.14);
    for(const u of [-21.6,-25.4,-29.2]) portal.block(stone,u,-3.72,.12,.56,5.61,.39);
    for(const u of [-34.33,-38.48]) portal.post(stone,u,5.08,-.05,5.68,.52);
    for(const u of [-17.8,17.8]){
      portal.post(graphite,u,-5.51,.21,3.86,.091);
      portal.block(graphite,u,-5.51,4.01,1.52,.13,.34);
      for(const s of [-1,1]) portal.block(pale,u+s*.42,-5.51,3.94,.61,.085,.31);
    }
    lettering(front,0,-3.87,11.35,-1,'INDONESIA STOCK EXCHANGE',.5,.15,graphite,fid,{embed:.07,carrierMat:pale});

    // East arrival is perpendicular to the NW portal. The outer canopy is
    // cantilevered over the loading lane; its columns stay behind the kerb.
    const east = frame(-2056.25,4437,Math.atan2(46,-21.5));
    const b = kit(east,fid);
    b.doors(0,-.11,22,5.15,10);
    b.block(pale,0,-5.0,5.36,27,.69,11.9);
    b.block(metal,0,-5.35,6.04,27.2,.13,11.45);
    // Eastern portal: recessed illuminated coffers between the four beams.
    // The loading lane remains open below the cantilever.
    for(const v of [-2.75,-5.57,-8.39]){
      b.block(metal,0,v,5.25,26.97,.14,.21);
      for(const u of [-7.8,0,7.8]) b.block(warm,u,v-.87,5.32,.66,.055,.66);
    }
    for(const u of [-11.7,11.7]) b.block(stone,u,-5.8,6.15,.31,.24,10.3);
    for(const u of [-10.4,-5.2,5.2,10.4]) {
      b.post(pale,u,-4.0,-.09,5.49,.41);
      b.post(stone,u,-4.0,-.09,.77,.48);
      b.block(stone,u,-5,5.15,.42,.22,10.76);
    }
    for(const s of [-1,1]) {
      b.bed(16*s,-2.76,6.1);
      b.block(gloss,12.5*s,-.35,0,1.28,11.5,1.05);
      b.block(metal,13.22*s,-.16,0,.35,11.8,1.32);
    }
    return front;
  }

  function equity(fid) {
    // The open deck sits SOUTH of the tower, not over its ground-floor lobby.
    // P1..P8 is the operator's count. Deck heights, screen pitch and returns
    // are approximations. One inset core per run, not one mesh per vehicle.
    const south = frame(-2108.7,4764.2,.03), p = kit(south,fid);
    p.block(charcoal,0,0,5.21,47.0,24.08,37.1);
    for(let i=0;i<8;i++) {
      const y=5.25+i*3;
      p.block(metal,0,0,y,48.4,.58,38.1);
      p.block(stone,0,0,y+.58,48.1,.45,37.84);
      for(const v of [1.55,2.18]) {
        for(const s of [-1,1]) p.block(metal,23.78*s,0,y+v,.62,.17,37.52);
        p.block(metal,0,18.71,y+v,47.99,.17,.62);
      }
    }
    for(const s of [-1,1]) for(const v of [-17.9,-8,1.22,10.4,18.58])
      p.block(pale,24.02*s,v,5.24,.59,24.15,.55);
    p.block(graphite,0,0,29.26,48.55,.42,38.18);
    // Paired stair and lift enclosures break up the visible service roof.
    for(const u of [-18.5,7]) {
      p.block(stone,u,-5.4,29.67,7.2,2.1,22.6);
      p.block(charcoal,u,-5.4,31.76,7.5,.21,22.9);
      for(let i=-3;i<=3;i++) p.block(metal,u,-5.4+i*2.98,31.94,6.82,.13,.39);
    }
    for(const u of [-23.91,23.91]) p.block(metal,u,0,29.68,.5,.77,38.1);
    for(const v of [-18.8,18.8]) p.block(metal,0,v,29.68,47.48,.77,.52);

    const n=kit(frame(-2106.25,4695,.038),fid);
    n.doors(0,-.03,23.6,5.3,10);
    n.block(metal,0,-4.7,5.53,25,.44,11.16);
    for(const s of [-1,1]) {
      n.block(pale,s*11.4,-2.16,.12,1.1,5.42,5.32);
      n.bed(s*16.4,-3.8,6.6,.1,'palem');
    }
    const e=kit(frame(-2082,4721,1.61),fid);
    e.doors(0,-.2,23.5,4.9,12);
    e.block(pale,0,-2.65,5.06,25,.5,6.7);
    for(const s of [-1,1]) {
      e.bed(s*8.75,-7.65,6,.11,'palem');
      for (const off of [4,4.8,5.6,6.4,7.2,8]) e.block(metal,s*off,-.26,5.53,.22,12.65,.83);
    }
    const waki=frame(-2083.72,4774.45,1.6), w=kit(waki,fid);
    w.doors(0,-.12,9.3,3.85,6,bronze);
    w.block(pale,0,-1.3,4.5,11.2,.42,3.8);
    w.block(graphite,0,-.38,3.57,9.68,.87,.55);
    lettering(waki,0,-.7,3.75,-1,'WAKI',.53,.12,M.white,fid,{embed:.07});

    // West covered cafe walk and three seating groups, central bay kept open.
    const cafe=frame(-2133.95,4767,-1.532), c=kit(cafe,fid);
    c.doors(0,-.1,17.7,4.1,10,bronze);
    c.block(clear,0,-2.31,4.58,20,.16,5.6);
    c.block(metal,0,-5.23,4.34,20.32,.63,.32);
    c.block(graphite,0,-.46,3.48,18.6,.98,.34);
    lettering(cafe,0,-.68,3.64,-1,'EXCELSO',.61,.13,M.aqua,fid,{embed:.08});
    for(const u of [-9.76,-5,0,5,9.76]) c.block(metal,u,-2.31,4.34,.52,.55,5.6);
    for(const u of [-6.6,-3.8,6.2]) {
      c.post(bronze,u,-2.05,.19,.74,.094);
      c.post(warm,u,-2.05,.92,.1,.61);
      for(const s of [-1,1]) {
        c.block(bronze,u+s*.92,-2.05,.17,.44,.48,.48);
        c.block(warm,u+s*1.11,-2.05,.63,.08,.53,.48);
      }
    }
    for(const s of [-1,1]) c.bed(s*6,-4.91,6.3);
  }

  function niaga(fid) {
    // The narrow white grid and high projecting eave are KPF's vertical
    // counterpoint to the horizontal office glazing. No machinery over H.
    const f=frame(-2403.8,4576.55,-.622), b=kit(f,fid);
    b.block(pale,9.02,0,13.8,13.2,95.7,34.2);
    for (const s of [-1,1]) {
      b.block(gloss,9,s*17.18,14,11.93,87.72,.34);
      for(let i=0;i<=4;i++) b.block(pale,3.05+i*2.98,s*17.45,13.76,.55,90.25,.76);
      for(let i=0;i<25;i++) b.block(pale,9.02,s*17.43,14.6+i*3.6,12,.49,.64);
      b.block(gloss,9.02,s*17.27,103,12,.55,.31);
    }
    b.block(stone,9,0,109.46,14.7,.41,35.42);
    b.block(graphite,9,0,109.84,15.65,.16,36.76);
    b.block(charcoal,-6.4,-6,106.9,15.66,1.21,15.5);
    b.block(stone,-6.4,-6,108.1,15.94,.34,15.82);
    helipad(...f.P(-6.4,-6),108.44,4.95,false,fid,f.a);
  }

  function annex(fid) {
    const f=frame(-2386.75,4536.5,-.616), b=kit(f,fid);
    b.doors(0,-.12,33,4.49,14,bronze);
    b.block(graphite,0,-1.74,4.72,36.9,.52,5.46);
    b.block(metal,0,-1.74,5.23,37.08,.18,5.64);
    for (const u of [-15,-9,-4.5,4.5,9,15]) {
      b.post(pale,u,-3.4,-.08,4.83,.34);
      b.post(graphite,u,-3.4,-.1,1.36,.38);
    }
    b.block(pale,8,-.18,5.4,16.42,18.36,1.32);
    b.block(gloss,8,-1,5.41,12.52,11.37,.46);
    for (const u of [1.74,5.92,10.08,14.26]) b.block(pale,u,-1.3,5.4,.47,11.46,1.18);
    for(let i=1;i<6;i++) b.block(bronze,8,-1.27,5.4+i*1.91,12.77,.15,.18);
    b.block(graphite,8,10.79,23.73,17.2,.19,24.6);
    for(const u of [-17,-13,-9,-5,-1,3,7,11,15]) b.block(pale,u,20,23.07,.2,.38,36);
    // KPF exterior garden on the shorter SE return. Keep its notch clear.
    b.block(stone,-3.7,54.8,22.93,28.83,.15,25.27);
    b.block(M.lawn,-3.54,54.64,23.07,16.44,.1,11.65);
    for(const s of [-1,1]) {
      for(const u of [-13,-3,6]) b.bed(u,54.7+s*9.34,8.41,23.08,'ketapang_tier');
      b.bed(-3.5+s*11.2,54.67,2.45,23.08);
    }
    return f;
  }
  return {exchange,equity,niaga,annex};
}

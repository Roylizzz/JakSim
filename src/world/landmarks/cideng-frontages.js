// Two opposite banks of Kali Cideng. +u goes left when looking in from
// the street; -v points out of the lobby. Dimensions fitted in model metres.
// Sources and uncertainties: docs/cideng-frontages.md
import { parkVehicle } from '../../sim/parked-cars.js';
import { put3DText } from './text-3d.js';

export function initCidengFrontages(ctx, M) {
  const { addDet, LMK } = ctx;
  const { frame, box, cyl, hip } = ctx.LK;
  const { white, grey, pale, gold, mint, glass, aqua, dark, wood, tile, green, red, stone } = M;

  function local(f, fid) {
    const put = (mat,g) => LMK.put(mat,g,fid);
    const b = (mat,...d) => put(mat,box(f,...d));
    const post = (mat,u,v,y,h,r,t=r) => put(mat,cyl(...f.P(u,v),y,h,r,t,8));
    function sign(mat,text,u,v,y,h) {
      const [x,z] = f.P(u,v);
      put3DText(LMK,mat,text,x,y,z,-f.v[0],-f.v[1],h,.1,fid,.1,.06);
    }
    function landing(u,v,w) {
      b(stone,u,v-.36,-.09,w+.36,.28,1.24);
      b(glass,u,v,.18,w,3.72,.23);
      for(let i=-2;i<=2;i++) b(dark,u+i*w*.25,v-.2,.17,.09,3.76,.24);
      b(dark,u,v-.2,2.83,w,.1,.21);
      for(const i of [-1,1]) b(pale,u+i*.23,v-.25,1,.065,1.12,.15);
    }
    function trough(u,v,y,w,palm=false) {
      b(dark,u,v,y-.04,w,.43,.85);
      b(stone,u,v,y+.38,w-.09,.05,.79);
      const plants=ctx.state.EXTRA_TREES ||= [];
      if(palm) plants.push([...f.P(u,v),'palem',.39,.25,3,y+.43]);
      for(let x=.46-w/2;x<w/2-.13;x+=.94)
        plants.push([...f.P(u+x,v),'semak_tropis',.23,.18,3,y+.43]);
    }
    return {put,b,post,sign,landing,trough};
  }

  addDet('w497132082', ({fid})=>{
    // LYNT: west arrival from Cideng Timur, six stacked guest bays above
    // two lower levels. South balconies are open to Semboja, not to the bank.
    const f=frame(-1813,-1631.75,-1.622);
    const {b,post,sign,landing,trough}=local(f,fid);
    b(grey,0,.68,-.12,16.45,4.47,19.52);
    b(white,.68,.51,4.31,15.15,23.63,20.81);
    b(dark,.15,0,27.92,16.65,.26,21.41);
    b(glass,-1,-9.45,4.47,10.26,3.23,1.7);
    b(white,-1.5,-10.28,7.74,13.6,.34,2.29);
    // One inset return and an occupied, railed landing above the entrance.
    landing(.15,-9.21,8.4);
    b(pale,.38,-10.76,4.1,15.8,.43,5.04);
    b(wood,.38,-13.12,4.39,15.88,.88,.43);
    sign(mint,'LYNT HOTEL',.24,-13.36,4.59,.48);
    for(const u of [-6.82,7.6]) b(white,u,-10.21,-.1,.63,4.29,.77);
    b(grey,5.61,-9.25,.16,2.52,3.81,.41);
    sign(gold,'L',5.61,-9.49,1.89,1.21);
    sign(gold,'HOTEL',5.61,-9.49,1.28,.3);
    for(const u of [-7.08,-5.75,-4.42]) b(dark,u,-12.32,4.53,.075,1.03,.082);
    for(const y of [4.94,5.49]) b(dark,-5.75,-12.32,y,2.77,.068,.086);
    // Unequal panels, deep black louvre slot and thin ochre corner return.
    b(dark,-.58,-10.06,8.06,1.95,19.84,.63);
    b(gold,-5.77,-10.48,8.16,.38,19.46,1.12);
    for(let j=0;j<6;j++) {
      const y=8.19+j*3.24;
      for(const [u,w] of [[-3.71,3.63],[4.37,7.65]]) {
        b((j%2===0)?pale:grey,u,-10.02,y,w,3.22,.35);
        b(j%2===0?grey:pale,u+w*.21,-10.23,y+.07,w*.37,1.65,.11);
      }
      for(const u of [-6.92,1.8]) {
        b(glass,u,-10.25,y+.22,2.11,2.34,.38);
        b(white,u,-10.56,y+2.52,2.34,.26,1.18);
        b(pale,u,-10.46,y+.25,.1,2.31,.14);
      }
      b(glass,-7.88,-9.14,y+.25,.45,2.61,2.31);
      b(white,-7.68,-9.14,y+2.54,1.34,.24,2.44);
    }
    for(const y of [8.16,27.3]) b(gold,-6.98,-10.58,y,2.8,.34,1.04);
    b(aqua,-7.44,-5.94,4.37,1.5,24.44,4.04);
    b(pale,-7.44,-5.94,28.81,1.62,.3,4.14);
    // South stair glazing, inhabited galleries, full height jambs.
    b(pale,-7.6,3.55,4.35,.91,23.44,14.05);
    for(const v of [-3.79,6.48,10.12]) b(white,-7.72,v,4.3,2.02,23.75,.47);
    for(let j=0;j<7;j++) {
      const y=4.62+j*3.24;
      b(white,-7.72,3.19,y-.25,2,.27,14.03);
      for(const v of [-2,.98,4.32,8.32]) {
        b(glass,-8.06,v,y, .19,1.82,1.83);
        b(pale,-8.2,v,y,.1,1.82,.083);
      }
      for(const v of [-3.46,.12,3.36,6.26,9.86]) b(white,-8.59,v,y,.082,.99,.086);
      for(const h of [.44,.96]) b(white,-8.6,3.19,y+h,.09,.09,13.43);
    }
    for(const v of [-3.22,.47]) b(gold,-8.69,v,11.04,.31,10.04,.34);
    for(const y of [11.04,20.81]) b(gold,-8.69,-1.38,y,.31,.33,3.97);
    // Roof access, shaded tables and perimeter. No pool or planted lawn.
    b(pale,3,4.22,28.17,9.82,2.87,10.78);
    b(glass,2.2,-1.28,28.18,7.73,2.7,.42);
    b(white,2.95,3.93,31.01,10.4,.27,12.26);
    for(const v of [-10.49,10.49]) b(grey,.15,v,28.14,16.68,.92,.39);
    for(const u of [-7.98,8.28]) b(grey,u,0,28.16,.33,.92,20.61);
    for (const u of [-3.64,1.78]) {
      post(wood,u,-5.83,28.14,.88,.09);
      post(wood,u,-5.83,28.95,.084,.87);
      post(dark,u,-5.83,29,1.55,.05);
      post(u<0?pale:mint,u,-5.83,30.53,.47,1.91,.09);
      for(const s of [-1,1]) {
        b(wood,u+s*1.22,-5.83,28.18,.55,.46,.52);
        b(wood,u+s*1.46,-5.83,28.61,.09,.53,.52);
      }
    }
    trough(-6.68,4.5,28.18,1.7,true);
    trough(5.58,-8.92,28.18,3.4);
    // Three short forecourt bays beside the marked access, not across it.
    b(stone,5.17,-15.31,-.09,7.65,.23,5.06);
    for(let i=0;i<=3;i++) b(white,1.47+i*2.47,-15.34,.14,.078,.032,4.88);
    for(const u of [2.72,7.65]) {
      b(pale,u,-13.26,.17,1.58,.14,.22);
      parkVehicle(ctx,...f.P(u,-15.52),f.ry+Math.PI*.5,.146,'hatch');
    }
    // The curved one-way slip from w1486173567 runs between this marker
    // and the doorway. Keep the city footway outside the private apron.
    b(dark,-9.84,-16.7,-.11,.18,2.46,.23);
    b(green,-9.84,-16.7,1.04,1.84,1.39,.21);
    sign(white,'LYNT',-9.84,-16.84,1.86,.3);
    sign(white,'MASUK',-9.84,-16.84,1.48,.2);
    b(white,-9.8,-16.84,1.17,.95,.089,.08);
    for(const side of [-1,1]) {
      const a=box(frame(0,0,0),0,0,-.045,.37,.09,.08);
      const [x,z]=f.P(-9.4,-16.84);
      a.rotateZ(-side*.55).rotateY(f.ry).translate(x,1.22+side*.085,z);
      LMK.put(white,a,fid);
    }
  });

  addDet('w156898979', ({fid})=>{
    // KCU Cideng, No.33. Roads w1486173570 and 71 bisect the edge
    // of the old footprint. Recess the lobby inside both vehicle lines.
    const f=frame(-1817.5,-1654.2,-1.668);
    const {b,landing,sign,trough}=local(f,fid);
    b(white,1,1.16,-.1,15.61,13.74,15.43);
    b(glass,1,-6.81,3.97,13.66,8.49,.63);
    b(pale,1,-7.2,11.64,14.13,1.98,.84);
    landing(-1,-6.84,5.43);
    for(const u of [-5.8,-4.09,-2.38,-.67,1.04,2.75,4.46,6.17,7.88]) b(pale,u,-7.19,4.03,.11,7.67,.19);
    for(const y of [4.13,7.88,11.43]) b(grey,1,-7.29,y,13.99,.19,.24);
    b(red,-1,-7.35,3.36,6.27,.9,.87);
    sign(white,'bank victoria',-1,-7.81,3.55,.46);
    for(const u of [-6.34,8.34]) b(white,u,-6.77,.05,.88,13.45,2.13);
    // Return to the service alley. No second tenant or freestanding tower.
    for (let i=0;i<3;i++) {
      const y=1.11+i*3.86;
      b(glass,-6.77,1.42,y,.31,2.13,12.35);
      for(const v of [-4.72,-.68,3.36,7.4]) b(grey,-6.96,v,y,.32,2.17,.18);
      b(grey,-6.92,1.41,y+2.09,.81,.19,12.65);
    }
    b(dark,1,1.18,13.61,15.12,.15,14.83);
    for(const v of [-6.29,8.6]) b(white,1,v,13.6,15.61,.61,.41);
    for(const u of [-6.53,8.53]) b(white,u,1.18,13.62,.44,.57,14.52);
    b(grey,4.77,4.52,13.76,4.47,2.07,5.31);
    b(white,4.77,4.52,15.8,4.75,.23,5.64);
    trough(5.49,-7.39,.08,3.62);
    // Shallow frontage between the local lane and the public sidewalk:
    // no car bays spanning a lane, no roadside branding duplicate.
    b(stone,1.4,-14.77,-.08,11.3,.21,3.47);
    for(const u of [-3.92,6.72]) trough(u,-14.78,.13,.85);
  });

  function classroom(fid, f, street) {
    // Shared address, two different wings. The access cut on the north
    // block opens onto Sangihe. The rear gallery faces the shared court.
    const {put,b,landing,sign,trough}=local(f,fid);
    const half = street ? 26.98 : 21.33, depth = street ? 5.06 : 3.63;
    const side = street ? 1 : -1;
    const line = side*(depth-1.46);
    const count = street ? 10 : 8, pitch = (2*half-.88)/count;
    const roofY=10.67;
    b(white,0,-side*.81,-.1,half*2,10.66,depth*2-1.68);
    for(let k=0;k<3;k++){
      const y=.2+k*3.43;
      b(pale,0,side*(depth-.93),y-.22,half*2,.23,2.03);
      const runs=street && k===0 ? [[-17.25,18.55],[12.24,28.65]] : [[0,half*2-.73]];
      for(const [u,len] of runs) {
        b(glass,u,-side*(depth+.024),y+.83,len,1.68,.13);
        b(mint,u,-side*(depth+.15),y+2.43,len,.16,.42);
      }
      for (let i=0;i<count;i++) {
        const u=-half+.44+pitch*(i+.5);
        b(glass,u-.56,line-side*.17,y+.74,2.47,1.61,.27);
        b(green,u+1.44,line-side*.19,y,1.15,2.45,.31);
        if (!(street && k===0 && Math.abs(u-pitch*.5+5)<2.5)) b(white,u-pitch*.5,-side*(depth+.08),y+.68,.48,1.87,.24);
      }
      if(k>0) {
        b(mint,0,side*(depth-.04),y,half*2-.32,.76,.21);
        b(dark,0,side*(depth-.04),y+.93,half*2-.28,.069,.085);
      }
    }
    for(let j=0;j<=count;j++){
      const u=-half+.44+j*pitch;
      b(mint,u,side*(depth-.21),.1,.39,10.45,.46);
      if(j>0 && j<count) b(white,u,side*(depth-1),9.88,.21,.44,1.61);
    }
    b(white,0,0,10.38,half*2+.4,.29,depth*2+.52);
    put(tile,hip(f,-half-.44,half+.44,-depth-.45,depth+.45,roofY,street?13.37:12.58));
    if(street){
      // School name is anchored to the shared address, not a guessed
      // assignment of the two programmes to individual classrooms.
      b(stone,-5,-8.36,-.11,5.24,.235,5.41);
      for(const side of [-1,1]) b(grey,-5+side*2.62,-8.36,.115,.1,.064,5.36);
      landing(-5,-5.17,4.36);
      b(white,-5,-5.68,3.28,6.93,.44,3.21);
      b(green,-5,-6.92,3.21,7.2,.94,.36);
      sign(white,'SDN CIDENG 07',-5,-7.13,3.46,.41);
      for (const s of [-1,1]) {
        const gate=-5+s*4.5;
        b(mint,gate,-6.83,.08,3.72,.35,.21);
        for(const h of [.48,2.19]) b(green,gate,-6.83,h,3.72,.079,.14);
        for (let i=-4;i<=4;i++) b(green,gate+i*.44,-6.84,.42,.074,1.96,.088);
        b(green,-5+s*2.7,-6.86,.05,.14,3.33,.14);
        trough(-5+s*6,-5.91,.1,1.32,true);
      }
      // The approach from Talaud stays open below the rear long gallery.
      for(const u of [8.8,15.4,21.8]) trough(u,-6.16,.03,4.48);
    } else {
      // Leave enough room for the service road's turning tail at the east.
      for(const u of [-10,-4]) trough(u,-5.33,.04,4.37);
    }
  }
  addDet('w492499533', ({fid})=>classroom(fid,frame(-1938.75,-1441.5,.281),true));
  addDet('w492499532', ({fid})=>classroom(fid,frame(-1950.625,-1420.875,-.198),false));
}

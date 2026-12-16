import { computeTreeInstanceScale } from '../vegetation/tree-clearance.js';

// Plaza Indonesia at street level, world metres. References/provenance:
// docs/research/grand-hyatt-jakarta.md. The raised beds belong to the
// mall, not the hotel arrival deck above or the BRT island across Thamrin.

// Both the first tree bake and subsequent district flushes use these masks.
// Restrict them to paving, pond and ramp. Previously EACH of the five palm
// pots hit a broad rectangle on the next flush, leaving only the soil.
export const PI_HARDSTAND = [
  [-537,-517.8,1119,1154.7], [-537,-525,1154.7,1157.35], [-521.1,-517.8,1154.7,1159],
  [-596,-570,1180,1187], [-603,-561,1188.85,1192.35],
  [-561,-539,1183,1192.4], [-537,-520,1169,1179],
];

// First/last point along the centreline, width, and [station, species, scale]
// for each tree. Stations are in metres. Gaps follow the mapped driveways
// and walks: no procedural scattering over the sidewalk or the lobby ramp.
const PALM=3, KETAPANG=11, TOPIARY=15;
export const PI_BEDS = [
  // Dark pond: two returns around a low clipped hedge, open at the kiosk.
  ['pond',[-594.8,1177.46],[-570.7,1179.38],2.05,[[2.5,KETAPANG,.65],[8.86,TOPIARY,.62],[17,PALM,.68],[22,PALM,.79]]],
  ['pond-edge',[-594.9,1186.56],[-571.3,1188.2],1.15,[]],
  ['pond-end',[-570.58,1180.65],[-571,1187.39],1.36,[]],
  // Outer palms frame the PI lettering. The opening between the two banks
  // faces Bundaran HI; keep the central ribbon and the nine flags visible.
  ['hi-west',[-568.2,1180],[-552.7,1180.62],2.38,[[2.4,PALM,1.04],[8.2,PALM,1.1],[13.9,PALM,1.01]]],
  ['hi-east',[-534.7,1165.51],[-522.5,1155.08],2.2,[[4.73,PALM,.96],[9.8,PALM,1.01],[14.65,PALM,.95]]],
  ['ramp',[-521.57,1149.27],[-521.57,1130],.93,[]],
  // East gate. The old 16 m trough at z=1014 crossed the access at z=1007
  // and the MRT A stair at z=1014..1026. Set the northern planting back.
  ['mrt-a',[-531.54,1010.1],[-530.15,1020.05],2.5,[[1.95,KETAPANG,.75],[7.59,PALM,.8]]],
  ['north',[-529.75,989.38],[-529.75,996.55],2.3,[[3,PALM,.94]]],
  ['gate',[-524.4,1095.3],[-523.7,1116.5],2.52,[[2.73,KETAPANG,.76],[10.3,PALM,1.04],[17.8,KETAPANG,.81]]],
  // Saleh Ishak: a shaded garden between the mall service road and the
  // public path. Split at w489762867 / w1506349638 and the valet return.
  ['west',[-721.9,1163.53],[-693,1167.73],2.79,[[4.3,KETAPANG,.9],[12,PALM,1.03],[18.6,PALM,.96],[25.7,KETAPANG,.91]]],
  ['south',[-687.5,1169.91],[-645.2,1176.16],3.48,[[2.4,PALM,.9],[10,KETAPANG,.86],[19.74,KETAPANG,.89],[26.8,PALM,1.03],[33.4,PALM,.94],[39.5,KETAPANG,.86]]],
  ['valet',[-624.32,1185.87],[-614,1186.94],1.73,[[2.62,PALM,.91],[8.38,PALM,.81]]],
];

export function buildPlazaGardens(ctx, gg, fid) {
  const {LMK,LK,state}=ctx, {frame,box}=LK;
  const put=(mat,g)=>LMK.put(mat,g,fid);
  for (const [name,[x,z],[xx,zz],width,trees] of PI_BEDS) {
    const f=frame(x,z,Math.atan2(zz-z,xx-x)), len=Math.hypot(xx-x,zz-z);
    const soil=trees.length ? 1.06 : .84;
    put(gg.matGraniteCurb,box(f,len/2,0,-.15,len,soil+.08,width));
    put(gg.matSoilMulch,box(f,len/2,0,soil-.07,len-.21,.07,width-.21));
    for(const [s,sp,size] of trees) {
      const [tx,tz]=f.P(s,0);
      // Keep each crown within the bed’s budget without a second age scale.
      const factor=size/computeTreeInstanceScale(0,ctx.hj(tx,tz),1,false);
      state.EXTRA_TREES.push([tx,tz,sp,factor,.75,3,soil-.025]);
    }
    // Native hedge/scatter wind, shadows and damage. Use a second, lower
    // groundcover row only on beds wide enough to hold it inside the coping.
    const n=Math.floor(len/.89), wide=width>2, bright=name==='pond-edge'||name==='pond-end';
    for(let i=0;i<n;i++){
      const u=(i+.5)*len/n;
      const [sx,sz]=f.P(u,wide ? -.19*width : 0);
      const k=.5+.5*Math.sin(sx*.83+sz*.75);
      const h=name==='ramp' ? 1.52 : 1.16+.38*k;
      window.__EXTRA_SHRUBS.push([sx,soil-.03,sz,k*3,1.48,h,Math.min(1.44,width),
        bright ? .45 : .15,bright ? .53+.07*k : .4+.12*k,.13,'shrub']);
      if (wide) {
        const [bx,bz]=f.P(u,.21*width);
        window.__EXTRA_SHRUBS.push([bx,soil-.02,bz,k*5,1.41,.89+.37*k,1.24,
          .26+.16*k,.54+.08*k,.16,i%4===1?'shrubPalm':'shrubPucuk']);
      }
    }
  }
}

// Public edge opposite the BRT. Anchor the painted strip and the granite
// landing to the road *edge*, not a fixed x that wanders onto the sidewalk.
// w1507316195 / w203858769 are drives, w741785159 the actual BRT crossing.
export const PI_VERGE = [[992,1003.75],[1010.25,1054.3],[1060.7,1118.8],[1125.7,1150]];
export function buildThamrinVerge(ctx,gg,m,fid) {
  const road=ctx.ROADS.find(({r})=>r.id==='w453439715');
  if(!road) return;
  const {LMK,LK}=ctx, {frame,box,ext,tris}=LK;
  const {r,pl,y0}=road;
  const edge=z=>{
    for (let i=1;i<pl.p.length;i++){
      const [x0,z0]=pl.p[i-1],[x1,z1]=pl.p[i];
      if(z1===z0 || (z-z0)*(z-z1)>0) continue;
      const dx=(x1-x0)/(z1-z0);
      return x0+(z-z0)*dx-r.w*.5*Math.hypot(1,dx);
    }
  };
  const put=(mat,g)=>LMK.put(mat,g,fid);
  for (const [start,end] of PI_VERGE) {
    const x=edge(start), X=edge(end);
    if(!Number.isFinite(x+X)) continue;
    const len=Math.hypot(X-x,end-start);
    const f=frame(x,start,Math.atan2(end-start,X-x));
    const west=z=>z<1058 ? -520.2+(z-991.5)/66.5 : -519.2;
    put(gg.matPedGranite,ext([[[west(start),start],[x,start],[X,end],[west(end),end]]],-.15,.275));
    put(m.bike,box(f,len/2,-.92,y0+.014,len, .022,1.31));
    for(let u=1.12;u<len-.69;u+=3.15) put(m.light,box(f,u,-1.65,y0+.016,1.27,.027,.13));
    // Keep the drain slots and support plinth attached even at street level.
    put(gg.matGraniteCurb,box(f,len/2,.19,.25,len,.32,.37));
    for(let u=3;u<len-1;u+=8.7){
      put(gg.matDrainGrate,box(f,u,.63,.255,1.15,.055,.46));
      for(let i=-2;i<=2;i++) put(gg.matGraniteCurb,box(f,u+i*.21,.63,.31,.045,.038,.44));
    }
    // A short run of bollards at each break, not a fence across the zebra.
    for(const s of [1.05,len-1.05]) {
      const [bx,bz]=f.P(s,1.09);
      if (Math.hypot(bx+515.5,bz-1054)>1.1) gg.emitBollard(bx,bz,.27,fid);
    }
  }
  const a=-519.2,b=edge(1057.5);
  if(!Number.isFinite(b)) return;
  const level=x=>.275+(y0-.275)*(x-a)/(b-a);
  const slab=(mat,x0,x1,depth,offset)=>{
    const point=(x,k)=>[x,level(x)+offset,1057.5-(x+519)/69+depth*k];
    const p=point(x0,-1),q=point(x0,1),s=point(x1,1),r=point(x1,-1);
    put(mat,tris([p,q,s,p,s,r]));
  };
  slab(gg.matPedGranite,a,b,3.18,0);
  slab(m.tactile,a,b-.83,.17,.022);
  slab(m.tactile,b-.82,b-.26,1.64,.022);
}


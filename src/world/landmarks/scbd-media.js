import { PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';

// IVI code, installed screen size (W x H), inferred sill elevation and
// frame(s) [x,z,angle]. +v looks BACK towards the approaching driver.
// The inventory pins are waypoints, not permission to plant a post on a
// centreline. See docs/research/scbd-media.md for the surveyed roads.
export const SCBD_MEDIA = [
  {code:'02527', w:6, h:11, sill:3.75, sites:[[-1883.6,4675,3.00],[-1858,4677.4,-3.00]]},
  {code:'00346', w:8, h:4, sill:3.25, sites:[[-1638.64,4573.73,-.21]]},
  {code:'00341', w:10, h:5, sill:4.55, sites:[[-2017.6,4416,.26]]},
  {code:'00343', w:10, h:6, sill:1.25, sites:[[-1886,4466,2.83]]},
  {code:'02647', w:6, h:12, sill:4.35, sites:[[-1870.5,4458.5,2.68]]},
  {code:'00344', w:10, h:5, sill:4.45, sites:[[-1874.7,4986,-2.92]]},
  {code:'00333', w:8, h:4, sill:3.45, sites:[[-1979.8,5088.9,-.25]]},
];

// Original, static standby graphics. No historic ad, mock advertiser,
// implied campaign, bitmap import, video loop or extra light.
function makeArtwork(ctx, key) {
  const portrait=key==='twins'||key==='print';
  const warm=key==='sunset'||key==='print';
  const palette=warm
    ? ['#391f29','#f39863','#ed6f4e','#a7413e','#662d39']
    : ['#132733','#f4bc7b','#69b2ad','#327477','#213f51'];
  return ctx.mkArchSign(portrait?144:288,portrait?264:144,'scbd-media-'+key,(c,w,h)=>{
    c.fillStyle=palette[0]; c.fillRect(0,0,w,h);
    c.fillStyle=palette[1]; c.beginPath();
    c.arc(w*(warm ? .33 : .62),h*.41,Math.min(w,h)*.255,0,Math.PI*2); c.fill();
    // Three offset parabolic ribbons. Clip to the individual sign canvas.
    for (let i=0;i<3;i++) {
      c.fillStyle=palette[i+2]; c.beginPath(); c.moveTo(0,h);
      for(let step=0;step<=32;step++) {
        const x=step/32, crest=.18+.30*i;
        c.lineTo(w*x,h*(.35+.13*i+.95*(x-crest)**2));
      }
      c.lineTo(w,h); c.closePath(); c.fill();
    }
  }, 'vec3(1.0,0.98,0.94)',key==='print'?0:.64,0);
}

// The two tall cabinets have an asymmetric polished, folded surround.
// A faceted return sweeps behind the panel, not across the image.
function twinReturn(K, f, handed, sill, h) {
  const edge=[[2.85,-.2],[3.95,1.25],[3.10,4.6],[3.02,6.1],
    [4.05,h-1.55],[3.8,h-.35],[2.72,h+.83],[1.18,h+1.26],[.22,h+.95],[-.62,h-.2]];
  const faces=[];
  let last;
  for(const [i,[u,y]] of edge.entries()){
    const a=edge[Math.max(0,i-1)], b=edge[Math.min(edge.length-1,i+1)];
    const t=Math.atan2(b[1]-a[1],b[0]-a[0]), s=.56;
    const p=(d,v)=>f.P3(handed*(u+d*Math.sin(t)),v,sill+y-d*Math.cos(t));
    const next=[p(-s,-.18),p(s,.05),p(s,-.55),p(-s,-.74)];
    if(last)for(let k=0;k<4;k++){
      const j=(k+1)%4;
      faces.push(...K.quad(last[k],next[k],next[j],last[j]));
    }
    last=next;
  }
  return K.tris(faces,true);
}

export function putScbdMedia(ctx,fid,H,inBld,reservations) {
  const { LK:K, LMK, roadIntel }=ctx;
  if(!roadIntel?.checkSegmentSpanClear)return;
  const { matScbdSilver:alloy,matScbdDark:steel,matBlackGranite:carbon,
    mat3DWhite:white,putFrame3DText }=H;
  const put=(m,g)=>LMK.put(m,g,fid);
  const cache=new Map();
  for(const {code,w,h,sill,sites} of SCBD_MEDIA){
    const twin=code==='02527', printed=code==='02647', island=code==='00343';
    const hw=twin?4.7:w*.5+.42, opts={driveOnly:false,maxDist:14};
    const frames=sites.map(p=>K.frame(...p));
    // The bilateral gateway is one installation. Do not leave half a pair
    // or shift a failed candidate to the opposite kerb when an atlas changes.
    if(frames.some(f=>!roadIntel.checkSegmentSpanClear(f.cx,f.cz,...f.u,hw,1,.10,opts)||
      !roadIntel.checkSegmentSpanClear(f.cx,f.cz,...f.u,1.24,.94,.60,opts)||
      [-hw,0,hw].some(u=>[-.92,.92].some(v=>inBld(...f.P(u,v),.4))))) continue;

    for(const [i,f] of frames.entries()){
      const dx=Math.abs(f.u[0])*hw+Math.abs(f.v[0])+1;
      const dz=Math.abs(f.u[1])*hw+Math.abs(f.v[1])+1;
      reservations.push([f.cx-dx,f.cx+dx,f.cz-dz,f.cz+dz]);
      const B=(m,...args)=>put(m,K.box(f,...args));
      const rim=code==='00333' ? .38 : printed ? .08 : .17, depth=printed ? .23 : .72;
      B(carbon,0,0,PLINTH_EMBED_Y,2.44,.37-PLINTH_EMBED_Y,1.72);
      if(printed){
        for(const u of [-.77,.77])put(alloy,K.cyl(...f.P(u,0),.35,sill-.29,.12,.10,8));
        B(steel,0,0,sill-.26,w-.24,.20,.24);
      } else if(island){
        // A low bank on the planted splitter. The paired Artha billboard
        // looks over a DIFFERENT lane; it isn't a second face on this one.
        B(steel,0,0,.36,w-.62,sill-.43,.79);
      } else {
        const width=twin?1.83:1.38;
        B(steel,0,0,.36,width,sill-.34,1.06);
        B(carbon,0,.54,.51,width-.2,sill-.8,.05);
        B(alloy,0,0,sill-rim-.13,width+.48,.17,1.13);
      }
      B(steel,0,0,sill-rim,w+2*rim,h+2*rim,depth);
      for(const k of [-1,1]) {
        B(carbon,k*(w+rim)*.5,depth*.5,sill,rim,h,.092);
        B(carbon,0,depth*.5,k<0?sill-rim:sill+h,w+2*rim,rim,.092);
      }
      const bays=printed?3:Math.ceil(w/2);
      for(let p=1;p<bays;p++)
        B(carbon,w*(p/bays-.5),-depth*.5-.047,sill+.09,.115,h-.18,.115);
      if(twin)put(alloy,twinReturn(K,f,i?-1:1,sill,h));
      if(island){
        B(steel,-3.36,0,sill+h+rim-.01,3.22,.71,depth);
        putFrame3DText(f,-3.36,depth*.5,sill+h+rim+.12,1,'SCBD',.43,.084,white,fid,{embed:.03});
      }
      const art=printed?'print':twin?'twins':island||code==='00333'?'sunset':'jade';
      if(!cache.has(art))cache.set(art,makeArtwork(ctx,art));
      ctx.putArchSign(cache.get(art),w,h,f,0,depth*.5+.035,sill+h*.5,0);
    }
  }
}

// A common local frame for the hotel threshold, roof and optical details.
// +v points out of the hotel. Every solid keeps its original host's picker,
// LOD and damage owner; no floating furniture or per-frame scene children.
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { measure3DText, put3DText } from './text-3d.js';

export const PAVING = .185;
export function hotelSite(ctx, fid, f, m, name) {
  const {box, cyl, ext} = ctx.LK;
  const put = (mat, g, role='wall') => ctx.LMK.put(mat,g,fid,{owner:name,role});
  const bar = (mat,u,v,y,w,h,d,role) => put(mat,box(f,u,v,y,w,h,d),role);
  const drum = (mat,u,v,y,h,r,b=r,n=12,role) => put(mat,cyl(...f.P(u,v),y,h,r,b,n),role);
  const slab = (mat, points, y, top, role) => put(mat,ext([points.map(p=>f.P(...p))],y,top),role);
  const shrubs = [];
  function bed(u,v,w,d,y=PAVING,tree=null) {
    bar(m.stone,u,v,y,w,.34,d,'planter');
    bar(m.leaf,u,v,y+.34,w-.14,.08,d-.14,'soil');
    const n=Math.ceil(Math.max(w,d)/.95);
    for(let i=0;i<n;i++){
      const t=((i+.5)/n-.5)*(Math.max(w,d)-.45);
      const [x,z]=f.P(u+(w>d?t:0),v+(d>=w?t:0));
      shrubs.push([x,y+.42,z,f.ry+i*.4,.95,.62+.08*(i%3),.85,.14,.33+.03*(i%4),.13,'shrubPucuk']);
    }
    if(tree)(ctx.state.EXTRA_TREES||=[]).push([...f.P(u,v),tree,.65,.8,2,y+.42]);
  }
  function apron(u,w,d) {
    // Keep random parking, walls and planters out of the curb-to-door path.
    registerParcelExclusion(ctx,...f.P(u,d/2),w/2,d/2,f.a,name);
    bar(m.paving,u,d/2,PLINTH_EMBED_Y,w,PAVING-PLINTH_EMBED_Y,d,'forecourt');
    bar(m.dark,u,d-.35,PAVING,w-.55,.043,.18,'drain');
    for(let x=u-w/2+.72;x<u+w/2-.48;x+=1.22)bar(m.metal,x,d-.35,PAVING+.043,.095,.025,.2,'grate');
  }
  function doors(u,w,n,depth=3.6) {
    const y=PAVING+n*.16;
    bar(m.stone,u,.56,PAVING,w,n*.16,1.12,'landing');
    for(let i=1;i<n;i++)bar(m.paving,u,1.12+(i-.5)*.33,PAVING,w,(n-i)*.16,.33,'step');
    bar(m.glass,u,-.25,y,w-.32,depth-.2,.68,'door');
    for(const x of [-w*.5,0,w*.5])bar(m.metal,u+x,.08,y,.11,depth,.15,'jamb');
    bar(m.dark,u,.08,y+depth-.2,w+.12,.2,.2,'doorhead');
  }
  function letters(text,u,v,y,maxW,h) {
    const [x,z]=f.P(u,v);
    const size=Math.min(h,maxW/measure3DText(text,1,.11));
    put3DText(ctx.LMK,m.channel||m.white,text,x,y,z,...f.v,size,.12,fid,.11,.055);
  }
  function finish() {
    if(!shrubs.length)return;
    if(ctx.streetStreamer?.enqueueShrubs)ctx.streetStreamer.enqueueShrubs(name,shrubs);
    else ((globalThis.window||globalThis).__EXTRA_SHRUBS||=[]).push(...shrubs);
  }
  return {bar,drum,slab,put,bed,apron,doors,letters,finish};
}

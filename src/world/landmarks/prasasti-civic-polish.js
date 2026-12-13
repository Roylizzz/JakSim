import { parkVehicle } from '../../sim/parked-cars.js';
import { civicKit } from './civic-kit.js';
import * as PP from './prasasti-plan.js';

// Satellite layout: https://www.google.com/maps/@-6.17266,106.81968,195m/data=!3m1!1e3
// Library floors: https://dispusip.jakarta.go.id/jakpus/library/profile
// PTSP: https://pusat.jakarta.go.id/index.php/berita/general/pemerintahan/ombudsman-nilai-pelayanan-publik-ptsp-jakpus
// KONI: https://konidkijakarta.or.id/berita/berita_detail/700
// Survey anchors come from compiled footprint edges. Joinery, bay counts,
// accessible bay position, arch section and small fittings are inferred.
export function createPrasastiCivic(ctx) {
  const { box, cyl, ext, edges, LMK, stoneLM, matAndesite } = ctx;
  const { tris, safeInset, offR, hollowParapet, polyLimasan } = ctx.LK;
  const { white, cream, glass, iron, deck, maroon, teal, outward, text, soil } = civicKit(ctx);
  const sides = ring => edges(ring, 5).map(e => ({ ...outward(e,ring), span:e.l }));
  const front = (ring, dx, dz) => {
    const dot = f => f.v[0]*dx + f.v[1]*dz;
    return sides(ring).sort((a,b)=>dot(b)-dot(a))[0];
  };
  function entry(put, f, width, d, title, fid) {
    put(stoneLM,box(f,0,d/2,-.15,width+.7,.385,d+.1));
    put(glass,box(f,0,.07,.23,width-.5,3.06,.26));
    for (const u of [-.47,-.18,0,.18,.47])
      put(iron,box(f,u*width,.24,.23,.1,3.1,.13));
    for (const s of [-1,1]) {
      put(cream,box(f,s*width*.46,d-.27,.23,.28,3.09,.32));
      put(iron,box(f,s*.16,.32,1.22,.05,.59,.07));
    }
    put(iron,box(f,0,d/2,3.25,width+.4,.14,d+.24));
    put(white,box(f,0,d/2,3.39,width+.56,.34,d+.36));
    put(teal,box(f,0,d+.17,3.23,width+.59,.55,.15));
    if(title) text(white,title,f,0,d+.25,3.31,.33,fid,.07);
  }
  // Closed, shallow barrel over only the western hall. The centreline
  // uses the west end wall (the east wing stays a flat office terrace).
  function barrel(put,ring,H) {
    const f=front(ring,-.96,-.27), r=f.span/2-.73, y=H+.11;
    const arc=(v,i,h=0)=>f.P3(r*Math.cos(i*Math.PI/16),v,y+(3.8+h)*Math.sin(i*Math.PI/16)+h);
    const skin=[], seams=[];
    for(let i=0;i<16;i++){
      const band=(out,v,w,h)=>{
        const a=arc(v,i,h),b=arc(v,i+1,h),c=arc(w,i+1,h),d=arc(w,i,h);
        out.push(a,b,c,a,c,d);
      };
      band(skin,-.7,-20.7,0);
      for(const v of [-1,-5.8,-10.6,-15.4,-20.2]) band(seams,v,v-.16,.055);
      for(const v of [-.7,-20.7]) skin.push(f.P3(0,v,y),arc(v,i),arc(v,i+1));
    }
    put(white,tris(skin,true)); put(deck,tris(seams,true));
    put(white,box(f,0,-10.7,H,2*r,.12,20));
  }
  function block({ring,fid,o},{H,floors,roof,rise,role}) {
    const put=(m,g)=>LMK.put(m,g,fid);
    // w594008587 rounds the east corner over the compiled footprint
    // by ~1 m. Clip the conflicting tip only, never mutate source data.
    if(role==='koni') ring=ring.flatMap(([x,z],i)=>{
      if(Math.hypot(x+947.5,z+1342)>.7) return [[x,z]];
      return [-1,1].map(s=>{
        const [a,b]=ring[(i+s+ring.length)%ring.length], k=4.1/Math.hypot(a-x,b-z);
        return [x+(a-x)*k,z+(b-z)*k];
      });
    });
    const hall=role==='hall', wall=hall?cream:white;
    put(matAndesite,ext([ring],-.15,.52));
    put(glass,ext([safeInset(ring,.39)],.51,H-.33));
    for(let i=0;i<floors;i++){
      const y=i*H/floors;
      put(wall,ext([safeInset(ring,.08)],y+.06,y+(hall ? .72 : .33)*H/floors));
      put(cream,ext([offR(ring,.16)],y+H/floors-.33,y+H/floors-.14));
    }
    for(const f of sides(ring)){
      const n=Math.max(2,Math.round(f.span/(hall?5.2:4.15)));
      for(let i=0;i<=n;i++){
        const u=f.span*(i/n-.5);
        put(wall,box(f,u,-.12,.04,i===0||i===n ? .68 : .34,H-.08,.7));
        if(i<n&&!hall) put(iron,box(f,u+f.span/(2*n),-.34,.51,.085,H-.64,.15));
      }
    }
    put(wall,ext([ring],H-.54,H));
    if(roof==='hip'){
      put(wall,ext([offR(ring,.72)],H,H+.45));
      put(maroon,polyLimasan(safeInset(ring,1),H+.45,rise,.2,Math.min(9,(Math.min(o.L,o.W)/2-1)*.8),4));
    } else {
      put(deck,ext([safeInset(ring,.3)],H-.1,H+.06));
      put(wall,hollowParapet(ring,H-.1,H+.79,.05,.39));
      if(role==='koni') barrel(put,ring,H);
      else {
        const u=(o.u0+o.u1)/2,v=(o.v0+o.v1)/2;
        put(cream,box(o,u,v,H,5.8,2.65,4.2));
        put(white,box(o,u,v,H+2.65,6.35,.21,4.7));
        for(const s of [-1,1]) {
          put(iron,box(o,u+s*3.6,v,H+.06,1.32,.82,3.7));
          for(const t of [-1,0,1]) put(deck,cyl(...o.P(u+s*3.6,v+t*1.18),H+.88,.12,.49,.49,10));
        }
      }
    }
    if(role==='ptsp') {
      const f=front(ring,.27,-.96);
      entry(put,f,11,3.5,'PTSP',fid);
      put(stoneLM,box(f,0,5.5,-.15,3.2,.38,3.9));
      put(ctx.goldM,box(f,0,3.8,.224,.36,.027,7.3));
      for(const s of [-1,1]) put(iron,box(f,3.4*s,3.1,.225,1.5,.03,.18));
    }
    if(role==='koni') entry(put,front(ring,.96,.27),7.6,2.1,'KONI',fid);
    if(hall) entry(put,front(ring,-.27,.96),8.5,3.15,'TENIS MEJA',fid);
    if(role==='mayor') entry(put,front(ring,.27,-.96),16,2.4,null,fid);
    return put;
  }
  function library(put,ring) {
    const f=front(ring,.957,.29);
    for(const side of sides(ring)){
      const n=Math.round(side.span/2.25);
      for(let i=1;i<n;i++)
        put(iron,box(side,side.span*(i/n-.5),-.26,5.2,.12,13.8,.24));
    }
    put(stoneLM,box(f,0,.38,-.15,16,.95,.79));
    for(const u of [-7.8,-4,-1.6,0,1.6,4,7.8]) put(iron,box(f,u,.2,.8,.11,3.6,.16));
    for(const s of [-1,1]){
      for(let i=0;i<4;i++) put(cream,box(f,s*(10+i*3.5),.04,.6,.52,4.6,.53));
      for(const t of [-1,1]) put(iron,box(f,s*10.5+t*.93,2,.18,.12,.42,.52));
      put(deck,box(f,s*10.5,2,.6,2.34,.12,.57));
    }
    return f;
  }
  function lot(g,l,index,put){
    const Y=PP.LOT_Y, strip=index===2;
    const n=strip?20:index===0?10:5;
    const step=strip?2.86:index===0?2.8:2.96;
    const base=strip?0:l.hu-2.51;
    const mark=(u,v,w,d,m=white,h=.019)=>put(m,box(g,u,v,Y-.01,w,h+.01,d));
    for(const s of index===0?[-1,1]:[1]){
      for(let i=0;i<=n;i++){
        const t=(i-n/2)*step;
        if(strip) mark(t,0,.09,4.74);
        else mark(s*base,t,4.74,.09);
        if(i===n) continue;
        const c=t+step/2, u=strip?c:s*base,v=strip?0:c;
        if(strip&&i%5===2){
          mark(c,0,1.85,4.5,stoneLM,.18);
          mark(c,0,1.54,4.16,soil,.23);
          (ctx.state.EXTRA_TREES ||= []).push([...g.P(u,v),'mahoni',.76,1.1,2]);
          continue;
        }
        if(strip) mark(c,1.84,1.62,.17,deck,.135);
        else mark(u+s*1.84,c,.17,1.62,deck,.135);
        if(index===1&&i===3){
          for(let j=-4;j<=4;j++) mark(u+j*.48,c,.13,2.3,ctx.goldM);
          continue;
        }
        if(index===1&&i===4) continue; // clear transfer bay next to access strip
        if((i+index+s)%6===3) continue;
        parkVehicle(ctx,...g.P(u,v),g.ry+(strip?-Math.PI/2:s<0?Math.PI:0),Y);
      }
    }
  }
  return { block, library, lot, front };
}

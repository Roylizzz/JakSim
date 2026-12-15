import { PLINTH_EMBED_Y as base } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { measure3DText, put3DText } from './text-3d.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';
import { DUKUH_FRONTS, DUKUH_PINGGIR_CURATION as claims } from './dukuh-pinggir-plan.js';

// Service walks in the negative space between OSM masks. Not new ways in
// the traffic graph. Termini at KB Melati are resolved per atlas below.
// The row holding each walk owns its mesh; crossings sit below stoops.
const courts = {
  w492962207: [
    [[-1191.2,1647.42],[-1191.2,1617],[-1186,1608],[-1185,1599]],
  ],
  w494108467: [
    [[-1153,1601],[-1152.6,1620.6],[-1151.7,1632],[-1149,1653],[-1147,1669],[-1144.7,1673.41]],
    [[-1155.5,1622],[-1152.91,1622]],
    [[-1156,1631],[-1152.24,1631]],
    [[-1175,1643],[-1175,1655],[-1149.2,1655]],
  ],
  w494108458: [
    [[-1135,1621],[-1135,1610],[-1128.3,1610],[-1121.17,1610]],
    [[-1120,1601],[-1121.2,1617.5],[-1119,1636],[-1119,1645],[-1122,1648.6],[-1134.5,1648.6]],
    [[-1122,1649.1],[-1122,1663],[-1100,1664.2],[-1096.85,1664.2]],
  ],
  w494108438: [
    [[-1106.5,1635.5],[-1101,1634],[-1094.45,1634]],
  ],
  w494108463: [
    [[-1163.8,1678.9],[-1164.15,1667.35]],
    [[-1155.5,1674.8],[-1144.5,1674.1],[-1139,1672.7],[-1136.7,1671.8]],
    [[-1139,1672.08],[-1139,1666],[-1126.7,1666],[-1122.6,1663.35]],
    [[-1124.8,1679],[-1121.5,1676],[-1111.5,1676],[-1097.66,1676]],
  ],
};

const direction = { N:[0,-1], S:[0,1], E:[1,0], W:[-1,0] };

// Trim the front only. A uniform shrink would break party walls and create
// inaccessible gaps behind every building. The source geometry stays intact.
function behind(ring, depth, limit) {
  const result = [];
  for (let i=0; i<ring.length; i++) {
    const a=ring[i], b=ring[(i+1)%ring.length], da=depth(a)-limit, db=depth(b)-limit;
    if (da<=0) result.push(a);
    if (da*db<0) result.push(a.map((x,k)=>x+(b[k]-x)*da/(da-db)));
  }
  return result;
}

// Both maps represent the dual boulevard. Canonical merges two segments
// and changes width. Intersect the true mitered south walk at each mouth.
export function melatiWalk(roads) {
  const outer=[];
  for (const {r,pl} of roads??[]) {
    if(r.id!=='w531373182' && r.id!=='w531373182_w0') continue;
    const normals=pl.normals();
    const strip=pl.p.map(([x,z],i)=>{
      const [dx,dz]=normals[i], allow=(r.w*.5+2.1)*Math.sign(dz);
      return [x+dx*allow,z+dz*allow];
    });
    for(let i=1;i<strip.length;i++)outer.push([strip[i-1],strip[i]]);
  }
  return x=>{
    for(const [[u,v],[r,s]] of outer) if((x-u)*(x-r)<=0 && u!==r) return v+(s-v)*(x-u)/(r-u);
    return null;
  };
}

export function buildDukuhPinggir(ctx) {
  const { LMK, LK, addDet, tileM, roofLM, woodLM, stoneLM, matAndesite,
    matDarkCharc:dark, matWhiteClean:white, matCoolGrey:tin, matTerra,
    matMaroon, matCourtGreen:green, winKat:glass, spireM:steel } = ctx;
  const { frame, edges, box, ext, safeInset, polyLimasan, quad, tris }=LK;
  const roofs={ tile:tileM, ox:matMaroon, tin, slate:roofLM };
  const finishes={ lime:white, ash:tin, warm:stoneLM, clay:matTerra };
  const shrubs=[];
  const boulevard=melatiWalk(ctx.ROADS);
  for (const [id,[side,roof,paint,use,gx,gz]] of Object.entries(DUKUH_FRONTS)) {
    addDet(id,({fid,ring})=>{
      const [nx,nz]=direction[side];
      const wall=edges(ring).find(e=>e.n[0]*nx+e.n[1]*nz>.92);
      if (!wall) return;
      const f=frame(...wall.fr.P(wall.l/2,0),wall.fr.a+Math.PI);
      const dot=([x,z],[u,v])=>(x-f.cx)*u+(z-f.cz)*v;
      const depth=p=>dot(p,f.v);
      const h=claims[id].h, w=wall.l;
      const prayer=use==='masjid', hall=use==='balai', publicUse=hall||prayer;
      // Several atlas masks already touch the roadway. Recess the split
      // verandah, never push a balcony or a flight of steps into a lane.
      const walkZ=gz<1601?boulevard(gx):null;
      const target=depth([gx,walkZ??gz]), lip=Math.min(-.245,target-.30);
      const face=lip-(hall ? .78 : prayer ? 1.68 : use==='court' ? 2.12 : 1.13);
      let mask=safeInset(ring,.115);
      if(id==='w494108447') mask=behind(mask,([x])=>x,-1186.86);
      if(id==='w494108420') mask=behind(mask,([,z])=>z,1647.72);
      if(id==='w494108463') mask=behind(mask,([x])=>-x,1160.13);
      if(id==='w494108437') mask=behind(mask,([x])=>x,-1091.94);
      const podium=behind(mask,depth,lip);
      const building=behind(safeInset(mask,.085),depth,face);
      const cap=behind(mask,depth,lip+.045);
      const put=(m,g,role)=>LMK.put(m,g,fid,{owner:id,role});
      const slab=(m,r,y0,y1,role)=>put(m,ext([r],y0,y1),role);
      const part=(m,u,v,y,width,height,d,role='detail')=>put(m,box(f,u,v,y,width,height,d),role);
      const sill=.405;
      const eave=h-(prayer ? 1.95 : roof==='tin' ? .44 : roof==='slate' ? .625 : h>5 ? 1.03 : .625);
      const sign=hall?'RW 06':'AL MUJAHIDIN';
      const board=publicUse?green:(paint==='clay'?stoneLM:woodLM);
      slab(matAndesite,podium,base,sill,'plinth');
      slab(finishes[paint],building,sill-.018,eave,'mass');
      slab(board,cap,eave-.122,eave+.055,'fascia');
      if (roof==='tin' && cap.length===4) {
        // A shallow two-plane sheet roof, not another water tank floating
        // on a one-storey pitched house.
        const [a,b,c,d]=cap;
        const mid=(p,q)=>[(p[0]+q[0])/2,h,(p[1]+q[1])/2];
        const up=([x,z])=>[x,eave+.052,z];
        const ab=mid(a,b), cd=mid(c,d);
        put(tin,tris([...quad(up(a),ab,cd,up(d)),...quad(ab,up(b),up(c),cd)]),'sheet');
        put(dark,tris([up(a),up(b),ab,up(c),up(d),cd],true),'gable');
      } else {
        put(roofs[roof],polyLimasan(cap,eave+.042,h-eave-.082,0,
          Math.min(w*.41,prayer?4.2:3.5),2),'ridge');
      }
      // The table's street contacts are measured from the *outer* walk
      // where present, or the alley throat. Only the private stub is emitted.
      const eta=dot([gx,walkZ??gz],f.u), door=Math.max(-w*.14,Math.min(w*.14,eta));
      const half=prayer ? .948 : hall ? .736 : .51;
      const start=lip-.13;
      const terminal=(s)=>walkZ===null?f.P(eta+s*half,target):
        [gx-s*half, boulevard(gx-s*half)??walkZ];
      const inlet=[f.P(door-half,start), f.P(door+half,start),terminal(1),terminal(-1)];
      slab(stoneLM,inlet,base,.289,'walk');
      part(tin,door,lip-.005,.287,half*2+.14,.068,.246,'step');
      if(target-lip>.72) registerParcelExclusion(ctx,...f.P((door+eta)/2,(target+lip)/2),
        half+.05,(target-lip)/2,f.a,'dukuh-walk');
      const doorW=prayer?2.18:hall?1.45:.99;
      part(woodLM,door,face+.032,sill-.01,doorW,2.037,.105,'entry');
      part(glass,door,face+.098,1.468,doorW*.7,.76,.055,'transom');
      const depthPorch=lip-face;
      const midFace=(lip+face)/2;
      // Local frontage width is constrained by party walls; the widest bays
      // fan back, so take the narrowest usable chord at verandah height.
      const atFront=building.filter(p=>Math.abs(depth(p)-face)<.001).map(p=>dot(p,f.u));
      const span=Math.min(w*.5-.4,...atFront.map(x=>Math.abs(x)-.14));
      const rail=span-.13;
      for(const s of [-1,1]) {
        const end=s*rail;
        part(board,end,lip-.18,.39,.146,eave-.442,.14,'post');
        const a=door+s*(doorW/2+.192), b=end-.16*s;
        if ((b-a)*s>.38) {
          part(glass,(a+b)/2,face+.015,1.035,Math.abs(a-b),1.15,.087,'window');
          part(board,(a+b)/2,face+.029,.948,Math.abs(a-b)+.09,.096,.21,'sill');
        }
      }
      if(h>6) {
        part(white,0,midFace,3.02,span*2+.14,.172,depthPorch+.08,'balcony');
        const bays=Math.max(2,Math.floor(span*2/1.57)), pitch=span*2/bays;
        for(let j=0;j<bays;j++)
          part(glass,pitch*(j+.5)-span,face+.025,3.77,pitch-.24,1.396,.108,'window');
        for (const y of [3.34,4.11])
          part(steel,0,lip-.16,y,rail*2,.073,.081,'balustrade');
        if(use==='screen') {
          for(let j=0;j<5;j++)part(woodLM,rail*(j+.35)/5,lip-.32,3.18,.082,eave-3.2,.16,'screen');
        } else if(use==='dry') {
          for(const s of [-1,1])part(steel,s*rail,lip-.32,4.88,.073,.084,.39,'anchor');
          part(steel,0,lip-.47,4.918,rail*2,.052,.044,'clothesline');
          for (let j=0;j<3;j++) part([matTerra,tin,white][j],rail*(j-1)*.47,lip-.47,4.32-j*.087,
            Math.min(.53,rail*.39),.63+j*.087,.081,'linen');
        }
      }
      if(publicUse) {
        const width=Math.min(span*1.74,prayer?5.23:3.02);
        const y=prayer?2.78:2.96;
        for(const s of [-1,1])part(steel,s*width*.32,lip-.158,y+.21,.075,eave-y-.24,.078,'hanger');
        part(green,0,lip-.142,y-.275,width,.55,.12,'nameboard');
        const [px,pz]=f.P(0,lip-.092);
        put3DText(LMK,white,sign,px,y,pz,...f.v,Math.min(.358,(width-.16)/measure3DText(sign,1,.11)),.074,fid,.11,.02);
      }
      for(const path of courts[id]??[]) {
        const line=new ctx.PL(path.map(([x,z])=>[x,z<=1601?(boulevard(x)??z):z]));
        const normals=line.normals();
        const bank=s=>line.p.map((p,i)=>p.map((v,j)=>v+s*normals[i][j]*.385));
        slab(tin,[...bank(1),...bank(-1).reverse()],base,.218,'court');
      }
      // Rear transoms and light hoods fit between party walls. No direct
      // entrances on the backs of plots.
      const rear=edges(building).find(e=>e.n[0]*nx+e.n[1]*nz<-.94);
      if(rear && rear.l>2.25) {
        const r=frame(...rear.fr.P(rear.l/2,0),rear.fr.a+Math.PI);
        const width=Math.min(3.6,rear.l*.61);
        put(glass,box(r,0,.017,eave-.946,width,.58,.082),'vent');
        put(board,box(r,0,.054,eave-.34,width+.20,.086,.23),'hood');
      }
      if(hall) {
        // Community plastic-bottle collection cage under the open porch.
        // The site within RW 06 is indicative; not a commercial kiosk.
        const x=-1.64, v=lip-.39;
        part(green,x,v,sill,.87,.145,.56,'cage');
        for(const s of [-1,1])part(steel,x+s*.38,v,.51,.067,1.19,.48,'cage');
        for(let j=-2;j<=2;j++)part(steel,x+j*.126,v+.218,.51,.031,1.05,.034,'cage');
        for(const y of [.76,1.02,1.31])part(steel,x,v+.221,y,.75,.037,.044,'cage');
        part(green,x,v,1.56,.88,.103,.58,'cage');
      }
      if(use==='court'||id==='w494108477'||id==='w494118218') {
        // Two short covered drain runs stop at the private sill. No
        // invented traffic lanes, vehicles or out-of-scale parking bays.
        for(const s of [-1,1]) {
          const a=door+s*(half+.27), b=s*(rail-.19);
          const gap=Math.abs(b-a);
          part(dark,(a+b)/2,lip+.20,.017,gap,.242,.29,'drain');
          for(let i=0;i<4;i++)part(tin,a+(b-a)*(i+.5)/4,lip+.20,.25,
            gap*.25-.039,.063,.322,'grate');
        }
      }
      // Pot-lined thresholds stay under the eaves, not on neighbouring
      // asphalt. Use native shrubs, batched exactly once for this row.
      const free=rail-half-.27-Math.abs(door);
      if(free>.48){
        for(const s of [-1,1]){
          const count=1+(free>1.74&&use!=='court'?1:0);
          for(let k=0;k<count;k++){
            const u=s*(rail-.38-k*.635),v=lip-.45;
            const [x,z]=f.P(u,v);
            part(k?tin:matTerra,u,v,.40,.442,.37,.43,'pot');
            part(dark,u,v,.759,.38,.047,.37,'soil');
            shrubs.push([x,.805,z,f.a+k,.53,k ? .65 : .58,.52,.17,.435,.177,k?'shrubPucuk':'shrub']);
          }
        }
      }
    });
  }
  submitScbdPlanting(ctx,'dukuh-pinggir',shrubs);
}

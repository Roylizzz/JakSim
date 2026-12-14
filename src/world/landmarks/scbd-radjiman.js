import { PLINTH_EMBED_Y, pointInRing, safeRoofBox } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { computeTreeInstanceScale } from '../vegetation/tree-clearance.js';
import { put3DText } from './text-3d.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';

// Sudirman Kav.56. The two low polygons share arcs with the towers. Give
// each one its own silhouette and picking ID, not two guessed shop names.
// Source photos and approximation limits: docs/research/scbd-radjiman.md.
export function buildRadjiman(ctx, {fid,ring}, m, part) {
  const {frame,edges,box,cyl,ext,safeInset,hollowParapet}=ctx.LK;
  const put=(material,g)=>ctx.LMK.put(material,g,fid);
  const slab=(mat,outline,bottom,top)=>put(mat,ext([outline],bottom,top));
  const bar=(mat,f,...dims)=>put(mat,box(f,...dims));
  const tower=part==='tower', lobby=part==='lobby';
  const top=tower ? 80 : lobby ? 9.5 : 12;
  // Global scaling used to drag glass 33 cm OUT of the hourglass waist.
  // Follow the local normals instead, including around the re-entrant arcs.
  const outer=safeInset(ring,.11), band=safeInset(ring,.23);
  // Stop the windows one facet before the lobby's acute western tip.
  // Offsetting that cusp intact forces the inset solver to halve the
  // requested depth and would leave the real doors behind opaque glass.
  const front=lobby && edges(ring).find(e=>e.l>38 && e.n[1]<-.8);
  const glazing=front ? ring.filter(([x,z])=>
    (x-front.a[0])*front.fr.v[0]+(z-front.a[1])*front.fr.v[1] < 16) : ring;
  slab(m.stone,outer,PLINTH_EMBED_Y,.21);
  slab(m.glass,safeInset(glazing,lobby ? 2.2 : .93),.19,lobby ? 4.42 : top-1.12);
  const levels=tower ? 20 : lobby ? 2 : 3;
  for(let n=1;n<levels;n++){
    const y=top*n/levels;
    slab(n%4===0 ? m.silver : m.cream,band,y-.41,y+.32);
  }
  if(lobby) slab(m.glass,safeInset(glazing,.89),5.04,top-1.09);
  slab(m.cream,outer,top-1.23,top-.67);
  slab(m.roof,safeInset(ring,.34),top-.72,top-.56);
  put(m.silver,hollowParapet(outer,top-.73,top,0,.32));

  for(const {fr:f,l} of edges(outer,tower ? 3 : 11)){
    // The long front wall is addressed by the recessed portico below.
    if(lobby && l>35)continue;
    // Leave the low concave party walls free of external fins.
    const n=Math.ceil(l/4.7);
    for(let i=0;i<n;i++){
      const u=(i+.5)*l/n;
      if(lobby && !pointInRing(...f.P(u,2.55),ring))continue;
      bar(m.silver,f,u,.57,.18,tower ? .15 : .33,top-1.33,1.17);
      if(lobby)bar(m.cream,f,u,1.54,.19,.34,4.22,1.53);
    }
    // The long southwest return terminates the two curved glass bays.
    if(tower && l>14){
      bar(m.cream,f,l*.5,.61,.16,l*.43,top-1.25,1.15);
      for(const s of [-1,1])bar(m.dark,f,l*(.5+.19*s),.08,.2,.22,top-1.38,.14);
    }
    if(!tower&&!lobby){
      for(let n=0;n<3;n++){
        bar(m.dark,f,l/2,.38,1.5+n*3.98,l-1.4,.32,.42);
        bar(m.silver,f,l/2,.33,2.27+n*3.98,l-1.4,.18,.48);
      }
    }
  }

  // Recessed roof plant and accessible service shoulders. The generator's
  // fitted axis must be used together with its fitted centre and extents.
  if(!lobby){
    const rb=safeRoofBox(ring,{margin:2,maxW:tower?12:7,maxD:tower?8.5:5.3});
    if(rb){
      const r=frame(rb.cx,rb.cz,rb.ang), w=rb.pw,d=rb.pd, y=top-.56;
      const h=tower?2.14:1.32;
      bar(m.silver,r,0,0,y-.03,w,.23,d);
      bar(m.dark,r,0,0,y+.16,w-.7,h,d-.68);
      for(const s of [-1,1]){
        for(let j=0;j<4;j++)bar(m.silver,r,0,s*(d/2-.28),y+.31+j*h*.22,w-.38,.12,.24);
        bar(m.cream,r,s*(w/2-.24),0,y+.17,.37,h+.09,d-.28);
        const [x,z]=r.P(s*w*.24,0), radius=Math.min(.23*d,.17*w);
        put(m.silver,cyl(x,z,y+h+.12,.18,radius,radius,12));
        put(m.roof,cyl(x,z,y+h+.28,.07,radius*.83,radius*.83,12));
      }
    }
    return;
  }

  // Longest public edge of w656621438, along Sudirman. Positive v is
  // into the building. The w1109105150 vehicle loop runs at v = -3 m.
  if(!front)return;
  const f=frame(...front.fr.P(front.l/2,0),front.fr.a);
  const B=(mat,...dims)=>bar(mat,f,...dims);
  const poly=pts=>pts.map(pair=>f.P(...pair));
  // Sliding doors aligned to the straight portion of the drop-off, not
  // the centre of the whole parcel. The east access is a separate walk.
  const axis=-5.2;
  B(m.stone,0,-.26,PLINTH_EMBED_Y,39.1,.333,.97);
  B(m.dark,axis,2.15,.18,7.05,3.83,.37);
  B(m.clear,axis,1.92,.23,6.46,3.46,.18);
  for(const u of [-3.25,-1.61,0,1.61,3.25]) B(m.silver,axis+u,1.79,.19,.122,3.57,.17);
  B(m.silver,axis,1.76,3.62,6.69,.23,.31);
  for(const u of [-16.7,-10.9,.5,6.3,14.94,17.9]){
    const [x,z]=f.P(u,.79);
    put(m.silver,cyl(x,z,PLINTH_EMBED_Y,4.62,.31,.31,12));
    put(m.dark,cyl(x,z,.18,.3,.39,.39,12));
    put(m.cream,cyl(x,z,4.12,.29,.33,.53,12));
  }
  for(let i=-7;i<=7;i++)B(m.silver,i*2.46,.54,5.03,.16,3.34,.86);
  // Perforated soffit: individually recessed circular lights, not a
  // glowing strip over the traffic lane. Keep the solid slab above it.
  const holes=[];
  for(const u of [-13.85,-8.04,-2.35,3.42,10.6,16.46]){
    const [x,z]=f.P(u,.84);
    holes.push(Array.from({length:12},(_,j)=>f.P(u+.56*Math.cos(j*Math.PI/6),.84-.56*Math.sin(j*Math.PI/6))));
    put(m.eave,cyl(x,z,4.32,.095,.55,.55,12));
  }
  put(m.silver,ext([poly([[-18.93,-.43],[18.93,-.43],[18.93,2.52],[-18.93,2.52]]),...holes],4.14,4.39));

  // The sign island is bounded by TWO turns and a sidewalk, not a pad
  // across the lane. Clip its rear corners to the filleted lane radii.
  registerParcelExclusion(ctx,...f.P(axis,-12.4),8.56,6.42,f.a,'radjiman-island');
  registerParcelExclusion(ctx,...f.P(13.82,-9.45),5.45,9.48,f.a,'radjiman-walk');
  slab(m.stone,poly([[-13.56,-18.69],[3.45,-18.69],[3.45,-8.46],[1.32,-5.89],[-11.86,-5.89],[-13.56,-8.56]]),PLINTH_EMBED_Y,.229);
  B(m.stone,13.87,-9.76,PLINTH_EMBED_Y,11.1,.317,18.26);
  B(m.dark,axis,-15.47,.21,11.54,.37,1.21);
  B(m.dark,axis,-15.41,.53,10.86,1.64,.79);
  const [x,z]=f.P(axis,-15.81);
  for(const [text,y,h] of [
    ['KEMENTERIAN KEUANGAN REPUBLIK INDONESIA',1.76,.235],
    ['DIREKTORAT JENDERAL PAJAK',1.30,.395],
    ['GEDUNG DR KRT RADJIMAN WEDYODININGRAT',.846,.278],
  ])put3DText(ctx.LMK,m.gold,text,x,y,z,-f.v[0],-f.v[1],h,.062,fid,.074,.041);

  const shrubs=[];
  function bed(u,v,w,d,tree=false){
    B(m.cream,u,v,PLINTH_EMBED_Y,w,.67,d);
    B(m.soil,u,v,.49,w-.28,.093,d-.28);
    const count=Math.floor(Math.max(w,d)/.92);
    for(let j=0;j<count;j++){
      const t=(j+.5)/count-.5;
      if(tree&&Math.abs(t)<.16)continue;
      const [x,z]=f.P(u+(w>d?(w-.66)*t:0),v+(d>=w?(d-.66)*t:0));
      shrubs.push([x,.583,z,j*1.4,.8,.58+.09*(j%3),.82,.18,.34,.14,'shrubPucuk']);
    }
    if(tree){
      const [x,z]=f.P(u,v);
      (ctx.state.EXTRA_TREES ||= []).push([x,z,'ketapang_tier',.57/computeTreeInstanceScale(0,ctx.hj(x,z)),.45,2,.583]);
    }
  }
  bed(axis,-13.43,11.8,1.58);
  bed(-11.6,-10.05,2.27,5.13);
  bed(1.28,-10.05,2.27,5.13);
  bed(9.6,-11.68,1.88,11.85);
  bed(16.81,-13.83,3.63,7.01,true);
  bed(16.81,-5.71,3.63,6.14,true);
  for(const u of [-12,1.6]){
    const [x,z]=f.P(u,-15.57);
    put(m.dark,cyl(x,z,.21,.71,.39,.59,10));
    put(m.soil,cyl(x,z,.89,.05,.51,.51,10));
    shrubs.push([x,.94,z,0,.81,.9,.81,.21,.37,.14,'shrubPucuk']);
  }
  // Drain channels and low stainless guides bracket, never block, the walk.
  for(const u of [10.86,14.55]) {
    B(m.dark,u,-9.56,.15,.12,.04,17.19);
    for(const v of [-17.94,-6.16]){
      const [x,z]=f.P(u,v);
      put(m.silver,cyl(x,z,PLINTH_EMBED_Y,1.03,.108,.108,8));
    }
  }
  submitScbdPlanting(ctx,'scbd-radjiman',shrubs);
}

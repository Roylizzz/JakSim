import * as THREE from 'three';
import { PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { placeGunawarmanContext } from './gunawarman-context-detail.js';
import { put3DText } from './text-3d.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';
import { GUNAWARMAN_CORNERS_CURATION as corners } from './gunawarman-corners-plan.js';

// Gunawarman is the signed address for four mapped corner properties, even
// though the nearest straight edge belongs to a different road in all four.
// Local +v points out of the entrance, +u right as seen from the road.
export function buildGunawarmanCorners(ctx, m) {
  const { frame, edges, box, ext, hollowParapet, hip }=ctx.LK;
  const plants=[];
  for (const [id,record] of Object.entries(corners)) ctx.addDet(id,({fid,ring})=>{
    const lane=id==='w528332471'||id==='w528332472'||id==='w528332473';
    const front=edges(ring,5).find(e=>id==='w528332249'?e.n[1]>.94:-e.n[lane?1:0]>.94);
    if (!front) return;
    const f=frame(...front.fr.P(front.l/2,0),front.fr.a+Math.PI);
    const put=(mat,g,role='facade')=>ctx.LMK.put(mat,g,fid,{owner:id,role});
    const b=(mat,u,v,y,w,h,d,role)=>put(mat,box(f,u,v,y,w,h,d),role);
    const rect=(left,right,back,out)=>[[left,back],[right,back],[right,out],[left,out]].map(a=>f.P(...a));
    const pave=(points,h=.32,mat=m.paver,role='approach')=>
      put(mat,ext([points.map(a=>f.P(...a))],PLINTH_EMBED_Y,h),role);
    const sign=(mat,txt,u,v,y,h,italic=0)=>{
      const [x,z]=f.P(u,v);
      put3DText({put:(mat,g)=>put(mat,g,'sign')},mat,txt,x,y,z,...f.v,h,.069,fid,.08,.036,{italic});
    };
    // Flush glazed returns sit in shadow between masonry piers. No separate
    // glass office floor material or generated rooms for these small openings.
    const bank=(left,right,v,y,h,n,frameMat=m.steel,role='glass')=>{
      b(m.glass,(left+right)/2,v,y,right-left,h,.125,role);
      for(let i=0;i<=n;i++) b(frameMat,left+i*(right-left)/n,v+.081,y-.02,.091,h+.04,.127);
      for(const elev of [y,y+h]) b(frameMat,(left+right)/2,v+.103,elev-.04,right-left+.16,.08,.144);
    };
    const bed=(u,v,w,d)=>{
      b(m.stone,u,v,PLINTH_EMBED_Y,w,.82,d,'planter');
      b(m.soil,u,v,.66,w-.16,.052,d-.16,'planter');
      const count=Math.floor(Math.max(w,d)/.58);
      for(let i=0;i<count;i++){
        const t=(i+.5)/count-.5;
        const [x,z]=f.P(u+(w>d?t*w:0),v+(w>d?0:t*d));
        plants.push([x,.712,z,f.a+i*.51,.62,.65+i%3*.12,.62,.16,.34,.12,i%2?'shrubPucuk':'shrub']);
      }
    };
    const roof=(left,right,back,out,top,mat)=>{
      const r=rect(left,right,back,out);
      put(m.slate,ext([r],top-.76,top-.52),'roof');
      put(mat,hollowParapet(r,top-.53,top,0,.21),'roof');
    };
    // Bay head stops face the wall, never the driveway or the crossing.
    const bays=(left,count,head,width=2.55)=>{
      for(let i=0;i<=count;i++) {
        const x=left+i*width;
        b(m.cream,x,head+2.33,.32,.065,.018,4.67,'bay');
        if(i<count)b(m.stone,x+width/2,head+.61,.32,1.51,.13,.17,'stop');
      }
    };
    const dress=(door,walk,zones,blocked=[])=>placeGunawarmanContext(ctx,m,
      {id,fid,frame:f,door,walk,zones,blocked,plants});
    if(id==='w528332249'){
      // The neighbour to the east owns the street-facing door. This back
      // wing uses the narrow service yard on its south, not a second curb cut.
      pave([[-8.43,-10.17],[8.43,-10.17],[8.43,2.31],[-8.43,2.31]]);
      b(m.dark,0,-5.85,.32,16.26,4.45,8.54);
      bank(-6.53,-4.14,-1.52,.37,2.81,2,m.wood,'entry');
      b(m.stone,2.14,-1.49,.52,8.36,2.94,.25);
      for(let i=0;i<6;i++)b(m.silver,2.14,-1.33,.84+.44*i,8.12,.068,.13);
      b(m.steel,-5.56,-.66,3.29,4.7,.21,2.25);
      for(const u of [-7.70,-3.44])b(m.wood,u,.29,.32,.14,3.02,.16);
      roof(-8.25,8.25,-10.18,-1.35,5.50,m.steel);
      return;
    }
    if(id==='w318794663'){
      // KFC. The public service throat ends beside this court. Turn the
      // paving back around its actual end instead of painting it over.
      pave([[-9.41,-14.96],[9.47,-14.96],[9.47,1.91],[7.05,1.91],
        [6.63,1.76],[2.16,1.78],[1.46,2.57],[1.23,11.90],[-9.41,11.9]]);
      bays(-8.78,3,2.23,2.58);
      bed(-1.39,9.97,1,3.32);
      b(m.stone,0,-8.42,.32,18.61,7.34,12.89);
      bank(-9.07,2.0,-1.89,.45,3.05,5);
      bank(2.15,5.11,-1.88,.35,3.18,2,m.silver,'entry');
      b(m.red,6.97,-1.26,.32,3.53,9.08,2.38);
      for(const x of [5.35,8.59]) b(m.cream,x,-.059,.50,.105,8.63,.091);
      sign(m.cream,'KFC',6.94,-.07,6.83,1.09,.17);
      b(m.wood,-1.91,-.22,3.55,14.38,.43,3.81,'balcony');
      b(m.steel,-1.91,1.67,3.58,14.63,.27,.17,'balcony');
      // Open seating gallery with slender hanging structure, handrail and
      // a recessed upper dining room, not an image of a railing on the wall.
      for(let i=0;i<=6;i++)b(m.silver,-8.96+2.32*i,1.43,3.98,.059,1.11,.065,'balcony');
      b(m.glass,-2.0,1.405,4.04,13.9,.91,.037,'balcony');
      b(m.silver,-2.0,1.43,5.04,14.06,.07,.10,'balcony');
      for(const x of [-8.97,-4.32,.32,4.91]){
        b(m.steel,x,1.18,.32,.17,3.25,.18);
        b(m.steel,x,1.18,3.98,.14,3.36,.14);
      }
      bank(-9.04,5.06,-1.90,4.06,3.25,5);
      for(const u of [-7.8,-5.7,-3.45,-1.14,1.2]){
        b(m.steel,u,-.3,3.98,.09,.72,.09,'balcony');
        b(m.wood,u,-.3,4.69,.81,.075,.55,'balcony');
      }
      b(m.wood,-1.94,.1,7.32,14.72,.28,4.18,'roof');
      b(m.silver,-1.94,2.19,7.40,14.82,.27,.15,'roof');
      // A short forecourt linked directly to the end of w802380415.
      // Never use the arterial across the service throat as a walk target.
      dress([3.63,-1.77],[3.95,1.73],[
        {bounds:[2.81,4.45,-1.58,-.66],y:.32,kinds:['threshold']},
        {bounds:[.77,2.46,-1.45,.71],y:.32,kinds:['menu']},
      ]);
      // Wolter-facing return: separate lower panes and upper wood screens,
      // with clear separation from the BRT ramp directly south.
      b(m.glass,9.35,-8.83,.52,.15,2.91,11.66);
      b(m.wood,9.34,-8.72,4.04,.19,3.18,11.96);
      for(let i=0;i<10;i++) b(m.steel,9.44,-14.35+1.25*i,.42,.14,6.89,.092);
      roof(-9.37,9.37,-14.96,-1.8,8.3,m.steel);
      b(m.steel,1.2,-10.37,7.78,4.8,.56,2.75,'roof');
      for(let i=0;i<5;i++)b(m.silver,-.61+i*.94,-10.37,8.32,.72,.10,2.46,'roof');
      return;
    }
    if(id==='w528351516'){
      // Sushi Toku, Gunawarman 39. A narrow tall illuminated monolith stands
      // in the stone forecourt; do not put an oversized sign over the roof.
      pave([[-7.24,-20.49],[7.20,-20.49],[7.20,9.08],[-7.24,8.62]]);
      b(m.wood,0,-11.72,.32,14.1,7.57,17.20);
      bank(-6.77,.16,-3.06,.50,2.81,4,m.wood);
      bank(.61,3.20,-3.05,.36,2.97,2,m.wood,'entry');
      b(m.cream,5.14,-2.09,.32,3.47,6.96,2.31);
      b(m.wood,-1.77,-1.47,3.46,10.34,.17,3.98);
      b(m.steel,-1.77,.54,3.61,10.64,.23,.23);
      bank(-6.75,3.39,-3.03,4.06,3.32,4,m.wood);
      for(let i=0;i<15;i++)b(m.wood,-6.57+i*.69,-.73,3.69,.094,3.75,.24,'screen');
      for(const u of [-6.79,-2.66,3.29])b(m.wood,u,-.13,.32,.16,3.18,.16);
      // The north return on Kertanegara receives the secondary bay rhythm.
      for(const v of [-17.55,-12.08,-6.61]){
        b(m.cream,-7.08,v,.35,.18,7.28,4.95);
        b(m.glass,-7.177,v,4.43,.13,2.38,3.83);
        for(const dv of [-1.1,0,1.1])b(m.wood,-7.24,v+dv,4.35,.13,2.55,.085);
      }
      roof(-7.12,7.13,-20.41,.09,8.60,m.steel);
      b(m.steel,-1.86,-.45,7.44,10.69,.43,1.98,'roof');
      b(m.wood,-4.62,7.46,.32,3.86,2.55,.34,'marker');
      b(m.steel,-4.62,7.63,.43,3.75,2.35,.11,'marker');
      sign(m.cream,'SUSHI TOKU',-4.61,7.685,1.68,.354);
      sign(m.cream,'GUNAWARMAN',-4.61,7.685,1.26,.19);
      bed(-4.70,6.82,4.5,.69);
      dress([1.89,-2.90],[1.79,9.21],[
        {bounds:[1.12,2.64,-2.82,-1.97],y:.338,kinds:['threshold']},
        {bounds:[-1.84,.46,-1.33,.68],y:.32,kinds:['host']},
        {bounds:[-6.15,-3.42,1.27,2.47],y:.32,kinds:['garden']},
      ]);
      bed(5.94,3.6,1.1,7.1);
      b(m.sand,1.86,.97,.32,2.27,.018,7.87,'entry');
      for(let i=0;i<5;i++)b(m.stone,1.86,-.51+i, .338,2.09,.008,.036,'entry');
      return;
    }
    if(id==='w528332315'){
      // At No.61 the restaurant is on level 3 of a shared building. Retain
      // the brick arches up there and keep the street-level tenant neutral.
      pave([[-9.67,-18.94],[9.99,-18.94],[9.99,12.68],[-9.45,12.68],[-9.67,11.41]]);
      bays(-8.91,3,2.55,2.48);
      bed(-8.75,9.74,.89,3.4);
      bed(8.55,7.28,.82,8.21);
      b(m.steel,0,-10.79,.32,19.18,11.81,16.07);
      b(m.brick,7.97,-1.74,.32,3.61,11.96,2.63);
      bank(-9.45,1.43,-2.68,.46,2.88,5);
      bank(1.74,5.38,-2.67,.35,3.0,2,m.gold,'entry');
      bank(-9.44,5.58,-2.66,4.17,3.15,6);
      for(const y of [3.54,7.53])b(m.brick,-1.86,-1.72,y,15.92,.42,2.44);
      b(m.steel,-1.95,-.48,3.4,15.62,.15,.39);
      for(const u of [-9.49,-5.85,-2.18,1.50,5.19]) b(m.steel,u,-.83,.32,.16,3.13,.16);
      // Reveal several windows in a single pierced, extruded screen.
      const wall=new THREE.Shape();
      wall.moveTo(-9.75,7.92).lineTo(6.24,7.92).lineTo(6.24,12.15).lineTo(-9.75,12.15).closePath();
      for(const u of [-7.8,-3.85,.10,4.05]){
        const arch=new THREE.Path().moveTo(u-1.49,8.25).lineTo(u-1.49,10.19);
        arch.absarc(u,10.19,1.49,Math.PI,0,true);
        arch.lineTo(u+1.49,8.25).closePath();wall.holes.push(arch);
        b(m.steel,u,-.79,8.22,.07,3.46,.13);
        b(m.steel,u,-.79,10.12,3,.077,.13);
      }
      b(m.glass,-1.82,-.92,8.03,15.66,3.78,.14);
      const arches=new THREE.ExtrudeGeometry(wall,{depth:.22,bevelEnabled:false,curveSegments:6});
      put(m.brick,arches.translate(0,0,-.71).rotateY(f.ry).translate(f.cx,0,f.cz),'arches');
      sign(m.cream,'BABOOJI',7.94,-.425,8.43,.45);
      b(m.brick,-9.77,-10.01,3.51,.18,8.6,17.73);
      for(const v of [-16,-11,-6]) for(const y of [4.14,8.17]) {
        b(m.glass,-9.87,v,y,.11,3.03,3.99);
        b(m.steel,-9.94,v,y,.09,3.03,.071);
      }
      roof(-9.88,9.88,-18.91,-.19,12.8,m.brick);
      b(m.steel,5.64,-12.76,12.27,4.64,.43,5.1,'roof');
      b(m.sand,3.64,.77,.32,2.34,.018,6.71,'entry');
      // This is a common lobby, not Babooji's private street terrace.
      dress([3.56,-2.52],[3.59,13.02],[
        {bounds:[2.75,4.35,-2.49,-1.42],y:.338,kinds:['threshold']},
        {bounds:[-7.86,-2.98,-.23,1.62],y:.32,kinds:['garden']},
      ]);
      return;
    }
    if(id==='w427926265'){
      // The showroom has three large reveals per floor and a second,
      // covered portal on Ciawi I. The opening-day advertising is transient.
      pave([[-7.28,-21.03],[5.46,-21.03],[5.43,10.06],[-7.28,10.06]]);
      bays(-7.04,2,1.99,2.48);
      bed(4.77,5.83,1.11,8.36);
      b(m.cream,-1.54,-11.63,.32,11.06,10.99,18.31);
      for(const [level,y] of [.42,4.04,7.66].entries()) {
        const h=level===0?2.88:2.74;
        for(const [l,r] of [[-6.66,-4.04],[-3.53,1.02],[1.53,3.63]]){
          const entrance=level===0 && l===-3.53;
          bank(l,r,-2.43,y,h,entrance?3:2,m.silver,entrance?'entry':'glass');
          for(const u of [l-.2,r+.2])b(m.cream,u,-2.29,y-.05,.33,h+.15,.59);
        }
        b(m.cream,-1.49,-2.24,y+h,11.18,.79,.74);
        for(const v of [-14.15,-9.84,-5.53]){
          b(m.glass,4.03,v,y,.15,h,3.58);
          b(m.silver,4.12,v,y,.13,h,.08);
          for(const side of [-1,1])b(m.cream,4.11,v+side*1.92,y-.02,.43,h+.05,.25);
          b(m.cream,4.08,v,y+h,.46,.78,4.3);
        }
      }
      // A return at street level divides the narrow vestibule from the
      // display glass, while the walk and curb cut still meet at the same u.
      b(m.steel,-1.02,-.39,3.02,5.25,.67,3.84);
      b(m.steel,4.62,-5.53,3.08,1.52,.49,3.81);
      for(const i of [-7.27,-3.78])b(m.steel,5.27,i,.32,.15,2.79,.17);
      for(const u of [-3.33,1.34])b(m.steel,u,-.07,.32,.17,2.74,.17);
      b(m.sand,-.18,.19,.32,2.33,.021,4.91,'entry');
      sign(m.gold,'TECHNOGYM',-1.02,1.524,3.18,.344,.11);
      b(m.steel,-1.04,-1.852,10.54,3.15,.605,.14);
      sign(m.gold,'TECHNOGYM',-1.05,-1.787,10.69,.305,.11);
      // The photographed return fence terminates at the service portal,
      // with a genuine break at the driveway; never fence across its mouth.
      for(const z of [1.79,3.69,5.59,7.49]){
        b(m.silver,5.336,z,.31,.078,1.62,.071);
        for(let i=1;i<7;i++)b(m.silver,5.336,z+i*.27,.31,.045,1.61,.048);
      }
      for(const y of [.34,1.89]){
        b(m.silver,5.336,5.59,y,.08,.065,7.68);
        b(m.silver,3.95,9.41,y,2.84,.065,.085);
      }
      for(let i=0;i<=10;i++)b(m.silver,2.58+i*.275,9.41,.31,.052,1.62,.057);
      roof(-7.11,4.28,-20.94,-1.88,12.1,m.cream);
      b(m.steel,-1.36,-15.32,11.49,4.05,.46,2.95,'roof');
      for(let i=-2;i<=2;i++)b(m.silver,-1.36+i*.76,-15.32,11.93,.53,.13,2.76,'roof');
      return;
    }
    // The rear row faces Ciawi I, not Wolter. The atlas puts these walls
    // almost on the kerb. Cut the front back into each owner by a full bay
    // to preserve the lane, continuous public strip and a recessed doorstep.
    const west=id==='w528332471', mid=id==='w528332472', w=front.l/2-.53;
    const rise=west?5.72:3.64;
    pave([[-w,-18.51],[w,-18.51],[w,-2.14],[-w,-2.14]],.31);
    b(mid?m.sand:m.cream,0,-11.44,.31,2*w-.36,rise-.31,13.83);
    bank(-w+.48,-.29,-4.48,.76,1.85,2,m.wood);
    bank(.57,2.26,-4.47,.35,2.31,1,m.wood,'entry');
    if(west){
      // FOOGU at 79 is behind the corner, not a second nightclub marker
      // along the arterial. Fit the speakeasy entrance to this narrow apron.
      bank(-w+.5,w-.5,-4.47,3.45,1.41,4);
      for(let i=0;i<13;i++)b(m.wood,-w+.5+i*.34,-4.17,.34,.134,2.48,.38,'screen');
      b(m.steel,1.43,-2.51,2.92,2.91,.59,.19,'marker');
      sign(m.cream,'FOOGU',1.43,-2.422,3.05,.316);
      // This lane partly crosses the original OSM wall line. Return the
      // paving from the recessed room to the level of the actual public walk.
      const vEnd=[.52,2.34].map(u=>(6089.04-f.cz-u*f.u[1])/f.v[1]);
      const ramp=ext([[f.P(.52,-2.14),f.P(2.34,-2.14),f.P(2.34,vEnd[1]),f.P(.52,vEnd[0])]],PLINTH_EMBED_Y,.31);
      const p=ramp.attributes.position;
      for(let i=0;i<p.count;i++)if(p.getY(i)>.2 && p.getZ(i)<6089.1)p.setY(i,.46);
      ramp.computeVertexNormals();
      put(m.paver,ramp,'walk-link');
      dress([1.42,-4.31],[1.43,(vEnd[0]+vEnd[1])/2],[
        {bounds:[.63,2.23,-4.21,-3.28],y:.31,kinds:['threshold']},
        {bounds:[-1.68,-.24,-3.73,-2.33],y:.31,kinds:['host']},
      ]);
    }
    const ridge=frame(...f.P(0,-11.44),f.a+Math.PI/2);
    put(mid?m.tile:m.dark,hip(ridge,-7.05,7.05,-w,w,rise-.06,record.h),'roof');
    b(m.wood,1.43,-3.57,2.77,2.81,.15,2.11);
    for (const x of [.18,2.68])b(m.steel,x,-2.75,.31,.1,2.47,.1);
  });
  submitScbdPlanting(ctx,'gunawarman-corners',plants);
}

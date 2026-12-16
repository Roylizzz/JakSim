import { put3DText } from './text-3d.js';

// The shafts do not share the podium contour. Keep the actual stand-off
// between the wing and the office tower; the seam below is shared retail.
export const PLAZA_SHAFT = Object.freeze({ x:-554, z:1078.5, w:48, d:31 });
export const PLAZA_LV = Object.freeze({ x:-525.7, z:1078.2, face:-523.15, z0:1066.5, z1:1089.9 });
export const PLAZA_LINK = Object.freeze({ x0:-538.4, face:-533.35, z0:1095, z1:1116.0 });

export function buildPlazaHyattSeam(ctx, m, fid) {
  const { LMK, LK } = ctx;
  const { frame, box, ext, tectonicCanopy } = LK;
  const put = (mat,g) => LMK.put(mat,g,fid);
  const f = frame(PLAZA_LV.x,PLAZA_LV.z,-Math.PI/2);
  const lv = [[-11.7,-3],[11.7,-3],[11.7,1.5],[9.4,2.55],[-9.1,2.55],[-11.7,1.68]];
  const hull = (mat,ring,low,high) => put(mat,ext([ring.map(p=>f.P(...p))],low,high));
  // Raised silver-grey skin, black fins and angled returns, above a lower
  // glass arcade. Measured to the atlas edge, exact panel heights inferred.
  hull(m.dark,lv,6.1,24.4);
  hull(m.steel,[[-11.65,0.9],[11.65,0.9],[11.65,1.52],[9.4,2.58],[-9.1,2.58],[-11.65,1.69]],21.24,23.75);
  for (const [u0,u1,v,y0,y1] of [[-9,-3.15,2.57,8.5,21.16],[-3.03,3.07,2.57,10.8,21.14],[3.21,9.27,2.57,7.18,21.16]]) {
    put(m.steel,box(f,(u0+u1)/2,v,y0,u1-u0,y1-y0,0.14));
    put(m.dark,box(f,u1+0.06,v+0.06,y0,0.065,y1-y0,0.08));
  }
  put(m.glass,box(f,0,1.42,0.34,21.9,5.76,0.17));
  for (const u of [-10.5,-7.2,-3.6,0,3.6,7.2,10.5]) {
    put(m.steel,box(f,u,1.49,0.33,0.14,5.77,0.31));
  }
  put(m.stone,box(f,0,0.02,0.12,23.4,0.20,7.15));
  put(m.warm,box(f,0,1.4,5.82,22.25,0.24,0.42));
  const badgeU=-7.85;
  put(m.dark,box(f,badgeU,2.73,21.1,2.91,2.96,0.26));
  put3DText(LMK,m.mark,'LV',...withHeight(f.P(badgeU,2.875),21.63),1,0,1.79,0.14,fid,0.04,0.12);
  put(m.dark,box(f,4.46,2.72,21.5,8.44,1.53,0.18));
  put3DText(LMK,m.mark,'LOUIS VUITTON',...withHeight(f.P(4.46,2.825),21.86),1,0,0.59,0.11,fid,0.08,0.1);

  // Recessed glass connector behind the drive, with the projecting warm
  // stone head and green strip seen in the east/oblique owner photos.
  const link = frame(PLAZA_LINK.face, (PLAZA_LINK.z0+PLAZA_LINK.z1)/2, -Math.PI/2);
  const width = PLAZA_LINK.z1-PLAZA_LINK.z0;
  put(m.stone,box(link,0,-2.52,-0.16,width,33.66,5.0));
  put(m.dark,box(link,0,0,0.32,width-2.3,26.24,0.17));
  put(m.shop,box(link,0,0.14,0.35,width-2.43,6.73,0.17));
  for (let level=0;level<4;level++) {
    const y=7.15+level*4.78;
    put(m.glass,box(link,0,0.19,y,width-2.47,4.59,0.12));
    put(m.warm,box(link,0,0.29,y-0.12,width-1.93,0.24,0.22));
  }
  for(const u of [-9.5,-6.9,-3.45,0,3.45,6.9,9.5]) {
    put(m.warm,box(link,u,0.24,0.32,0.12,26.61,0.28));
  }
  for(const u of [-9.94,9.94]) {
    put(m.warm,box(link,u,0.18,0.32,0.78,33.0,0.48));
  }
  put(m.warm,box(link,0,0.28,27.1,width,5.85,0.46));
  put(m.roof,box(link,0,-2.49,33.49,width,0.19,5.73));
  put(m.stone,box(link,0,0.26,33.64,width,0.67,0.44));
  put(m.soil,box(link,0,-0.55,33.68,width-0.9,0.11,0.94));
  for (let u=-9.6;u<9.7;u+=0.86) {
    const [x,z]=link.P(u,-0.55);
    window.__EXTRA_SHRUBS?.push([x,33.79,z,u,1.22,0.99,1.2,0.14,0.43,0.16]);
  }
  tectonicCanopy(LMK,link,{ uMid:0,vWall:0.22,outDir:1,yCanopy:6.44,width:14.75,depth:2.34,thick:0.25,
    support:'tie-rods',yAnchor:9.3,nSupports:4,wallEmbed:0.24,
    fasciaMat:m.warm,soffitMat:m.dark,glassMat:m.canopy,steelMat:m.steel,glowMat:m.glow,fid });
  // The lower private apron stays entirely behind the mapped sidewalk;
  // its geometry does not add a route or gates to the transport graph.
  put(m.paver,box(link,0,1.26,0.1,width-0.17,0.22,2.1));
}

function withHeight([x,z],y) { return [x,y,z]; }


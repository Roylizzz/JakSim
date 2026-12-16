// Public-facing ensemble along Kebon Sirih and M.H. Thamrin.
// Geometry sources & interpretation: docs/research/bi-south-gardens.md.
// Lanes, the bus stop and the marked parking lot belong to their original layers.
const WEST_HUB = [-649, -100];
const SPOKES = [
  [-691.3,-113], [-670,-130.6], [-642,-131.8], [-614.5,-110],
  [-599.8,-59.8], [-642,-67.6], [-692.5,-84],
];
const EAST_EDGE = [
  [-607,-117.8],[-603.8,-108.4],[-583.8,-69.6],[-566.6,-81.9],[-555,-90.8],
  [-549.8,-96],[-546.7,-101.2],[-545,-108],[-546.9,-162.6],
];
// Extend the existing pavement at Halte Kebon Sirih to the curved south verge.
// The route here is outside both lawns; do not connect the internal walks to it.
const SIDEWALK = [
  [-749,-71.4],[-673,-49.9],[-649.2,-44.6],[-629,-41.8],[-609,-40.85],
  [-568,-42.8],[-553,-44],[-544,-46.5],[-537.6,-50.4],[-533.1,-56.7],
  [-530.5,-64.2],[-529.7,-73.5],[-531.1,-104.15],
];
// Mature grouped crowns, smaller specimens on the verge, and clear glades.
// Species/scale are illustrative, not an inventory.
const GROVES = [
  // west: grove around the north and east margins
  [-682,-126,7],[-679,-118,1],[-661,-123,6],[-656,-127,7],[-635,-124,10],
  [-627,-119,1],[-621,-113,7],[-617,-103,1],[-611,-95,10],[-606,-84,7],
  [-623,-95,0],[-625,-91,6],[-621,-72,1],[-639,-79,7],[-673,-85,0],
  [-687,-99,7],[-695,-89,6],
  // east: heavier crowns on the curved boundary, recess in front of the low roofs
  [-553,-149,6],[-550,-139,7],[-553,-128,1],[-551,-118,7],[-553,-106,10],
  [-560,-94,7],[-566,-104,1],[-574,-108,10],[-570,-89,6],[-579,-82,7],
  [-592,-109,0],[-600,-114,11],[-576,-96,0],
  // Kebon Sirih strip between the internal drive and public sidewalk
  [-737,-83,1],[-724,-80,6],[-711,-76,7],[-703,-72,1],[-694,-72,7],
  [-684,-67,10],[-670,-61,6],[-661,-62,7],[-651,-57,1],[-639,-56,6],
  [-629,-51,10],[-617,-48,7],[-606,-47.6,1],[-597,-48.8,6],[-585,-50,1],
  [-575,-55,7],[-569,-64,1],[-561,-58,0],[-554,-65,10],[-546,-75,7],
  [-539,-81,11],[-537,-91,11],
  // Small crowns along the narrow south bank of Kali Cideng. The north
  // bank widens at the bend before the Taman Kebon Sirih II junction.
  [-710,-27.5,11],[-700,-24.75,8],[-690,-22,11],[-680,-19.3,7],
  [-640,-7,6],[-630,-22.5,11],[-620,-20,0],[-611,-18,1],[-602,-15,6],
];

export function buildBiGardens(ctx, { stone, edge, pale, grey, pushTree, putShrub }) {
  const { LMK, LK, ext, cyl, box } = ctx;
  const paved = (ring, material, top) => LMK.put(material, ext([ring], .04, top), -1);
  // One continuous ring per ribbon. Shared mitres, no end caps at each bend.
  function ribbon(p, width, material, top, offset = 0) {
    const normals = p.slice(1).map(([x,z],i) => {
      const dx=x-p[i][0], dz=z-p[i][1], length=Math.hypot(dx,dz);
      return [-dz/length,dx/length];
    });
    const side = d => p.map(([x,z],i) => {
      const a=normals[i-1] ?? normals[0], b=normals[i] ?? normals.at(-1);
      const k = d / (1 + a[0]*b[0] + a[1]*b[1]);
      return [x+k*(a[0]+b[0]), z+k*(a[1]+b[1])];
    });
    paved([...side(offset-width/2),...side(offset+width/2).reverse()],material,top);
  }
  const [x,z] = WEST_HUB;
  for (const [tx,tz] of SPOKES) {
    const d=Math.hypot(tx-x,tz-z), f=LK.frame(x,z,Math.atan2(tz-z,tx-x));
    LMK.put(stone, box(f,(d+3.6)/2,0,.04,d-3.6,.18,2.05),-1);
  }
  // Octagonal, open, paved node rather than a built pavilion.
  LMK.put(edge,cyl(x,z,.04,.21,5.1,5.1,8),-1);
  LMK.put(stone,cyl(x,z,.245,.043,4.6,4.6,8),-1);
  ribbon(EAST_EDGE,2.15,stone,.22);
  ribbon(EAST_EDGE,.24,edge,.26,-1.05);
  ribbon(SIDEWALK,2.42,stone,.23);
  ribbon(SIDEWALK,.22,pale,.27,1.21);
  ribbon(SIDEWALK,.17,grey,.255,-1.18);
  // Pale, unbuilt corner seen in two imagery sets. No permanent station portal
  // inferred from work in progress.
  paved([[-529,-51],[-526,-57.5],[-525.4,-48],[-529,-44],[-541,-43.5],[-535,-46]],edge,.18);
  // Keep the west parking boundary legible without fencing through a drive.
  ribbon([[-700,-86],[-688,-126],[-686,-130]],1.05,edge,.24);
  for (let j=0;j<18;j++) putShrub(-699.7+j*.68,-87-j*2.27,1.15,.78,1.2,j,.23);
  // Lower foliage runs follow the arc; no linear wall across the two lawns.
  for (const path of [
    [[-709,-71.5],[-673,-58.6],[-640,-51.5],[-610,-45.6],[-582,-47.7]],
    [[-572,-49.2],[-555,-51.9],[-544,-58.3],[-537,-70],[-535,-86]],
    [[-548.9,-150],[-548.1,-111],[-552.8,-96.7],[-567,-85.5],[-581,-75.7]],
  ]) {
    for (let i=1;i<path.length;i++) {
      const [x0,z0]=path[i-1], [x1,z1]=path[i], n=Math.ceil(Math.hypot(x1-x0,z1-z0)/2.55);
      for(let j=0;j<n;j++){
        const t=(j+.5)/n;
        putShrub(x0+(x1-x0)*t,z0+(z1-z0)*t,1.52,.67+.1*(j%4),1.32,j+i);
      }
    }
  }
  GROVES.forEach(([tx,tz,sp],i)=>pushTree(tx,tz,sp,.94+.06*(i%5),1.05));
}

// A single low group on the pale, divided patch, not a row of red office
// buildings. No facility ID, tenant, or operational function inferred.
export function buildBiRoofGroup(ctx, fid, { wall, band, cap, base }) {
  const { LMK, box, LK } = ctx;
  const f = LK.frame(-587.8,-136.6,-.058);
  const put = (mat,...dims)=>LMK.put(mat,box(f,...dims),fid);
  put(base,0,0,.03,42,.21,35.5);
  // Lower roofs to the east in two short rows; paired longer sheds to west.
  for (const [u,v,w,d,h] of [
    [-16,-1,7.8,29,3.25],[-6.65,1,7.6,27,3.7],
    [2.5,-8,5.8,12,2.9],[9.3,-8,5.8,12,2.9],[16.1,-8,5.8,12,2.9],
    [2.5,7.7,5.8,12,3.15],[9.3,7.7,5.8,12,3.15],[16.1,7.7,5.8,12,3.15],
  ]) {
    put(wall,u,v,.215,w-.55,h-.42,d-.6);
    put(band,u,v,h-.22,w-.25,.23,d-.27);
    put(cap,u,v,h,w,.19,d);
    for(const side of [-1,1]) put(wall,u+side*(w/2-.1),v,h+.15,.17,.18,d);
  }
}

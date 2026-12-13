import { union } from 'martinez-polygon-clipping';
import { distToRingBoundary, pointInRing } from '../arch/tectonic-kernel.js';
import site from './pacific-place.site.json' with { type:'json' };

// One slab datum, not a claim that the hotel's named levels equal mall floors.
const deck=site.levels.deck[2];
export const PP_SKYLIGHT=[-1949.5,4542];
export const PP_SOIL=deck+.33;
const around=([x,z],r,a)=>[x+r*Math.cos(a),z+r*Math.sin(a)];
const ellipse=([x,z],rx,rz,n)=>Array.from({length:n},(_,i)=>{
  const a=i*2*Math.PI/n;
  return [x+rx*Math.cos(a),z+rz*Math.sin(a)];
});

// Two distinct OSM owners, but the shared boundary is below
// this level. The former back-to-back parapets cut right through the garden
// and the fan plant. Keep the two slabs selectable; only the outside has a rim.
export function pacificRoofPerimeter(mall,north) {
  if(!mall || !north) return mall || north;
  const closed=r=>[r.concat([r[0]])];
  const joined=union(closed(mall),closed(north));
  return joined?.length===1 && joined[0].length===1 ? joined[0][0].slice(0,-1) : null;
}

// The paths are the exposed continuous limestone deck, not coplanar strips.
// The elongated south lawn leaves the 2 m branches w1505324316/18 clear,
// meeting w1505324317, then w1505324314 towards the private pool. Stop the
// inward axes at the atrium: their projected join lies *inside* the skylight.
// Historical oblique: Bagus Tri Laksono, Indonesia Design, 22 May 2018.
// https://indonesiadesign.com/story/intelligent-modern-apartment-pacific-place/
const arc=(from,to,n=8)=>Array.from({length:n+1},(_,i)=>
  around(PP_SKYLIGHT,22.9,(from+(to-from)*i/n)*Math.PI/180));
const star=[-1949.5,4499.6];
const starOutline=Array.from({length:16},(_,i)=>around(star,i%2 ? 8.1 : 10.6,i*Math.PI/8));
const southNode=[-1955.25,4589.25];
const eastNode=[-1923.2,4568.5];
const lagoon=[[-2006,4506],[-2003,4500],[-1999,4494],[-1994,4491],[-1985,4491],
  [-1982,4494],[-1981,4502],[-1982,4514],[-1986,4519],[-1995,4521],[-2004,4517]];
const beds=[
  // The east short pitch and the maintenance end of the compound each have
  // their own access. The breaks in this crescent are intentional.
  [...arc(215,264),[-1952.5,4515],[-1962,4516],[-1973,4521],[-1975,4525]],
  [...arc(276,306),[-1932.6,4521.7],[-1936,4516],[-1946.5,4515]],
  [...arc(154,207),[-1979,4526],[-1983,4531],
    // w1505324305 forks south into w1505324304, leaving an L-shaped return.
    [-1975.4,4531.5],[-1975.4,4534.5],[-1978.5,4534.5],[-1978.5,4541],
    [-1981.5,4541],[-1981.5,4534.5],[-1984,4534.5],[-1985,4541],[-1985,4553],[-1982,4559],[-1980,4559]],
  [...arc(55,128),[-1972,4565],[-1976.8,4563],[-1976.8,4575],[-1960,4586.3],
    [-1956,4584],[-1952,4584],[-1950,4586.9],[-1933.7,4573.2],[-1933.7,4563]],
  [...arc(23,42),[-1930,4559.5],[-1924.5,4563],[-1918,4563],[-1917,4555],[-1919,4551]],
  [[-2004,4582],[-1998,4580],[-1980,4580],[-1961.5,4592.4],[-1957,4595],
    [-1957,4604.8],[-1970,4604.8],[-1989,4601],[-2004,4602]],
  [[-1953,4604.8],[-1953,4595],[-1949,4591],[-1930.5,4575.6],[-1925,4574],
    [-1925,4595],[-1930,4596],[-1944.2,4596],[-1944.2,4604.8]],
  [[-1921.2,4574],[-1917,4571],[-1906,4571.5],[-1906,4595],[-1918,4595],[-1921.2,4592]],
  [[-2004,4525],[-1999,4524],[-1995,4527],[-1995,4540],[-2004,4540]],
  [[-1977,4484],[-1962,4484],[-1962,4511],[-1972,4514],[-1975,4511]],
  [[-1937,4485],[-1933,4485],[-1933,4514],[-1937,4512]],
];

// The native plant emitter consumes these anchors together with the beds.
// Filter against the inset soil, not against a radius from the dome.
export function pacificPlanting() {
  const trees=[],shrubs=[];
  const plot=(ring,x,z)=>{
    if(!pointInRing(x,z,ring)||distToRingBoundary(x,z,ring)<1.2) return;
    if(trees.every(([u,v])=>Math.hypot(x-u,z-v)>7.6)) trees.push([x,z]);
    else shrubs.push([x,z]);
  };
  for(const ring of beds) {
    const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);
    const x1=Math.max(...xs),z1=Math.max(...zs);
    for(let z=Math.min(...zs)+2.1,j=0;z<z1;z+=5.1,j++)
      for(let x=Math.min(...xs)+2+(j%2)*2.35;x<x1;x+=4.95) plot(ring,x,z);
  }
  // Leave the pool coping and the trellis strip free. Compact clusters
  // articulate the western edge instead of pushing roots into the water.
  for(const p of [[-2004.1,4506],[-2002,4514],[-1996,4518],[-1986,4516],[-1992,4493]])
    plot(lagoon,...p);
  return {trees,shrubs};
}

export function buildPacificParterre(ctx,palette,fid) {
  const {ext,safeInset}=ctx.LK;
  const {cream,stone,green,metal,bronze}=palette;
  const put=(m,rings,y0,y1)=>ctx.LMK.put(m,ext(rings,y0,y1),fid);
  // Coping, recessed soil, seating lip. Every vertical section starts at
  // its true support. The turf is not hidden under a solid cap.
  for(const ring of beds) {
    const inner=safeInset(ring,.32);
    put(stone,[ring,inner],deck,PP_SOIL+.095);
    put(green,[inner],deck,PP_SOIL);
  }
  // A single eight-pointed outline replaces two crossed limestone plates.
  // The octagonal core stays clear of both the north portal and the plant.
  const inner=ellipse(star,3.4,3.4,8),well=ellipse(star,2.84,2.84,8);
  put(stone,[starOutline,safeInset(starOutline,.42)],deck,deck+.07);
  put(cream,[inner,well],deck,deck+.54);
  put(green,[well],deck,deck+.45);
  for(const [c,r] of [[southNode,3.61],[eastNode,2.55]]) {
    put(stone,[ellipse(c,r,r,16),ellipse(c,r-.29,r-.29,16)],deck,deck+.045);
    put(bronze,[ellipse(c,r*.46,r*.46,12)],deck,deck+.045);
  }
  // Elliptical slot drain just outside the raised skylight curb. Neither
  // the paving nor the lawn projects under the glass.
  put(metal,[ellipse(PP_SKYLIGHT,18.46,14.86,40),ellipse(PP_SKYLIGHT,18.16,14.56,40)],deck,deck+.04);
  put(green,[lagoon],deck,PP_SOIL);
}

// Wisma Mandiri I/II: two approaches, through neither Thamrin 10 nor
// the tower footprints. Joint locations from world-canonical, not inferred
// shortcuts. See docs/research/wisma-mandiri.md for driving assumptions.
export const WISMA_LOT='w458638482';

const approaches={
  w458638756:[1,-478,24.5,-472,25], w1040404199:[1,-472,25,-462,24.5],
  w458638757:[1,-460.5,42.5,-471.5,44], w1107211045:[1,-471.5,44,-476,44],
  w458638479:[0,-379.5,-19.5,-457.5,76.5],
  w462302025:[0,-422,-16.5,-423,-28], w1107211044:[0,-423,-28,-423.5,-37.5],
  w1107211043:[0,-377.5,-29,-375,-40.5], w1107216549:[0,-378.5,-11.5,-377.5,-29],
  w458638481:[1,-401,22,-378.5,-11.5], w595354081:[1,-378.5,-11.5,-369,20.5],
  w975911430:[1,-385,21.5,-387,-11], w1107216548:[1,-385,21.5,-401,22],
  w1107216545:[1,-401,22,-398,66], w657131797:[1,-398,66,-350,61],
  w1107216546:[1,-350,61,-353,20.5], w1107216547:[1,-353,20.5,-385,21.5],
};
const nodes={
  w521425771:[[-478,24.5],[-476,44]],
  w248618360:[[-423.5,-37.5],[-375,-40.5]],
  w458638479:[[-422,-16.5],[-462,24.5],[-460.5,42.5]],
  w458638481:[[-387,-11]],w1107216547:[[-369,20.5]],w1107216549:[[-379.5,-19.5]],
};
const ids=new Set([...Object.keys(approaches),...Object.keys(nodes)]);
const throat=new Set(['w458638756','w1040404199','w458638757','w1107211045','w1107211044']);

export function prepareWismaMandiriAccess(roads,q){
  if(q!==.5)return;
  const found=new Map();
  for(const r of roads)if(ids.has(r.id)){
    if(found.has(r.id)||!r.p||r.y||r.ly||r.underpass)return;
    found.set(r.id,r);
  }
  if(found.size!==ids.size)return;
  for(const [id,[o,x,z,u,v]] of Object.entries(approaches)){
    const r=found.get(id),p=r.p;
    if(r.c!=='service'||r.o!==o||p[0]*q!==x||p[1]*q!==z||p.at(-2)*q!==u||p.at(-1)*q!==v)return;
  }
  // Restore simplified-away points only on the same surveyed line; no
  // mutation until the entire kit, including both arterials, matches.
  const fits=[];
  for(const [id,pins] of Object.entries(nodes)){
    const r=found.get(id),p=Array.from(r.p);
    if(!approaches[id]&&r.c!=='primary')return;
    for(const [x,z] of pins){
      if(p.some((n,i)=>!(i%2)&&n*q===x&&p[i+1]*q===z))continue;
      let joined=false;
      for(let i=0;i<p.length-2;i+=2){
        const a=p[i]*q,b=p[i+1]*q,dx=p[i+2]*q-a,dz=p[i+3]*q-b;
        const t=((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz);
        if(t>0&&t<1&&Math.hypot(a+t*dx-x,b+t*dz-z)<.55){
          p.splice(i+2,0,x/q,z/q);joined=true;break;
        }
      }
      if(!joined)return;
    }
    fits.push({r,p,pins});
  }
  for(const {r,p,pins} of fits){
    r.p=p;r._pts=undefined;r._garagePins=pins;
  }
  for(const id of Object.keys(approaches)){
    const r=found.get(id);
    r.w=r.o?3.5:5.2;
    r._garageApron=r._garageUnmarked=true;
    if(throat.has(id))r._garageThroat=true;
  }
  // At the south wall the mapped centreline clips the plinth. Ease the
  // two inner bends out into the lot without moving either end or the path.
  const south=found.get('w657131797');
  south.p=[-398,66,-396,68.5,-393,69.5,-362,67.5,-356,66.5,-354,64.5,-350,61].map(v=>v/q);
  south._pts=undefined;
}

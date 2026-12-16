// Keep the private ground aisle on the native traffic graph. This is a game
// connection between mapped openings, not a new public road or a survey of
// the garage. See docs/research/cakrawala-garage.md.
export const PARKING_AISLE='syn_cakrawala_aisle';
export const GARAGE_PORTALS=[[-373.5,290],[-326.5,291]];
const entries={
  w975867449:[0,-455.5,289.5,...GARAGE_PORTALS[0]],
  w913747758:[0,...GARAGE_PORTALS[1],-322,364.5],
  w458634532:[1,-410,363.5,-460.5,289.5],
  w1154763985:[1,-460.5,289.5,-474.5,289],
  w758969155:[1,-321.5,375.5,-322,369],
  w1493458230:[1,-322,369,-322,364.5],
  w458634534:[1,-322,364.5,-318,368.5],
  w1493458229:[1,-318,368.5,-317.5,375.5],
  w556966711:[1,-477.5,371,-260,368.5],
};
const keys=new Set(Object.keys(entries));
const sidePins=[[-321.5,375.5],[-317.5,375.5]];
const westPin=[-455.5,289.5];
export function prepareCakrawalaAccess(roads,q) {
  if(q!==.5)return;
  const group=roads.filter(r=>keys.has(r.id)),byId=new Map(group.map(r=>[r.id,r]));
  if(group.length!==keys.size||byId.size!==keys.size)return;
  const at=(r,i,x,z)=>r.p[i]*q===x&&r.p[i+1]*q===z;
  for(const r of group){
    const [o,x,z,u,v]=entries[r.id];
    if(!r.p||r.y||r.ly||r.underpass||r.o!==o||r.c!==(r.id==='w556966711'?'secondary':'service')||
      !at(r,0,x,z)||!at(r,r.p.length-2,u,v))return;
  }
  const west=byId.get('w458634532');
  if(!west.p.some((_,i)=>!(i%2)&&at(west,i,...westPin)))return;
  // Restore the two lost collinear junctions on KH Wahid Hasyim in the
  // simplified atlas. Leave the canonical coordinates and directions intact.
  const street=byId.get('w556966711'),p=street.p.slice();
  for(const [x,z] of sidePins){
    let found=false;
    for(let i=0;i<p.length-2;i+=2){
      if(p[i]*q===x&&p[i+1]*q===z){found=true;break;}
      if(p[i]*q<x&&p[i+2]*q>x&&p[i+1]*q===z&&p[i+3]*q===z){
        p.splice(i+2,0,x/q,z/q);found=true;break;
      }
    }
    if(!found)return;
  }
  street.p=p;street._pts=undefined;street._garagePins=sidePins;
  west._garagePins=[westPin];
  for(const r of group)if(r.c==='service'){
    // 3.2 m in the simplified atlas classifies this entire garage as
    // motorbike-only. Keep the east alley a narrow, unpainted shared lane.
    r.w=r.o?3.5:r.id==='w913747758'?4.8:5.2;
    if(!r.o){r._garageUnmarked=true;r._garageApron=true;}
    if(r.id==='w758969155'||r.id==='w1493458230'||r.id==='w458634534'||r.id==='w1493458229')
      r._garageThroat=true;
  }
  if(!roads.some(r=>r.id===PARKING_AISLE))roads.push({
    id:PARKING_AISLE,k:'r',c:'service',w:5.2,ln:1,o:0,p:GARAGE_PORTALS.flat().map(v=>v/q),
    _garageUnmarked:true,_garageApron:true,
  });
}


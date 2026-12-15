/* Menara BCA, w492250605. Source register: docs/research/menara-bca-skye.md.
   Local u points SSE to the narrow, scalloped end; +v towards Teluk Betung.
   One taper for the fins, slab, SKYE edge and garden. Dimensions are fitted,
   not surveyed. No assumptions about OSM ring order. */
export const BCA = { x:-562, z:1435, yaw:.995, base:24, deck:215.4, crest:230 };
export const SKYE_DRUM = { uc:-3, vc:0, rx:13.5, rz:13.5 };
export const SKYE_DIMS = { floorTop:.22, canopyY:3.68 };
export const SKYE_POOL = { u0:20.1, u1:23.5, inner:7.25, outer:6.55 };
export const SKYE_BAR = { u0:9.7, u1:18.8, v0:-10.85, v1:-7.7, eave:3.21 };
export const SKYE_EDGES = { uWest:-7, uEnd:31, shoulder:19.6, tip:11.4 };
const {uWest,uEnd,shoulder,tip}=SKYE_EDGES;
const range = (a,b,n) => Array.from({length:n+1}, (_,i)=>a+(b-a)*i/n);
export const halfWidth = u => shoulder+(tip-shoulder)*(u-uWest)/(uEnd-uWest);
// Recessed glass window between the two slender corner returns.
export const inlet = v => uEnd-.84-1.25*(1-(v/7.6)**2);
export const nose = () => range(-7.6,7.6,8).map(v=>[inlet(v),v]);
export const towerRing = () => [[uWest,-shoulder],[uEnd,-tip],[uEnd,-7.6],
  ...nose(),[uEnd,7.6],[uEnd,tip],[uWest,shoulder]];

export function drumPoint(th,grow=0){
  const {uc,vc,rx,rz}=SKYE_DRUM;
  return [uc+(rx+grow)*Math.cos(th),vc+(rz+grow)*Math.sin(th)];
}
export const inDrum = (u,v,m=0) => Math.hypot(u-SKYE_DRUM.uc,v)<SKYE_DRUM.rx+m;
export function floorRing(){
  const th=Math.acos((uWest-SKYE_DRUM.uc)/(SKYE_DRUM.rx-.12));
  return [...towerRing(),...range(th,-th,32).map(t=>drumPoint(t,-.12))];
}
export const poolRing = () => {
  const {u0,u1,inner:i,outer:o}=SKYE_POOL;
  return [[u0,-i],[u1,-o],[u1,o],[u0,i]];
};
export const barRing = () => {
  const {u0,u1,v0,v1}=SKYE_BAR;
  return [[u0,v0],[u1,v0],[u1,v1],[u0,v1]];
};
export function planters(){
  const sides=[-1,1].map(s=>{
    const p=(u,d)=>[u,s*(halfWidth(u)-d)];
    return {id:s<0?'east':'west',ring:[p(-6,.58),p(28,.58),p(28,2.46),p(-6,2.46)],
      line:range(-5.4,27.4,25).map(u=>p(u,1.52))};
  });
  const arc=v=>[26.8+1.1*(v/9)**2,v];
  const edge=range(-9,9,14).map(arc);
  return [...sides,{id:'end',ring:[...edge.map(([u,v])=>[u+.9,v]),...edge.slice().reverse().map(([u,v])=>[u-.9,v])],line:range(-8.3,8.3,14).map(arc)}];
}
export function canopy(){
  // Rectilinear steel fascia after the remodel. Rear corners stop short
  // of the west/east planter beds. The pool end is entirely open to sky.
  const inner=range(-1.37,1.37,28).map(t=>drumPoint(t,-.08));
  const outer=[[4.7,-14.05],[13.35,-11.85],[13.35,11.85],[4.7,14.05]];
  const cols=[[5,-12.9],[5,12.9],[12.96,-7],[12.96,-3.5],[12.96,3.5],[12.96,7],[12.96,10.6]];
  return {inner,outer,cols,ring:[...outer,...inner.slice().reverse()]};
}

/* Freestanding low tables, curved banquettes and two lounge bays. Fitted,
   not an inventory. Keep the middle path free right up to the pool. */
export const loungeCurve = v => 14.62+.36*Math.cos(v*1.29);
export const loungeV = () => range(-6.85,6.85,26);
export const tables = () => [
  ...[-6,-4.52,-3.04,-1.56,1.56,3.04,4.52,6].map(v=>({u:loungeCurve(v)+1.33,v,seats:0})),
  ...[[4,13.5],[7,12.9],[10,12],[15,10.3],[18.4,9.8],[21.5,9.6],[7,-12.8]].map(([u,v])=>({u,v,seats:2})),
];
export const daybeds = () => [20.7,23.3].map(u=>({u,v:-8.62,len:1.05,w:2.2}));
export const planterTrees = () => planters().flatMap(({line})=>line
  .filter((_,i)=>i%6===2).map(([u,v])=>({u,v})));
export const uplights = () => planters().flatMap(({line})=>line.filter((_,i)=>i%4===1));

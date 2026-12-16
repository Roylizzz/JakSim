import { clearance } from './grogol-campus-plan.js';

export const SARANA_ID='w497547356';
export const SARANA_REAR='w497547360';
export const PRAJA_ID='w499205079';
export const NORTH_LOW='w497570571';
export const PALE_LOW='w497570570';
const entry=(n,h,lv,t,note)=>({n,h,lv,t,st:3,note,own:true});
export const SARANA_PRECINCT_CURATION={
  [SARANA_ID]:entry('Gedung Sarana Jaya',63.2,17,'office',
    'Jl. Budi Kemuliaan I No. 1. Pemilik mencatat 17 lantai; tinggi, mahkota piramida dan detail sore hari diperkirakan dari foto dan citra udara.'),
  [SARANA_REAR]:entry('Gedung sisi utara Sarana Jaya',11.6,3,'building',
    'Atap terang dan lekukan tapak berdasarkan citra udara Juli 2025. Fungsi dan tinggi bangunan perkiraan.'),
  [PRAJA_ID]:entry('Gedung Praja Gambir · Kelurahan Gambir',25.0,7,'village_office',
    'Jl. Budi Kemuliaan No. 12. Nama instansi dan alamat dari Pemprov DKI; tujuh lantai berdasarkan OpenStreetMap. Eksterior merupakan perkiraan.'),
  [NORTH_LOW]:entry('Bangunan rendah · Budi Kemuliaan I',7.0,2,'building',
    'Bentuk tapak dan atap dari OSM dan citra Juli 2025. Penggunaan bangunan belum terverifikasi.'),
  [PALE_LOW]:entry('Bangunan tepi Jl. Budi Kemuliaan',4.9,1,'utility',
    'Eksterior atap terang sesuai citra udara Juli 2025. Fungsi teknis tidak dimodelkan.'),
};
const KZONE={x:[-965,-779],z:[-556,-392]};
const PARK=[
  [-822.55,-490.8,.374],[-825.3,-483.4,1.94],[-821.2,-483.5,1.94],
  [-816.9,-476.22,1.94],[-811.52,-475.90,1.94],[-803.9,-475.75,1.94],[-805.66,-477.91,.38],
  [-922.76,-507.82,.38],[-923.9,-511.7,.38],[-921.54,-515.85,.38],
];
const TREES=[
  [-839.43,-440.52,2,.76],[-832.97,-441.18,11,.53],[-834.92,-433.67,2,.67],[-832.45,-430.65,11,.83],
  [-823.28,-435.59,2,.9],[-815.50,-431.22,11,.61],[-809.43,-431.83,2,.74],[-803.29,-426.33,11,.64],
  [-883.87,-435.92,2,.81],[-913.48,-446.56,2,.82],[-948.2,-481.82,11,.67],[-955.01,-484.78,2,.78],
  [-923.39,-512.43,2,.9],[-914.87,-521.46,11,.75],[-894.93,-530.86,2,.76],
  [-862.06,-526.55,11,.78],[-836.7,-485.15,2,.75],[-826.42,-488.12,11,.58],[-805.7,-471.36,2,.78],
  [-823.9,-447.32,11,.71],[-924.55,-430.27,11,.82],
];
const WALKS=[
  [[-833.66,-438.69],[-829.23,-434.26],1.34],
  [[-829.23,-434.26],[-822.77,-431.18],1.38],
  [[-822.77,-431.18],[-816.3,-427.9],1.22],
  [[-813.78,-427],[-806.8,-424.23],1.22],
  [[-917.7,-512.2],[-915.75,-515.66],1.12],
  [[-915.75,-515.66],[-915.07,-521.25],1.12],
  [[-823.54,-487.53],[-820.29,-483.98],1.05],
];
export const saranaFrame=(x,z,a)=>{const u=Math.cos(a),v=Math.sin(a);return {x,z,a,u,v,p:(l,w)=>[x+u*l-v*w,z+v*l+u*w]};};
function rectClear(k,f,l,w,rr=.31,rb=.31){
  for(const i of [-1,0,1])for(const j of [-1,0,1]){const [x,z]=f.p(i*l/2,j*w/2);
    if(k.road(x,z)<rr||k.bld(x,z)<rb)return false;
  }
  return true;
}
export function planSaranaGround(roads,blds,crown,parked=[],arrival=null){
  const K=clearance(roads,blds,KZONE), occupied=arrival?[arrival]:[], walks=[], bays=[], trees=[];
  const make=(a,b)=>saranaFrame((a[0]+b[0])/2,(a[1]+b[1])/2,Math.atan2(b[1]-a[1],b[0]-a[0]));
  const block=(x,z,r)=>occupied.some(([g,l,w])=>{
    const X=x-g.x,Z=z-g.z;
    return Math.abs(X*g.u+Z*g.v)<l*.5+r&&Math.abs(-X*g.v+Z*g.u)<w*.5+r;
  });
  for(const [a,b,w] of WALKS){
    const l=Math.hypot(b[0]-a[0],b[1]-a[1]), f=make(a,b);
    if(!rectClear(K,f,l,w,.08,.21))continue;
    if(arrival && [f.p(-l/2,0),[f.x,f.z],f.p(l/2,0)].some(([x,z])=>{
      const [b,L,W]=arrival,X=x-b.x,Z=z-b.z;
      return Math.abs(X*b.u+Z*b.v)<L/2+w && Math.abs(-X*b.v+Z*b.u)<W/2+w;
    }))continue;
    walks.push([f,l,w]);occupied.push([f,l,w]);
  }
  for(const [x,z,a] of PARK){
    const f=saranaFrame(x,z,a);
    if(block(x,z,1.56)||!rectClear(K,f,4.9,2.29)||parked.some(p=>Math.abs(p.y)<1&&Math.hypot(x-p.x,z-p.z)<3.4))continue;
    bays.push([f,4.9,2.29]);occupied.push([f,4.9,2.29]);
  }
  for(const p of TREES){
    const [x,z,sp,s]=p,r=crown(sp,s);
    if(block(x,z,1.1)||K.road(x,z)<Math.max(1.1,r*.63)||K.bld(x,z)<r+.85||trees.some(t=>Math.hypot(t[0]-x,t[1]-z)<3.0))continue;
    trees.push(p);occupied.push([saranaFrame(x,z,0),1.28,1.28]);
  }
  return {walks,bays,trees,K};
}

import * as THREE from 'three';
import { tubeBetween } from '../arch/tectonic-kernel.js';

// The exposed media skin is one installation, not a separate retail
// billboard in front of the curving centre. Sources:
// https://davysukamta.com/portfolio/mal-taman-anggrek-media-facade/
// https://standardvision.com/taman-anggrek
// https://www.mulialand.com/storage/app/media/Portfolio/Retail/Taman%20Anggrek/Compressed/Eksterior-Lobby-dropoff-Mall-Taman-Anggrek.jpg
// The facade consultant quotes a 280m run; the media designer quotes a
// longer run. Follow the mapped east arc; never rescale to either number.
const NE = [-3777,-700], SE = [-3822,-455.5];
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function planMtaMedia(ring){
  if(!ring||ring.length<6)return [];
  const closest=pt=>ring.reduce((best,p,i)=>distance(p,pt)<distance(ring[best],pt)?i:best,0);
  const n=ring.length,start=closest(NE),end=closest(SE);
  if(start===end||distance(ring[start],NE)>8||distance(ring[end],SE)>8)return [];
  const chain=step=>{
    const a=[];
    for(let i=start;i!==end;i=(n+i+step)%n)a.push(ring[i]);
    a.push(ring[end]);return a;
  };
  const area2=ring.reduce((a,[x,z],i)=>a+x*ring[(i+1)%n][1]-z*ring[(i+1)%n][0],0);
  const sign=area2>0?1:-1;
  const path=chain(sign); // A positive XZ boundary faces out to the right.
  const result=[];const m=path.length;
  if(m<8||path.some(([x])=>x<-3848))return [];
  // Lightly soften consecutive segments without adding spline overshoot.
  const edge=path.flatMap((b,i)=>{
    if(i===0||i===m-1)return [b];
    const a=path[i-1],c=path[i+1],k=.20;
    return [[b[0]+(a[0]-b[0])*k,b[1]+(a[1]-b[1])*k],[b[0]+(c[0]-b[0])*k,b[1]+(c[1]-b[1])*k]];
  });
  for(let i=0;i<edge.length;i++){
    if(i===0){result.push(edge[i]);continue;}
    const a=edge[i-1],b=edge[i],k=Math.ceil(distance(a,b)/4.2);
    for(let j=1;j<=k;j++)result.push([a[0]+(b[0]-a[0])*j/k,a[1]+(b[1]-a[1])*j/k]);
  }
  let s=0;
  return result.map((p,i)=>{
    const a=result[Math.max(0,i-1)],b=result[Math.min(result.length-1,i+1)],l=distance(a,b)||1;
    const normal=[(b[1]-a[1])/l,(a[0]-b[0])/l];
    if(i>0)s+=distance(result[i-1],p);
    const recess=Math.exp(-Math.pow((p[1]+542)/22,4));
    const endFade=Math.max(0,1-Math.min(s/17,(result.length-1-i)/6,1));
    const depth=4.05-1.8*recess-1.98*endFade;
    return {p,normal,s,depth,low:8.95+2.12*recess+.35*endFade,top:26.7+.66*recess-.28*endFade};
  });
}
function ribbon(plan, a, b) {
  const pos=[],uv=[],indices=[];
  for(const f of plan)for(const [j,fn] of [a,b].entries()){
    const [y,d]=fn(f);
    pos.push(f.p[0]+f.normal[0]*d,y,f.p[1]+f.normal[1]*d);uv.push(f.s,j);
  }
  for(let i=2;i<pos.length/3;i+=2)indices.push(i-2,i-1,i+1,i-2,i+1,i);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();return g;
}
const mount=(f,y,d)=>new THREE.Vector3(f.p[0]+f.normal[0]*d,y,f.p[1]+f.normal[1]*d);
export function buildMtaMedia(ctx, ring, fid){
  const rows=planMtaMedia(ring);
  if(rows.length<2)return null;
  const {LMK,patch,rep,scene,archSolidPBR}=ctx;
  const shell=patch(new THREE.MeshStandardMaterial({
    color:0x958272,roughness:.55,metalness:.34,side:THREE.FrontSide,
  }), 'mtaMediaV2', sh=>{
    const varying='#include <common>\nvarying vec2 vMtaMediaUv;';
    sh.vertexShader=rep(sh.vertexShader,'#include <common>',varying);
    sh.vertexShader=rep(sh.vertexShader,'#include <begin_vertex>','#include <begin_vertex>\nvMtaMediaUv=uv;');
    sh.fragmentShader=rep(sh.fragmentShader,'#include <common>',varying);
    sh.fragmentShader=rep(sh.fragmentShader,'#include <color_fragment>',`#include <color_fragment>
      float mtaU=vMtaMediaUv.x, mtaV=vMtaMediaUv.y;
      float mtaFinS = mtaU*8.5;
      float mtaFin = mix(.74+.26*smoothstep(.13,.43,abs(fract(mtaFinS)-.5)),.88,
                         smoothstep(.12,.42,fwidth(mtaFinS)));
      float mtaBand = smoothstep(.64,.87,abs(sin(mtaU*.68)));
      float mtaJoint = 1.0-.09*(1.0-smoothstep(.012,.038+fwidth(mtaV),abs(fract(mtaV*7.)-.5)));
      diffuseColor.rgb *= mtaFin * mtaJoint * (1.0-.25*mtaBand);`);
    // Abstract playback instead of an invented live campaign or static
    // broadcast. Keep daylight aluminium independent of emissive content.
    sh.fragmentShader=rep(sh.fragmentShader,'#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      float mtaBody=smoothstep(.012,.035,mtaV)*(1.-smoothstep(.962,.986,mtaV));
      float mtaRibbon=.62+sin(mtaU*.040-uTime*.27)*.22;
      float mtaWave=exp(-11.*abs(mtaV-mtaRibbon));
      float mtaAccent=exp(-17.*abs(mtaV-(1.05-mtaRibbon)))*(.5+.5*cos(mtaU*.09+uTime*.3));
      vec3 mtaEmit=mix(srgb(vec3(.14,.24,.78)),srgb(vec3(.21,.64,.92)),mtaWave);
      mtaEmit=mix(mtaEmit,srgb(vec3(.72,.19,.47)),mtaAccent*.57);
      float mtaGain=mix(.014,1.26,smoothstep(.14,.86,uNight));
      totalEmissiveRadiance += mtaEmit*mtaBody*mtaFin*mtaGain;`);
  });
  const girder=archSolidPBR(new THREE.MeshStandardMaterial({color:0xa9a5a0,roughness:.63,metalness:.25}),
    'mtaTubeV2',{scale:.4,wetK:.19});
  const cap=archSolidPBR(new THREE.MeshStandardMaterial({color:0x474341,roughness:.76,metalness:.17}),
    'mtaFoldV2',{scale:.4,wetK:.18});
  const g=ribbon(rows,f=>[f.low,f.depth],f=>[f.top,f.depth]);
  const mesh=new THREE.Mesh(g,shell);
  mesh.name='Mall Taman Anggrek • Curved media facade';
  mesh.castShadow=true;mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;
  mesh.updateMatrix();mesh.userData.staticFreeze=true;scene.add(mesh);
  // Continuous folded edge, instead of dozens of overlapping rectangles at
  // corners. The soffit returns to the facade, with actual wall connections.
  const y0=f=>[f.low,f.depth], y1=f=>[f.top,f.depth];
  for(const [lo,hi] of [
    [f=>[f.low-.14,.05],y0], [y1,f=>[f.top+.09,f.depth-1.12]], [f=>[f.top+.09,f.depth-1.12],f=>[f.top+.09,.03]],
  ])LMK.put(cap,ribbon(rows,lo,hi),fid);
  // Exposed hollow-section triangles from public project photos. Shorter
  // sections in the recess leave the central canopy and lobby unobstructed.
  let last=null;
  for(const f of rows){
    if(last && f.s-last.s<7.2 && f!==rows.at(-1))continue;
    const upper=mount(f,f.top+.18,f.depth-.13),wall=mount(f,27.13,.10);
    const stem=mount(f,Math.min(28.43,f.top+1.64),.46);
    const lower=mount(f,f.low+.58,f.depth-.16),base=mount(f,f.low+1.79,.10);
    for(const [a,b,r] of [[upper,stem,.085],[stem,wall,.081],[lower,base,.069]])
      LMK.put(girder,tubeBetween(a,b,r,6),fid);
    if(last){
      LMK.put(girder,tubeBetween(mount(last,last.top+.18,last.depth-.13),upper,.083,6),fid);
      LMK.put(girder,tubeBetween(mount(last,Math.min(28.43,last.top+1.64),.46),stem,.064,6),fid);
    }
    last=f;
  }
  return mesh;
}

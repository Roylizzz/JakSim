import { PEMUDA_POOL, pemudaJets } from '../world/pemuda-island-plan.js';
import * as THREE from 'three';
import { craterUniforms } from '../disaster/crater-shader.js';
import { basinUniforms, DRY_BASIN_GLSL, FOUNTAIN_PUMP_GLSL } from '../disaster/fountain-basins.js';
export function createPemudaStreams(ctx) {
  const pool=ctx.fountainBasins?.find(b=>b.id===PEMUDA_POOL);
  return pool ? createFountainStreams(ctx,pool,pemudaJets(),'Senayan fountain ring') : null;
}
export function createFountainStreams(ctx,pool,fans,name) {
  if (!fans.length) return null;
  const geo = new THREE.InstancedBufferGeometry();
  const vertices = [], idx = [], slices = ctx.MOBILE ? 12 : 18;
  for (let i=0; i<=slices; i++) {
    const j = 2*i;
    vertices.push(-1, i/slices, 0, 1, i/slices, 0);
    if (i) idx.push(j-2,j-1,j, j,j-1,j+1);
  }
  const j = vertices.length/3;
  vertices.push(-1,-1,1, 1,-1,1, -1,1,1, 1,1,1);
  idx.push(j,j+1,j+2, j+2,j+1,j+3);
  geo.setIndex(idx);
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('aRoute', new THREE.InstancedBufferAttribute(
    new Float32Array(fans.flatMap(({a,b})=>[a[0],a[1],b[0]-a[0],b[1]-a[1]])),4));
  geo.setAttribute('aLift',new THREE.InstancedBufferAttribute(
    new Float32Array(fans.flatMap(({height,phase})=>[height,phase])),2));
  geo.instanceCount = fans.length;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3((pool.x0+pool.x1)/2,pool.y+2.5,(pool.z0+pool.z1)/2),
    Math.hypot(pool.x1-pool.x0,pool.z1-pool.z0)/2+6);
  const mat = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, side:THREE.DoubleSide,
    uniforms: { ...ctx.U, ...craterUniforms(ctx), ...basinUniforms(ctx),
      uSheet:{value:pool.y}, uBasinCode:{value:-(pool.index+1)} },
    vertexShader: `${ctx.GLSL_COMMON}
      ${DRY_BASIN_GLSL}
      ${FOUNTAIN_PUMP_GLSL}
      uniform float uSheet, uBasinCode;
      attribute vec4 aRoute;
      attribute vec2 aLift;
      varying vec3 vLocal;
      varying vec3 vFlow;
      void main(){
        float power = dryBasin(uBasinCode) ? 0. : pumpPower(aRoute.xy);
        float clock = mix(uTime, uCelT, uCel);
        vLocal = position;
        vFlow = vec3(clock,aLift.y,power);
        if(power < .01){ gl_Position=vec4(3.,3.,3.,1.); return; }
        if(position.z > .5){
          vec2 hit = aRoute.xy + aRoute.zw + position.xy * 1.18;
          gl_Position = projectionMatrix * viewMatrix * vec4(hit.x,uSheet+.026,hit.y,1.);
          return;
        }
        float t=position.y, arc=4.*t*(1.-t);
        float h=aLift.x*(1.+.016*sin(3.7*clock+aLift.y))*power;
        vec2 xz = aRoute.xy + aRoute.zw*t + windAt(aRoute.xy,clock)*(.045*t*arc);
        vec4 q = viewMatrix*vec4(xz.x,uSheet+.032+arc*h,xz.y,1.);
        vec3 velocity = vec3(aRoute.z,4.*h*(1.-2.*t),aRoute.w);
        vec2 tangent = (mat3(viewMatrix) * velocity).xy;
        vec2 normal = normalize(vec2(-tangent.y,tangent.x)+vec2(.0001,0.));
        float travel = t*39.-clock*20.+aLift.y;
        float width = mix(.063,.19,t*t) + .03*arc;
        q.xy += normal*(position.x*width+.041*arc*sin(travel));
        gl_Position = projectionMatrix * q;
      }`,
    fragmentShader: `uniform float uNight, uCel;
      varying vec3 vLocal;
      varying vec3 vFlow;
      void main(){
        float alpha, clock=vFlow.x, phase=vFlow.y;
        if(vLocal.z>.5){
          float r = length(vLocal.xy);
          float ring = fract(r*2.35-clock*1.7+phase);
          alpha = (.41*(1.-smoothstep(0.,.48,r)) +
            .22*(1.-smoothstep(.02,.16,abs(ring-.5)))) * (1.-smoothstep(.52,1.,r));
        } else {
          float t = vLocal.y;
          float wave = t*199.-clock*102.+phase;
          float beads = smoothstep(-.7,.72,sin(wave)+.44*sin(wave*1.41+phase));
          float core = 1.-smoothstep(.07,1.,abs(vLocal.x));
          alpha = core * mix(.68,.12+.75*beads,smoothstep(.04,.57,t));
        }
        vec3 tint = mix(vec3(.86,.94,.97),vec3(.33,.46,.54),uNight);
        gl_FragColor = vec4(tint,alpha * vFlow.z * (1.+.16*uCel));
      }`,
  });
  mat.forceSinglePass = true;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.layers.set(1);
  mesh.renderOrder = 4;
  return mesh;
}

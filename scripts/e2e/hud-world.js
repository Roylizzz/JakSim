import * as THREE from 'three';

// HUD-only fixture: a detailed, animated display-space field lets a tester
// distinguish refraction from distorting a static texture of the controls.
export function initHudFixture(ctx) {
  const renderer = new THREE.WebGLRenderer({canvas:ctx.$('#gl')});
  ctx.renderer = renderer;
  const camera = new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const mat = new THREE.ShaderMaterial({
    uniforms: {t:{value:0}},
    vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `
      uniform float t;
      void main() {
        vec2 p=gl_FragCoord.xy;
        float lanes=smoothstep(.9,1.,cos(p.x*.154+p.y*.075+t));
        float blocks=smoothstep(.92,1.,cos(p.y*.15-p.x*.075));
        gl_FragColor=vec4(vec3(.09,.15,.17)+vec3(.26,.31,.33)*lanes+vec3(.32,.22,.08)*blocks,1.);
      }`,
  });
  const field = new THREE.Mesh(new THREE.PlaneGeometry(2,2),mat);
  field.frustumCulled=false;
  function resize() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5));
    renderer.setSize(innerWidth,innerHeight);
  }
  resize();
  window.addEventListener('resize',resize);
  const stats = window.hudCheck = { frames:0, copies:0, maxPixels:0 };
  const copy = renderer.copyFramebufferToTexture.bind(renderer);
  renderer.copyFramebufferToTexture = (texture, position) => {
    stats.copies++;
    stats.maxPixels=Math.max(stats.maxPixels,texture.image.width*texture.image.height);
    copy(texture,position);
  };
  renderer.setAnimationLoop(now=>{
    mat.uniforms.t.value=now*.001;
    renderer.render(field,camera);
    if (ctx.renderHudLiquid) {
      ctx.renderHudLiquid();
      stats.frames++;
      stats.sample?.();
    }
  });
  window.addEventListener('pagehide',()=>{
    renderer.setAnimationLoop(null);
    window.removeEventListener('resize',resize);
    ctx.resources.disposeAll();
    mat.dispose();
    field.geometry.dispose();
    renderer.dispose();
  },{once:true});
}

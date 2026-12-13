import * as THREE from 'three';

// HUD and city share the same WebGL2 context. The city has already been
// graded for display; neither sampler should be tone-mapped a second time.
const vertexShader = `
  in vec3 position;
  void main() { gl_Position=vec4(position.xy,0.,1.); }
`;

// The shared optical profile. Each gesture supplies a screen-space normal,
// tangent and moving lead curve, never a separate sweep animation.
const seamGLSL = `
uniform float sweepVelocity;
float bell(float x) { return exp(-x*x); }
struct GlassSeam { vec2 displacement; vec2 normal; float focusBlur; float gain; };
GlassSeam seamAt(float d, float along, float progress, float aperture,
                 vec2 acrossTravel, vec2 alongEdge, float curvature) {
  // Work in CSS pixels, perpendicular to the curved front. The visible
  // panel lies on the positive side. A convex cylindrical surface pulls
  // texture coordinates towards the crest, enlarging type across it.
  float c=clamp(curvature,-.82,.82);
  float invArc=inversesqrt(1.+c*c);
  vec2 normal=(acrossTravel-c*alongEdge)*invArc;
  vec2 tangent=(alongEdge+c*acrossTravel)*invArc;
  float u=d*invArc/37.;
  float alongSpot=along-mix(.84,.16,progress);
  float spot=bell((alongSpot+.064*u)/.238);
  float cap=bell(.76*u);
  float power=aperture*mix(.78,1.,spot);
  // Both the projected image and the caustic use this surface gradient.
  float slope=1.19*u*cap;
  float bow=alongSpot*spot*cap;
  vec2 shift=-power*(normal*(22.4*slope)+tangent*(48.*bow));
  // The crest is a lens, never an emissive strip. Compute the actual
  // texture-area Jacobian in CSS pixels before diverging discard/return.
  // Fragment Y runs upward, while panel Y runs down. A rigid translation
  // has determinant 1; only an optically enlarged patch concentrates light.
  vec2 dx=vec2(1.,0.)+ratio*dFdx(shift);
  vec2 dy=vec2(0.,1.)-ratio*dFdy(shift);
  float area=abs(determinant(mat2(dx,dy)));
  float gain=power*cap*smoothstep(.04,.64,1.-area);
  // The seam travels against the normal when opening. Put a short
  // wake in exposed ink on either stroke; leave the central caustic
  // and the settled side unfiltered, even at peak speed.
  float wake=u*sign(sweepVelocity);
  float shoulder=bell((wake-.49)/.255)+.39*bell((wake+.46)/.225);
  float gate=smoothstep(.14,.34,abs(u))*(1.-smoothstep(.72,1.,abs(u)));
  float blur=power*abs(sweepVelocity)*shoulder*gate;
  return GlassSeam(shift,normal,blur,gain);
}

// Compact, asymmetric aperture following the normal in CSS pixels. Use
// explicit LOD in the shoulder branch: a derivative there may straddle
// the unfiltered crest. Keep the fold sampler below the rigid clock.
vec4 dragInk(vec4 ink, vec2 st, GlassSeam lens, float topPx) {
  float b=lens.focusBlur;
  if(b<.015) return ink;
  vec2 axis=-sign(sweepVelocity)*lens.normal;
  vec2 a=axis*(.95+1.35*b)/size;
  vec2 t=vec2(-axis.y,axis.x)*(.45+.32*b)/size;
  vec2 lo=vec2(0.,topPx/size.y);
  float lod=max(0.,log2(float(textureSize(panel,0).x)/size.x)+.55*b);
  vec4 soft=.22*textureLod(panel,clamp(st-.57*a+.36*t,lo,vec2(1.)),lod)
           +.30*textureLod(panel,clamp(st-.16*a-.72*t,lo,vec2(1.)),lod)
           +.31*textureLod(panel,clamp(st+.41*a+.66*t,lo,vec2(1.)),lod)
           +.17*textureLod(panel,clamp(st+.99*a-.27*t,lo,vec2(1.)),lod);
  return mix(ink,soft,.85*b);
}

// Filter the SAME displaced, premultiplied HUD texture as the controls.
// Four soft neighbours resolve the glyph/road outline on both axes; flat
// panels (of any colour) have zero contrast and cannot receive a glint.
float panelLuma(vec3 rgb) { return dot(rgb,vec3(.2126,.7152,.0722)); }
float nearby(vec2 uv, vec2 floorUV) {
  return panelLuma(textureLod(panel,clamp(uv,floorUV,vec2(1.)),1.18).rgb);
}
vec4 coatGlass(vec4 ink, vec2 st, GlassSeam lens, vec3 theme, float topPx) {
  if(lens.gain<.008) return ink;
  vec2 uv=clamp(st,vec2(0.,topPx/size.y),vec2(1.));
  vec2 floorUV=vec2(0.,(topPx+1.5)/size.y);
  vec2 a=lens.normal*(1.45+1.04*lens.gain)/size;
  vec2 b=vec2(-lens.normal.y,lens.normal.x)*1.66/size;
  float l=nearby(uv-a,floorUV), r=nearby(uv+a,floorUV);
  float t=nearby(uv-b,floorUV), d=nearby(uv+b,floorUV);
  float y=panelLuma(ink.rgb);
  float high=max(y,max(max(l,r),max(t,d)));
  float low=min(y,min(min(l,r),min(t,d)));
  float contrast=smoothstep(.018,.36,high-low);
  float relief=smoothstep(.005,.42,high-y);
  float focus=contrast*lens.gain;
  vec3 jade=mix(theme,vec3(.028,1.,.49),.83);
  vec3 pearl=mix(jade,vec3(1.,1.,.96),smoothstep(.16,.96,y)*.75);
  // A green shoulder hugs shadow-side contours, bright ink retains a
  // pale centre. Never write extra alpha into empty or translucent space.
  vec3 lit=mix(pearl,jade,relief*.76);
  ink.rgb=mix(ink.rgb,lit*ink.a,focus*mix(.92,.68,relief));
  return ink;
}
`;

// One pass over the dock: the rigid top strip rides on a curved roll of
// controls. Premultiplied source-over leaves the city at its own UV. This
// program has no scene sampler and does not issue a framebuffer copy.
const rowShader = `
precision highp float;
uniform sampler2D panel;
uniform vec2 size, crop, origin, insetPx;
uniform float opened, header, ratio;
uniform vec3 sweepColor;
out vec4 color;
${seamGLSL}
vec4 sampleRow(vec2 st) {
  return texture(panel,clamp(st,vec2(0.,(header+.5)/size.y),vec2(1.)));
}
void main() {
  vec2 uv=(gl_FragCoord.xy-origin)/crop;
  vec2 p=vec2(uv.x,1.-uv.y)*crop/ratio-insetPx;
  float h=max(.001,opened*(size.y-header));
  float lift=round((size.y-header-h)*ratio)/ratio;
  float row=p.y-lift-header;
  float x=p.x/size.x;
  float energy=smoothstep(0.,.21,opened)*(1.-smoothstep(.84,1.,opened));
  float inset=min(p.x,size.x-p.x);
  float aperture=energy*smoothstep(1.,19.,inset)*smoothstep(0.,18.,h-row);

  // The leading edge is a glass roll, not a line over a moving rectangle.
  // Derive the texture displacement AND the reflection from the same profile.
  // At equal progress the roll stays in the same place when direction reverses.
  // Let the focal point travel from the first exposed footer controls
  // to the weather tabs, then roll off under the undistorted time strip.
  float angle=4.35*x-3.15*opened;
  float arch=(10.*sin(angle)+23.*(x-.5))*smoothstep(0.,45.,h);
  float crest=h*(.68-.65*opened)+arch;
  float slope=(43.5*cos(angle)+23.)*smoothstep(0.,45.,h)/size.x;
  GlassSeam lens=seamAt(row-crest,x,opened,aperture,vec2(0.,1.),vec2(1.,0.),slope);
  if(p.y<lift || p.y>=size.y || p.x<0. || p.x>=size.x) discard;
  // A rigid texel-aligned translation only. No displacement, softening,
  // implicit derivatives from the neighbouring curl, or rescaling.
  if(row<0.) {
    float corner=length(max(vec2(14.-min(p.x,size.x-p.x),p.y-size.y+14.),vec2(0.)));
    color=textureLod(panel,vec2(p.x,p.y-lift)/size,0.)*(1.-smoothstep(13.5,14.5,corner));
    return;
  }
  vec2 uvInk=(p+lens.displacement)/size;
  vec4 ink=sampleRow(uvInk);
  ink=dragInk(ink,uvInk,lens,header+.5);
  color=coatGlass(ink,uvInk,lens,sweepColor,header+.5);
}`;

const fragmentShader = `
precision highp float;
uniform sampler2D panel, city;
uniform vec2 size, crop, origin, insetPx;
uniform float opened, header, reveal, mirror, ratio;
uniform vec3 sweepColor;
out vec4 color;
${seamGLSL}
vec3 sceneAt(vec2 uv) { return texture(city,uv).rgb; }

void main() {
  vec2 uv=(gl_FragCoord.xy-origin)/crop;
  vec2 p=vec2(uv.x,1.-uv.y)*crop/ratio-insetPx;
  float x=clamp(p.x/size.x,0.,1.);
  float se=4.*reveal*(1.-reveal);
  float h=mix(header,size.y,opened);
  float top=p.y-(size.y-h);
  float ht=clamp(top/max(1.,h),0.,1.);
  float edgeFlow=sin(4.9*ht+reveal*4.)*14.+sin(9.4*ht-3.*reveal)*5.;
  float front=mix(-18.,size.x+18.,reveal)+se*(edgeFlow-56.*(ht-.5)*(ht-.5));
  float dx=front-(mirror>0.?p.x:size.x-p.x);
  float side=min(top,h-top);
  float edge=min(min(p.x,size.x-p.x),side);
  // During global hide/show the front runs across the full height of both
  // snapshots, including the clock, all rows and the minimap caption.
  vec2 room=min(uv,1.-uv)*crop/ratio;
  float insideY=smoothstep(-18.,10.,side);
  float guard=smoothstep(0.,25.,min(room.x,room.y));
  // Offset the focal axis into the already exposed ink. Centering it
  // on dx=0 clips half the magnifier and leaves most of it on the city.
  float focusInset=min(31.,size.x*.20)*smoothstep(0.,.28,reveal);
  GlassSeam lens=seamAt(dx-focusInset,ht,reveal,se*insideY,vec2(-mirror,0.),vec2(0.,1.),
    -se*(68.6*cos(4.9*ht+reveal*4.)+47.*cos(9.4*ht-3.*reveal)-112.*(ht-.5))/max(h,1.));
  vec2 delta=lens.displacement*vec2(1.,-1.)*ratio/crop*guard;
  float opticalZone=se*insideY*bell((dx-focusInset)/63.)*guard;
  if((edge < -1. || dx < -1.) && opticalZone<.002) discard;
  vec2 cityPos=uv+delta;
  vec3 bg=sceneAt(cityPos);
  float smear=lens.focusBlur*guard;
  if(smear>.015) {
    // The city texture has the opposite Y origin. Give its reflected
    // detail the same sweep direction without the old wide fog disc.
    vec2 a=lens.normal*vec2(-1.,1.)*sign(sweepVelocity)*(.9+1.4*smear)*ratio/crop;
    vec3 soft=.28*sceneAt(cityPos-a*.63)+.44*sceneAt(cityPos+a*.36)+.28*sceneAt(cityPos+a);
    bg=mix(bg,soft,.78*smear);
  }
  vec2 local=vec2(p.x,top)+lens.displacement;
  vec2 loc=clamp(local/size,vec2(0.),vec2(1.));
  vec4 ink=texture(panel,loc);
  ink=dragInk(ink,loc,lens,0.);
  float cut=smoothstep(-.85,.85,dx)*smoothstep(-.65,.65,edge);
  ink=coatGlass(ink,loc,lens,sweepColor,0.)*cut;
  color=vec4(ink.rgb+(1.-ink.a)*bg,1.);
}`;

// Resolve breakpoints against the page, not the smaller SVG image viewport.
function panelStyles() {
  let css = '';
  function read(rules) {
    for (const rule of rules) {
      if (rule.type === CSSRule.MEDIA_RULE) {
        if (matchMedia(rule.conditionText).matches) read(rule.cssRules);
      } else if (rule.type === CSSRule.STYLE_RULE) css += rule.cssText;
    }
  }
  for (const sheet of document.styleSheets) {
    if (!sheet.href || new URL(sheet.href).origin === new URL(document.baseURI).origin) read(sheet.cssRules);
  }
  return css;
}

async function snapshot(node, rect, css, ratio) {
  const copy = node.cloneNode(true);
  // Capture full-height controls but preserve the source chevron until settle.
  if (copy.classList.contains('collapsed')) copy.querySelector('#dockTog svg').style.transform='rotate(180deg)';
  copy.classList.remove('collapsed','rows-moving');
  copy.removeAttribute('inert');
  copy.querySelectorAll('[inert]').forEach(el => el.removeAttribute('inert'));
  const slider = copy.querySelector('#time');
  if (slider) slider.setAttribute('value',node.querySelector('#time').value);
  const map = copy.querySelector('canvas');
  if (map) {
    const img = new Image();
    img.src = node.querySelector('canvas').toDataURL();
    const liveMap = node.querySelector('canvas');
    img.width = liveMap.clientWidth;
    img.height = liveMap.clientHeight;
    img.style.cssText = map.style.cssText;
    img.style.display = 'block';
    img.style.borderRadius = '7px';
    map.replaceWith(img);
  }
  const style = document.createElement('style');
  style.textContent = css + `
    *{animation:none!important;transition:none!important;backdrop-filter:none!important}
    #${node.id}{position:relative!important;inset:auto!important;width:${rect.width}px!important;
      height:${rect.height}px!important;color:var(--ink);font:14px/1.4 var(--sans);-webkit-font-smoothing:antialiased;max-width:none!important;opacity:1!important;filter:none!important}
    #dockSlide{height:100%}
    #dockMore>div{transform:translateY(-${node.querySelector('#dockMore')?.scrollTop || 0}px)}
    button{transform:none!important}`;
  copy.prepend(style);
  const w = Math.round(rect.width*ratio), h = Math.round(rect.height*ratio);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${rect.width} ${rect.height}"><foreignObject width="100%" height="100%">${new XMLSerializer().serializeToString(copy)}</foreignObject></svg>`;
  const image = new Image();
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await image.decode();
  const bitmap = document.createElement('canvas');
  bitmap.width=w; bitmap.height=h;
  bitmap.getContext('2d').drawImage(image,0,0);
  return bitmap;
}

// Captures are local to the dock/minimap. Stop rather than allocate an
// unbounded target on unusually scaled or oversized displays.
export function panelCrop(r, ratio, width, height, rowsOnly=false) {
  // One wide gutter faces the lens, a narrow one backs the hinge. Keep
  // progressively smaller guards at extreme DPR rather than allocating a
  // full-screen target. The shader fades to identity at the capture edge.
  for (const pad of rowsOnly ? [0] : [110, 72, 32, 0]) {
    const x = Math.max(0, Math.floor((r.left - pad) * ratio));
    const y = Math.max(0, Math.floor(height - (r.bottom + Math.min(28,pad)) * ratio));
    const w = Math.min(width, Math.ceil((r.right + pad) * ratio)) - x;
    const h = Math.min(height, Math.ceil(height - (r.top - pad) * ratio)) - y;
    if (w > 0 && h > 0 && w * h <= 1024 * 1024) {
      return { x, y, w, h, left: r.left - x / ratio, top: r.top - (height - y - h) / ratio };
    }
  }
  return null;
}

// The composer can stall on its first cold frame. Don't charge the whole
// gap to a fold the viewer has only seen once; never catch up lost time.
export function advanceFoldMs(elapsed, delta) {
  return elapsed + Math.min(100, Math.max(0,delta));
}

export function createLiquidReveal(ctx,scope,dock,mini,initialFold) {
  const renderer = ctx.renderer;
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  let show=1, open=Number(!initialFold), goalShow=show, goalOpen=open;
  let rowsOnly=false, rowMaterial, visibilityMaterial;
  let version=0, pending=false, failed=false, watchdog=0, panels=[];
  let previousRow, rowMs, speed=0, fromSpeed=0;
  let start=0, fromShow, fromOpen, duration, ratio, bufW, bufH, tri, uniforms;
  const viewport=new THREE.Vector4(), scissor=new THREE.Vector4();
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);

  function commit() {
    dock.classList.toggle('collapsed',!goalOpen);
    document.body.classList.toggle('hud-hidden',!goalShow);
  }
  function stop() {
    version++;
    clearTimeout(watchdog);
    ctx.renderHudLiquid=undefined;
    pending=false;
    show=goalShow; open=goalOpen; speed=0;
    if (!scope.disposed) commit();
    document.body.classList.remove('liquid-active','liquid-mini');
    dock.classList.remove('rows-moving');
    dock.removeAttribute('aria-busy');
    if (uniforms) uniforms.city.value=uniforms.panel.value=null;
    for (const p of panels) {
      p.panel.dispose();
      p.city?.dispose();
    }
    panels=[];
  }
  function fail(error) {
    console.warn('[HUD] Liquid reveal unavailable',error);
    failed=true;
    stop();
  }
  const exposeOnFocus = e => {
    if(rowsOnly && (mini.contains(e.target) || e.target===dock.querySelector('#dockTog'))) return;
    if(pending || panels.length) stop();
  };
  scope.trackListener(dock,'focusin',exposeOnFocus);
  scope.trackListener(mini,'focusin',exposeOnFocus);
  scope.trackListener(window,'resize',stop);
  scope.trackListener(reduced,'change',stop);
  scope.trackListener(document,'visibilitychange',stop);
  scope.trackListener(renderer?.domElement,'webglcontextlost',stop);
  scope.trackCleanup(() => {
    stop();
    tri?.geometry.dispose();
    visibilityMaterial?.dispose();
    rowMaterial?.dispose();
  });

  function init() {
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0],3));
    uniforms={};
    for(const k of ['size','crop','origin','insetPx']) uniforms[k]={ value:new THREE.Vector2() };
    for(const k of ['panel','city','header','ratio','opened','mirror','reveal','sweepVelocity']) uniforms[k]={ value:null };
    uniforms.sweepColor={value:new THREE.Color()};
    visibilityMaterial=new THREE.RawShaderMaterial({
      name:'HudLiquid', vertexShader, fragmentShader, uniforms, glslVersion:THREE.GLSL3,
      depthTest:false, depthWrite:false, toneMapped:false, blending:THREE.NoBlending,
    });
    rowMaterial=new THREE.RawShaderMaterial({
      name:'HudRows', vertexShader, fragmentShader:rowShader, uniforms, glslVersion:THREE.GLSL3,
      depthTest:false, depthWrite:false, toneMapped:false, transparent:true,
      premultipliedAlpha:true, blending:THREE.NormalBlending,
    });
    tri=new THREE.Mesh(geo,visibilityMaterial);
    tri.frustumCulled=false;
  }
  function retarget() {
    start=null;
    fromShow=show; fromOpen=open; fromSpeed=speed;
    const span=Math.max(Math.abs(goalShow-show),Math.abs(goalOpen-open));
    if (span<.001) return stop();
    duration=(fromShow===goalShow?(goalOpen?820:750):goalShow?845:735)*Math.max(.32,Math.sqrt(span));
    ctx.renderHudLiquid=draw;
  }

  async function prepare(token) {
    ratio=renderer.getPixelRatio();
    bufW=renderer.domElement.width;
    bufH=renderer.domElement.height;
    const css=panelStyles();
    const slide=dock.querySelector('#dockSlide');
    // Measure locally: a collapsed slide is already translated down, so its
    // clock offset must never be measured against the expanded outer dock.
    const header=dock.querySelector('#timecard').getBoundingClientRect().bottom
      -slide.getBoundingClientRect().top+parseFloat(getComputedStyle(slide).paddingBottom);
    const items=(rowsOnly?[dock]:[dock,mini]).filter(n=>n.offsetWidth).map(node=>{
      const rect=node.getBoundingClientRect();
      const box=panelCrop(rect,ratio,bufW,bufH,rowsOnly);
      return {node,rect,box};
    });
    if (!items.length || items.some(i=>!i.box)) return stop();
    const images=await Promise.all(items.map(p=>snapshot(p.node,p.rect,css,Math.min(1.5,ratio))));
    if(token!==version) return;
    if(!tri) init();
    // Both gestures composite display-encoded snapshots rather than scene light.
    const lime=getComputedStyle(dock).getPropertyValue('--lime').trim() || '#c9f23b';
    uniforms.sweepColor.value.set(lime).convertLinearToSRGB();
    items.forEach(({node,rect,box},i)=>{
      const panel=new THREE.CanvasTexture(images[i]);
      panel.flipY=false;
      panel.premultiplyAlpha=true;
      // The folded rows can occupy a few pixels. Prefilter their one-time
      // snapshot instead of letting subpixel glyphs flicker along the seam.
      panel.generateMipmaps=true;
      panel.minFilter=THREE.LinearMipmapLinearFilter;
      const city=rowsOnly?null:new THREE.FramebufferTexture(box.w,box.h);
      if(city) city.magFilter=city.minFilter=THREE.LinearFilter;
      panels.push({box,rect,panel,city,mini:node===mini,header:node===mini?0:header});
    });
    pending=false;
    retarget();
  }

  // Runs only after the existing final composer pass and only while moving.
  function draw() {
    if (renderer.domElement.width!==bufW || renderer.domElement.height!==bufH ||
        renderer.getPixelRatio()!==ratio || renderer.getRenderTarget()) return stop();
    const now=performance.now();
    const first=start===null;
    if (first) {
      start=now;
      if(rowsOnly) {
        previousRow=now; rowMs=0;
        dock.classList.add('rows-moving');
      } else {
        document.body.classList.add('liquid-active','liquid-mini');
        commit();
      }
    }
    if (rowsOnly) {
      rowMs=advanceFoldMs(rowMs,now-previousRow);
      previousRow=now;
    }
    const t=Math.min(1,(rowsOnly?rowMs:now-start)/duration);
    if (t>=1) return stop();
    // Slight acceleration into the roll, then a longer settling shoulder.
    const k=t*t*(3.-2.*t)+.85*t*t*(1.-t)*(1.-t);
    show=fromShow+(goalShow-fromShow)*k;
    open=fromOpen+(goalOpen-fromOpen)*k;
    // Exact derivative of k, normalized against a full 800 ms swipe.
    // A reversal retains this frame's aperture, then lets it cross zero
    // instead of flipping the tap direction in one frame.
    const dk=t*(1-t)*(6+1.7*(1-2*t));
    const travel=rowsOnly?goalOpen-fromOpen:goalShow-fromShow;
    const carry=Math.max(0,1-t*duration/95);
    speed=Math.max(-1,Math.min(1,travel*dk*520/duration+fromSpeed*carry*carry));
    const oldClear=renderer.autoClear;
    const oldTest=renderer.getScissorTest();
    renderer.getViewport(viewport);
    renderer.getScissor(scissor);
    try {
      renderer.autoClear=false;
      renderer.setScissorTest(true);
      const u=uniforms;
      u.ratio.value=ratio;
      u.sweepVelocity.value=speed;
      u.reveal.value=show;
      tri.material=rowsOnly?rowMaterial:visibilityMaterial;
      // Capture before drawing either panel, even if their gutters overlap.
      for(const p of panels) {
        if (p.city) renderer.copyFramebufferToTexture(p.city,p.box);
      }
      for(const p of panels) {
        const {box:r,rect}=p;
        renderer.setViewport(r.x/ratio,r.y/ratio,r.w/ratio,r.h/ratio);
        renderer.setScissor(r.x/ratio,r.y/ratio,r.w/ratio,r.h/ratio);
        u.panel.value=p.panel;
        u.city.value=p.city;
        u.origin.value.set(r.x,r.y);
        u.crop.value.set(r.w,r.h);
        u.insetPx.value.set(r.left,r.top);
        u.size.value.set(rect.width,rect.height);
        u.header.value=p.header;
        u.opened.value=p.mini?1:open;
        u.mirror.value=p.mini?-1:1;
        renderer.render(tri,camera);
      }
      // Re-arm once after a potential cold compile, not on every frame.
      if (first && rowsOnly) {
        clearTimeout(watchdog);
        watchdog=setTimeout(stop,2400);
      }
    } catch(error) {
      fail(error);
    } finally {
      renderer.autoClear=oldClear;
      renderer.setViewport(viewport);
      renderer.setScissor(scissor);
      renderer.setScissorTest(oldTest);
    }
  }

  return (visible,expanded,intro=false)=>{
    // Switching between the two optical paths must never reuse a body-only
    // texture as a full HUD. Reversals within either path keep their progress.
    const folding=!intro && Number(visible)===goalShow && visible;
    if ((pending || panels.length) && rowsOnly!==folding) stop();
    rowsOnly=folding;
    if (intro) show=0;
    goalShow=Number(visible); goalOpen=Number(expanded);
    if(failed || reduced.matches || document.hidden || !renderer?.isWebGLRenderer ||
       renderer.getContext().isContextLost()) return stop();
    if (intro) document.body.classList.add('hud-hidden');
    dock.setAttribute('aria-busy','true');
    clearTimeout(watchdog);
    watchdog=setTimeout(stop,2400);
    if (panels.length) return retarget();
    if (pending) return;
    pending=true;
    const token=++version;
    prepare(token).catch(error=>{ if(token===version) fail(error); });
  };
}

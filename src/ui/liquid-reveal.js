import * as THREE from 'three';

// HUD and city share the same WebGL2 context. The city has already been
// graded for display; neither sampler should be tone-mapped a second time.
const vertexShader = `
  in vec3 position;
  void main() { gl_Position=vec4(position.xy,0.,1.); }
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
float bell(float x) { return exp(-x*x); }
vec4 sampleRow(vec2 st) {
  return texture(panel,clamp(st,vec2(0.,(header+.5)/size.y),vec2(1.)));
}
vec4 pairRow(vec2 st, vec2 offset) {
  return sampleRow(st-offset)+sampleRow(st+offset);
}
void main() {
  vec2 uv=(gl_FragCoord.xy-origin)/crop;
  vec2 p=vec2(uv.x,1.-uv.y)*crop/ratio-insetPx;
  float h=max(.001,opened*(size.y-header));
  float lift=round((size.y-header-h)*ratio)/ratio;
  if(p.y<lift || p.y>=size.y || p.x<0. || p.x>=size.x) discard;
  float row=p.y-lift-header;
  // A rigid texel-aligned translation only. No displacement, softening,
  // implicit derivatives from the neighbouring curl, or rescaling.
  if(row<0.) {
    float corner=length(max(vec2(14.-min(p.x,size.x-p.x),p.y-size.y+14.),vec2(0.)));
    color=textureLod(panel,vec2(p.x,p.y-lift)/size,0.)*(1.-smoothstep(13.5,14.5,corner));
    return;
  }
  float x=p.x/size.x;
  float energy=smoothstep(0.,.2,opened)*(1.-smoothstep(.74,1.,opened));
  float crossFade=smoothstep(8.,30.,min(p.x,size.x-p.x));
  // Feed rows beneath the moving lip. The control at the right leads the
  // left edge; only glyphs inside the moving focal band take the bend.
  float curve=12.*sin(4.9*x-4.7*opened)+18.*(x-.5);
  float d=row-27.-curve;
  float roll=energy*crossFade*bell(d/35.)*smoothstep(0.,24.,h-row);
  vec2 q=p;
  q.y-=energy*12.*(1.-smoothstep(0.,h,row));
  q.x+=roll*(15.*sin(4.3*x+opened*3.)+(.5-x)*26.);
  q.y+=roll*(curve*.93-d*.54);
  vec2 st=q/size;
  vec4 ink=sampleRow(st);
  // The leading shoulder goes out of focus; the following one magnifies
  // the print. RGB and coverage always share identical weights.
  float blur=roll*bell((d+12.)/17.);
  if(blur>.01) {
    vec2 r=(1.+5.6*blur)/size;
    vec4 soft=.2*ink;
    soft+=.13*pairRow(st,r*vec2(.42,.15));
    soft+=.12*pairRow(st,r*vec2(-.19,.51));
    soft+=.09*pairRow(st,r*vec2(.42,-.76));
    soft+=.06*pairRow(st,r*vec2(.91,.36));
    ink=mix(ink,soft,min(1.,1.28*blur));
  }
  // Two reflected softboxes on the rolling glass. Use the same curved
  // lip as refraction, with finite horizontal lobes (never a full-width stripe).
  float arc=d/20.;
  float ridge=bell(arc);
  float tilt=-1.85*arc*ridge;
  float bend=(58.8*cos(4.9*x-4.7*opened)+18.)/size.x;
  vec3 n=normalize(vec3(-bend*tilt,tilt,1.));
  vec3 key=normalize(vec3(.09,.25,1.));
  float facing=max(0.,dot(n,key));
  float center=mix(.78,.33,opened);
  float skew=x-center+.085*arc;
  float shape=bell(skew/.19);
  float hot=pow(facing,67.)*shape*ridge;
  float secondary=bell((skew-.14)/.12)*bell((d-8.)/6.5);
  float halo=bell(skew/.27)*bell((d+2.)/19.5);
  // Add a tinted scattering shoulder under a near-white grazing highlight.
  // Keep the brightest reflection legible even over the transparent scrim.
  float glow=roll*(.94*halo+.20*secondary);
  float shine=roll*(1.22*hot+.34*secondary);
  vec3 keyColor=mix(sweepColor,vec3(1.,1.,.89),.62);
  float lightAlpha=min(.29,.16*glow+.20*shine);
  ink.rgb*=1.-.14*roll*bell((d+18.)/15.);
  ink.rgb+=(vec3(ink.a)-ink.rgb)*clamp(.64*glow*sweepColor+.78*shine*keyColor,0.,1.);
  ink.rgb=ink.rgb*(1.-lightAlpha)+mix(sweepColor,keyColor,clamp(shine,0.,1.))*lightAlpha;
  ink.a+=lightAlpha*(1.-ink.a);
  color=ink;
}`;

const fragmentShader = `
precision highp float;
uniform sampler2D panel, city;
uniform vec2 size, crop, origin, insetPx;
uniform float opened, header, reveal, mirror, phase, ratio;
out vec4 color;
float hash(float x) { return fract(sin(x*71.91+3.8)*43758.54); }
float bell(float v) { return exp(-v*v); }
vec3 sceneAt(vec2 uv) { return texture(city,uv).rgb; }

// Paired taps in a truncated Gaussian disc, rotated between radii to avoid
// double edges. This kernel touches the graded city only, never the text.
vec3 focusPair(vec2 p, vec2 delta) {
  return sceneAt(p+delta)+sceneAt(p-delta);
}
vec3 defocus(vec2 p, vec2 r) {
  vec3 sum=.12*sceneAt(p);
  sum+=.108*focusPair(p,r*vec2(.31,.15));
  sum+=.098*focusPair(p,r*vec2(-.20,.38));
  sum+=.082*focusPair(p,r*vec2(.56,-.29));
  sum+=.069*focusPair(p,r*vec2(.30,.66));
  sum+=.049*focusPair(p,r*vec2(.87,.16));
  sum+=.034*focusPair(p,r*vec2(.06,-.98));
  return sum;
}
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
  float d=dx;
  float e=se;
  float along=ht;
  float across=top;
  float extent=h;
  float side=min(across,extent-across);
  float edge=min(min(p.x,size.x-p.x),min(top,h-top));
  // The outside of the cylinder floats over the street, not inside opaque UI.
  float aperture=smoothstep(-25.,22.,side)*smoothstep(-101.,-66.,d)*(1.-smoothstep(30.,68.,d));
  vec2 room=min(uv,1.-uv)*crop/ratio;
  float strength=e*aperture*smoothstep(0.,27.,min(room.x,room.y));
  if((edge < -1. || dx < -1.) && strength<.001) discard;
  vec2 normal=vec2(-mirror,0.);
  vec2 tangent=vec2(0.,1.);
  float travel=reveal;
  float tip=bell((along-travel)/.104);
  float center=d+31.+7.*sin(4.4*along+travel*4.);
  // A cylindrical magnifier with two focal planes. The far shoulder bends
  // straight edges towards the crest; the near shoulder falls out of focus.
  float power=bell(center/47.);
  float bend=(13.-1.06*center)*power;
  float drift=power*(12.*sin(4.1*along+travel*5.)+5.*tip);
  vec2 delta=(normal*bend+tangent*drift)*strength*vec2(1.,-1.)*ratio/crop;
  vec2 lens=uv+delta;
  vec3 bg=sceneAt(lens);
  if(strength>.008) {
    bg.r=sceneAt(lens+delta*.043).r;
    bg.b=sceneAt(lens-delta*.043).b;
    float blur=strength*(1.05*bell((d+14.)/25.)+.68*bell((d+64.)/15.));
    if(blur>.015) {
      vec2 radius=(3.+10.*blur)*ratio/crop;
      bg=mix(bg,defocus(lens,radius),min(1.,blur*1.18));
    }
    bg*=1.+strength*(.17*bell((d+42.)/19.)-.25*bell((d+6.)/18.));
  }
  vec2 q=vec2(p.x,top);
  q.x+=se*bell(dx/43.)*mirror*(14.-.5*dx);
  q.y+=se*bell(dx/43.)*((ht-.5)*-22.+edgeFlow*.39);
  vec4 ink=texture(panel,clamp(q/size,vec2(0.),vec2(1.)));
  float cut=smoothstep(-.85,.85,dx)*smoothstep(-.65,.65,edge);
  ink*=cut;
  vec3 rgb=ink.rgb+(1.-ink.a)*bg;
  float light=strength*((.46+.60*tip)*bell(d/1.05)+(.12+.27*tip)*bell(d/7.));
  // Secondary glint traces the convex shoulder, offset from the contact edge.
  light+=strength*(.06+.29*tip)*bell((center+20.)/2.2);
  if(strength>.01 && abs(d)<68.) {
    float lane=across/14.;
    float seed=floor(lane)+5.;
    float age=fract(hash(seed)+phase*.21);
    vec2 dist=vec2((fract(lane)-.17-.66*hash(seed+20.))*14.,d+1.+age*55.);
    float sparkle=bell(length(dist)/(.62+.82*hash(seed+8.)));
    light+=sparkle*strength*(1.-age)*(.6+1.4*tip);
  }
  vec3 tint=mix(vec3(.62,.84,.46),vec3(1.,1.,.94),tip);
  color=vec4(rgb+tint*light,1.);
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
  let previousRow, rowMs;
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
    show=goalShow; open=goalOpen;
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
    for(const k of ['panel','city','header','ratio','opened','mirror','reveal','phase']) uniforms[k]={ value:null };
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
    fromShow=show; fromOpen=open;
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
    if(rowsOnly) {
      // This pass composites display-encoded snapshots rather than scene light.
      const lime=getComputedStyle(dock).getPropertyValue('--lime').trim() || '#c9f23b';
      uniforms.sweepColor.value.set(lime).convertLinearToSRGB();
    }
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
    const oldClear=renderer.autoClear;
    const oldTest=renderer.getScissorTest();
    renderer.getViewport(viewport);
    renderer.getScissor(scissor);
    try {
      renderer.autoClear=false;
      renderer.setScissorTest(true);
      const u=uniforms;
      u.phase.value=now*.005;
      u.ratio.value=ratio;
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

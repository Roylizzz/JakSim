import * as THREE from 'three';

// HUD and city share the same WebGL2 context. The city has already been
// graded for display; neither sampler should be tone-mapped a second time.
const vertexShader = `
  in vec3 position;
  void main() { gl_Position=vec4(position.xy,0.,1.); }
`;

// One meniscus in CSS pixels. The two gestures supply the cut function
// and its analytic gradient. Positive distance is exposed panel ink.
const seamGLSL = `
float bell(float x) { return exp(-x*x); }
struct GlassSeam {
  vec2 normal;
  vec2 displacement;
  float exposure;
  float focusBlur;
  float specular;
  float glow;
  float focus;
};
GlassSeam seamAt(float cut, vec2 gradient, float aperture, vec2 along) {
  float invArc=inversesqrt(dot(gradient,gradient));
  vec2 normal=gradient*invArc;
  float d=cut*invArc;
  float exposure=smoothstep(-.85,.85,d);
  // Roll the sampled controls into the edge, then release at full scale.
  // Along the inward normal the UV advances at ~1/3 speed at the lip.
  float radius=clamp(d,0.,46.);
  float cap=bell(radius/24.)*(1.-smoothstep(32.,46.,radius));
  vec2 shift=-normal*aperture*(.74*radius)*cap;
  // The most curved part catches a narrow reflection. A grazing angle
  // only reflects a trace, so the highlight breaks up as the lip turns.
  float incidence=-dot(normal,along);
  float catchLight=aperture*mix(.16,1.,bell((incidence-.16)/(.052+.18*abs(normal.x))));
  float specular=catchLight*bell((d-1.)/1.15);
  float glow=catchLight*bell(d/6.8);
  float focus=aperture*cap*(1.-smoothstep(5.,20.,radius));
  // The inside shoulder goes out of focus where the glass bends. Keep
  // the crest sharp, and fully resolve the snapshot by 15 CSS pixels.
  // Reversing over the same seam must give the same optical profile.
  float blur=aperture*smoothstep(1.,5.,d)*(1.-smoothstep(7.,15.,d));
  return GlassSeam(normal,shift,exposure,blur,specular,glow,focus);
}

// A compact, even aperture, widest across the roll. Explicit mip levels
// keep the radius in CSS pixels without derivatives across the branch.
// Blur only the captured panel colour; retain exact premultiplied coverage
// at the centre. The sharp reflection is added afterwards by coatGlass.
vec4 focusInk(vec4 ink, vec2 st, GlassSeam lens, float topPx) {
  float b=lens.focusBlur;
  if(b<.015 || ink.a<=0.) return ink;
  vec2 n=lens.normal;
  vec2 major=n*(.95+1.35*b)/size;
  vec2 minor=vec2(-n.y,n.x)*(.55+.95*b)/size;
  vec2 lo=vec2(0.,(topPx+2.)/size.y);
  float lod=max(0.,log2(float(textureSize(panel,0).x)/size.x)+1.45*b);
  vec4 sum=textureLod(panel,clamp(st-major,lo,vec2(1.)),lod)
          +textureLod(panel,clamp(st+major,lo,vec2(1.)),lod)
          +textureLod(panel,clamp(st-minor,lo,vec2(1.)),lod)
          +textureLod(panel,clamp(st+minor,lo,vec2(1.)),lod);
  if(sum.a>0.) ink.rgb=mix(ink.rgb,sum.rgb*(ink.a/sum.a),.95*b);
  return ink;
}

// Screen reflected light into the refracted snapshot, in premultiplied
// space. Lit type and icon strokes scatter into the bevel. Never change
// coverage, paint over empty texels or illuminate the city independently.
vec4 coatGlass(vec4 ink, vec2 st, GlassSeam lens, vec3 theme, float topPx) {
  if(max(lens.glow,lens.focus)<.003) return ink;
  vec2 lo=vec2(0.,(topPx+2.)/size.y);
  vec2 axis=lens.normal*2.1/size;
  vec3 scatter=.5*(textureLod(panel,clamp(st-axis,lo,vec2(1.)),1.48).rgb+
                   textureLod(panel,clamp(st+axis,lo,vec2(1.)),1.48).rgb);
  const vec3 luma=vec3(.2126,.7152,.0722);
  float light=dot(max(scatter,ink.rgb),luma);
  float edge=smoothstep(.015,.21,abs(dot(scatter-ink.rgb,luma)));
  vec3 jade=mix(theme,vec3(.045,1.,.465),.90);
  vec3 pearl=mix(jade,vec3(1.,1.,.97),.82);
  vec3 reflection=pearl*lens.specular*(.83+.4*edge)
                 +jade*(lens.glow*(.22+.48*light)+.84*edge*lens.focus);
  ink.rgb+=(vec3(ink.a)-ink.rgb)*min(vec3(1.),reflection);
  return ink;
}
`;

// One pass over the dock: the rigid top strip rides on a curved roll of
// controls. Premultiplied source-over leaves the city at its own UV. This
// program has no scene sampler and does not issue a framebuffer copy.
const rowShader = `
precision highp float;
uniform sampler2D panel, city;
uniform vec2 size, crop, origin, insetPx;
uniform vec2 pulse;
uniform float opened, header, ratio, reveal, clipTop;
uniform vec3 sweepColor;
out vec4 color;
${seamGLSL}
vec4 sampleRow(vec2 st) {
  return texture(panel,clamp(st,vec2(0.,(header+.5)/size.y),vec2(1.)));
}
void main() {
  vec2 uv=(gl_FragCoord.xy-origin)/crop;
  vec2 p=vec2(uv.x,1.-uv.y)*crop/ratio-insetPx;
  // A click sends a short refraction through the entire captured sheet.
  // Sample only around the moving lip; at rest every glyph returns to its
  // original coordinates and the DOM is handed back on a neutral frame.
  if(pulse.x>=0.) {
    if(any(lessThan(p,vec2(0.))) || any(greaterThanEqual(p,size))) discard;
    vec2 st=p/size;
    vec4 plate=textureLod(panel,st,0.);
    if(clipTop>.5 && p.y<clipTop) { color=plate; return; }
    vec2 delta=p-pulse;
    float r=length(delta);
    float travel=length(max(pulse,size-pulse))+18.;
    float energy=smoothstep(0.,.06,reveal)*(1.-smoothstep(.66,1.,reveal));
    float topBound=clipTop>.5 ? (p.y-clipTop) : p.y;
    float edge=min(min(p.x,size.x-p.x),min(topBound,size.y-p.y));
    float strength=energy*smoothstep(1.,11.,edge)*smoothstep(0.,7.,r);
    if(plate.a<.001 || strength<.002) { color=plate; return; }
    vec2 dir=r>.01 ? delta/r : vec2(1.,0.);
    float crest=travel*reveal-r;
    GlassSeam lens=seamAt(crest,-dir,strength,vec2(0.,1.));
    float band=strength*bell(crest/18.);
    if(band<.004) { color=plate; return; }

    // Use only the local city crop for the optical relief. Subtract the
    // undisplaced scene, so catching a bright surface never grades the HUD.
    vec2 pixel=vec2(1.,-1.)*ratio/crop;
    vec2 warped=uv+(.58*lens.displacement+dir*(3.4*band))*pixel;
    vec2 n=dir*pixel*(1.25+3.5*lens.focusBlur);
    vec2 tangent=vec2(-dir.y,dir.x)*pixel*(.8+2.2*lens.focusBlur);
    vec2 lo=.5/crop, hi=vec2(1.)-lo;
    vec3 base=texture(city,clamp(uv,lo,hi)).rgb;
    vec3 refracted=texture(city,clamp(warped,lo,hi)).rgb*.40;
    refracted+=.15*(texture(city,clamp(warped+n,lo,hi)).rgb+
                     texture(city,clamp(warped-n,lo,hi)).rgb+
                     texture(city,clamp(warped+tangent,lo,hi)).rgb+
                     texture(city,clamp(warped-tangent,lo,hi)).rgb);
    vec3 relief=clamp(refracted-base,vec3(-.19),vec3(.19))*(.36*band);
    // Refract icons and text too, but only by a few CSS pixels. Keep the
    // original coverage (especially the rounded corners) and resolve fully
    // on both sides of the front, with no permanently displaced glyphs.
    vec2 inkPx=p+.27*lens.displacement+dir*(1.35*band);
    float minInkY=clipTop>.5 ? (clipTop+.5)/size.y : 0.;
    vec2 inkUV=clamp(inkPx/size,vec2(0.,minInkY),vec2(1.));
    vec4 ink=textureLod(panel,inkUV,0.);
    ink=focusInk(ink,inkUV,lens,clipTop>.5 ? clipTop : 0.);
    vec3 inkRGB=ink.rgb*plate.a/max(ink.a,.001);
    plate.rgb=mix(plate.rgb,inkRGB,.78*smoothstep(0.,.30,band));

    // A soft lime shoulder and a restrained pearl glint follow the same seam.
    vec3 tint=mix(sweepColor,vec3(.24,.90,.48),.63);
    vec3 shine=tint*(.105*band+.12*lens.glow)+vec3(.83,.95,.78)*(.16*lens.specular);
    plate.rgb=clamp(plate.rgb+(relief+shine)*plate.a,vec3(0.),vec3(plate.a));
    color=plate;
    return;
  }
  float h=max(.001,opened*(size.y-header));
  float lift=round((size.y-header-h)*ratio)/ratio;
  float row=p.y-lift-header;
  float x=p.x/size.x;
  float energy=smoothstep(0.,.21,opened)*(1.-smoothstep(.84,1.,opened));
  float inset=min(p.x,size.x-p.x);
  float aperture=energy*smoothstep(1.,19.,inset)*smoothstep(0.,18.,h-row);

  // The uncovered rows feed through a curved opening immediately under
  // the time strip. Sample only the empty lower gutter on the closed side.
  float angle=6.28*(x-.10-.82*opened);
  float flex=smoothstep(0.,35.,h)*(1.-smoothstep(.80,1.,opened));
  float crest=(11.+7.5*sin(angle)+7.*(x-.5))*flex;
  float slope=(47.1*cos(angle)+7.)*flex/size.x;
  GlassSeam lens=seamAt(row-crest,vec2(-slope,1.),aperture,vec2(1.,0.));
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
  ink=focusInk(ink,uvInk,lens,header+.5);
  ink=coatGlass(ink,uvInk,lens,sweepColor,header+.5);
  float exposed=mix(1.,lens.exposure,energy);
  if(exposed<1.) {
    vec4 gutter=textureLod(panel,vec2(p.x,header-4.)/size,0.);
    ink=mix(gutter,ink,exposed);
  }
  color=ink;
}`;
const fragmentShader = `
precision highp float;
uniform sampler2D panel, city, prev;
uniform vec2 size, crop, origin, insetPx, prevOffset, prevSize, span;
uniform float opened, header, reveal, mirror, ratio, hasPrev, clipTop;
uniform vec3 sweepColor;
out vec4 color;
${seamGLSL}
vec3 sceneAt(vec2 uv) { return texture(city,uv).rgb; }

void main() {
  vec2 uv=(gl_FragCoord.xy-origin)/crop;
  vec2 p=vec2(uv.x,1.-uv.y)*crop/ratio-insetPx;
  // Body-only liquid switch: live DOM stays visible & untouched above clipTop,
  // so WebGL strictly renders below clipTop with zero header/clock/font flicker.
  if(clipTop>.5 && p.y<clipTop) discard;
  float se=4.*reveal*(1.-reveal);
  float h=mix(header,size.y,opened);
  float top=clipTop>.5 ? (p.y-clipTop) : (p.y-(size.y-h));
  float bodyH=clipTop>.5 ? max(1.,size.y-clipTop) : max(1.,h);
  float ht=clamp(top/bodyH,0.,1.);
  float edgeFlow=sin(4.9*ht+reveal*4.)*14.+sin(9.4*ht-3.*reveal)*5.;
  float front=mix(span.x-18.,span.y+18.,reveal)+se*(edgeFlow-56.*(ht-.5)*(ht-.5));
  float dx=front-(mirror>0.?p.x:span.x+span.y-p.x);
  float side=min(top,bodyH-top);
  float edge=min(min(p.x,size.x-p.x),side);
  // The dock and minimap share this profile, mirrored around the viewport.
  // Use the derivative of front, not a separate focal animation or inset.
  float slope=se*(68.6*cos(4.9*ht+reveal*4.)+47.*cos(9.4*ht-3.*reveal)-112.*(ht-.5))/bodyH;
  GlassSeam lens=seamAt(dx,vec2(-mirror,slope),se*smoothstep(0.,7.,side),vec2(0.,1.));
  // A switch: whatever was on screen (the dock, or this sheet's previous
  // items) stays put ahead of the meniscus and is wiped by the same front.
  vec4 old=vec4(0.);
  if(hasPrev>0.) {
    vec2 q=(p-prevOffset)/prevSize;
    if(all(greaterThanEqual(q,vec2(0.))) && all(lessThan(q,vec2(1.))))
      old=textureLod(prev,q,0.)*(1.-lens.exposure);
  }
  bool fresh=edge>=-1. && lens.exposure>0.;
  if(!fresh && old.a<=0.) discard;
  vec3 bg=sceneAt(uv);
  vec4 ink=vec4(0.);
  if(fresh) {
    vec2 local=vec2(p.x,clipTop>.5 ? p.y : top)+lens.displacement;
    vec2 minUv=vec2(0.,clipTop>.5 ? (clipTop+.5)/size.y : 0.);
    vec2 loc=clamp(local/size,minUv,vec2(1.));
    ink=textureLod(panel,loc,0.);
    ink=focusInk(ink,loc,lens,clipTop>.5 ? clipTop : 0.);
    float cut=lens.exposure*smoothstep(-.65,.65,edge);
    ink=coatGlass(ink,loc,lens,sweepColor,clipTop>.5 ? clipTop : 0.)*cut;
  }
  vec3 under=old.rgb+(1.-old.a)*bg;
  color=vec4(ink.rgb+(1.-ink.a)*under,1.);
}`;

// Resolve breakpoints against the page, not the smaller SVG image viewport.
function panelStyles() {
  let css = '';
  function read(rules) {
    for (const rule of rules) {
      if (rule.type === CSSRule.MEDIA_RULE) {
        if (matchMedia(rule.conditionText).matches) read(rule.cssRules);
      } else if (rule.type === CSSRule.STYLE_RULE) {
        // Strip empty pending-substitution longhands (e.g. `font-family: ;`) if a browser ever emits them.
        css += rule.cssText.replace(/[a-z-]+:\s*;\s*/gi, '');
      }
    }
  }
  for (const sheet of document.styleSheets) {
    if (!sheet.href || new URL(sheet.href).origin === new URL(document.baseURI).origin) read(sheet.cssRules);
  }
  return css;
}

// An SVG image cannot reach the page's web fonts, so the capture fell back to
// a heavier system face and the text jumped at the handoff. Deduplicate by WOFF2
// URL so all 3 HUD faces (Bricolage Grotesque, Instrument Sans, JetBrains Mono)
// inline once as quoted data URLs in ~180KB instead of 7 duplicate fetches (~350KB).
let hudFonts = null, hudFontCss = null;
const fontReadyListeners = new Set();
function embedHudFonts() {
  if (hudFonts) return hudFonts;
  const href = document.getElementById?.('gfonts')?.href;
  if (!href || typeof fetch !== 'function') {
    hudFontCss = '';
    return Promise.resolve('');
  }
  hudFonts = fetch(href)
    .then(r => r.ok ? r.text() : '')
    .then(async css => {
      const blocks = (css.match(/@font-face\s*{[^}]*}/g) || [])
        .filter(b => /Instrument Sans|Bricolage Grotesque|JetBrains Mono/.test(b) && /unicode-range:\s*U\+0000-00FF/.test(b));
      // Group by (font-family + WOFF2 URL) so variable fonts returned as 4 separate weight
      // blocks are fetched and base64-inlined ONCE with their merged weight range.
      const byUrl = new Map();
      for (const block of blocks) {
        const fam = block.match(/font-family:\s*([^;]+)/)?.[1]?.trim();
        const url = block.match(/url\((https:[^)]+)\)/)?.[1];
        if (!fam || !url) continue;
        const wNums = (block.match(/font-weight:\s*([^;]+)/)?.[1] || '400').match(/\d+/g)?.map(Number) || [400];
        const ur = block.match(/unicode-range:\s*([^;]+)/)?.[1]?.trim() || '';
        const key = `${fam}|${url}`;
        const prev = byUrl.get(key);
        if (prev) {
          prev.minW = Math.min(prev.minW, ...wNums);
          prev.maxW = Math.max(prev.maxW, ...wNums);
        } else {
          byUrl.set(key, { fam, url, minW: Math.min(...wNums), maxW: Math.max(...wNums), ur });
        }
      }
      const inlined = await Promise.all([...byUrl.values()].map(async ({ fam, url, minW, maxW, ur }) => {
        const blob = await (await fetch(url)).blob();
        const data = await new Promise((ok, no) => {
          const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = no; fr.readAsDataURL(blob);
        });
        const wDecl = minW === maxW ? String(minW) : `${minW} ${maxW}`;
        const urDecl = ur ? `unicode-range:${ur};` : '';
        return `@font-face{font-family:${fam};font-style:normal;font-weight:${wDecl};font-stretch:100%;src:url("${data}") format("woff2");${urDecl}}`;
      }));
      return inlined.join('');
    })
    .catch(() => '')
    // Embedding alone is not proof: an SVG image document loads data: fonts on its own
    // schedule (WebKit/WKWebView rasterises the first decode with the fallback face).
    // Publish the CSS only once a rasterised probe proves the faces are live.
    .then(async css => (css && await primeSvgFonts(css)) ? css : '')
    .then(css => {
      if (css) {
        hudFontCss = css;
        for (const cb of fontReadyListeners) { try { cb(); } catch {} }
      } else {
        // Transient failure: allow a later retry, never publish a half-ready state.
        hudFonts = null;
      }
      return css;
    });
  return hudFonts;
}
const hudFontsConfigured = () => !!document.getElementById?.('gfonts')?.href;

// Rasterise each HUD face next to a serif reference inside a foreignObject SVG and
// compare pixels. Identical rows mean the image engine still uses the fallback.
const PROBE_FACES = ['Bricolage Grotesque', 'Instrument Sans', 'JetBrains Mono'];
async function rasterRows(fontCss, families) {
  const W = 260, rowH = 34, H = rowH * families.length;
  const rows = families.map(f => `<div style="height:${rowH}px;white-space:nowrap;font:600 24px/${rowH}px ${f};color:#000">Disasters gaR 0123</div>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><style type="text/css"><![CDATA[${fontCss.replace(/\]\]>/g, ']]&gt;')}]]></style></defs><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="margin:0">${rows}</div></foreignObject></svg>`;
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g?.getImageData) return null;
  g.drawImage(img, 0, 0);
  const out = [];
  for (let i = 0; i < families.length; i++) out.push(g.getImageData(0, i * rowH, W, rowH).data);
  return out;
}
function rowsDiffer(a, b) {
  let n = 0;
  for (let i = 3; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 24 && ++n > 40) return true;
  return false;
}
export async function primeSvgFonts(fontCss, attempts = 10, gapMs = 70) {
  if (typeof Image !== 'function' || typeof document?.createElement !== 'function') return true;
  try {
    for (let a = 0; a < attempts; a++) {
      const rows = await rasterRows(fontCss, ['serif', ...PROBE_FACES.map(f => `'${f}',serif`)]);
      if (!rows) return true;
      const [ref, ...faces] = rows;
      if (faces.every(r => rowsDiffer(r, ref))) return true;
      await new Promise(ok => setTimeout(ok, gapMs));
    }
  } catch {
    return false;
  }
  return false;
}

async function snapshot(node, rect, css, ratio, choicePulse = false) {
  const copy = node.cloneNode(true);
  // Capture full-height controls but preserve the source chevron until settle.
  if (copy.classList.contains('collapsed')) copy.querySelector('#dockTog svg').style.transform='rotate(180deg)';
  // Preserve #dockSlide's live inline clip-path and SVG rim when capturing unified #dock
  copy.classList.remove('collapsed','rows-moving','liquid-sheet','liquid-body');
  copy.style?.removeProperty?.('--liquid-clip-y');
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
  // Lock exact live computed typography (Bricolage Grotesque / Instrument Sans / JetBrains Mono,
  // optical sizing, weight, line-height, letter-spacing) directly onto every text-bearing element
  // so <foreignObject> can NEVER diverge from the finalized live DOM via CSSOM or cascade quirks.
  if (typeof getComputedStyle === 'function') {
    const TYPE_SEL = 'button,h2,span,b,#clock,#phaseTxt,#disaster-status';
    const liveTypo = node.querySelectorAll?.(TYPE_SEL) || [];
    const copyTypo = copy.querySelectorAll?.(TYPE_SEL) || [];
    if (liveTypo.length && liveTypo.length === copyTypo.length) {
      for (let i = 0; i < liveTypo.length; i++) {
        const src = liveTypo[i], dst = copyTypo[i];
        if (!dst?.style) continue;
        const look = getComputedStyle(src);
        if (look.fontFamily) dst.style.fontFamily = look.fontFamily;
        if (look.fontSize) dst.style.fontSize = look.fontSize;
        if (look.fontWeight) dst.style.fontWeight = look.fontWeight;
        if (look.fontStyle && look.fontStyle !== 'normal') dst.style.fontStyle = look.fontStyle;
        if (look.lineHeight) dst.style.lineHeight = look.lineHeight;
        if (look.letterSpacing && look.letterSpacing !== 'normal') dst.style.letterSpacing = look.letterSpacing;
        if (look.fontOpticalSizing) dst.style.fontOpticalSizing = look.fontOpticalSizing;
        if (look.fontVariantNumeric && look.fontVariantNumeric !== 'normal') dst.style.fontVariantNumeric = look.fontVariantNumeric;
        if (look.textTransform && look.textTransform !== 'none') dst.style.textTransform = look.textTransform;
      }
    }
  }
  if (choicePulse) {
    // The SVG clone has no hover/focus state. Capture the current painted
    // buttons so the switch to the GPU never changes their resting look.
    const controls = [...copy.querySelectorAll('button')];
    node.querySelectorAll('button').forEach((button, i) => {
      if (!button.matches(':hover,:focus-visible')) return;
      const look=getComputedStyle(button), el=controls[i];
      el.style.backgroundColor=look.backgroundColor;
      el.style.color=look.color;
      el.style.outline=look.outline;
      el.style.outlineOffset=look.outlineOffset;
    });
  }
  // Cloned synchronously above: waiting here never captures a later state.
  // Allow enough time on a cold first click for the 3 deduplicated WOFF2 files so Bricolage Grotesque never swaps to system fallback.
  const pending = embedHudFonts();
  const fonts = hudFontCss || (!hudFontsConfigured() ? '' : await Promise.race([pending, new Promise(ok => setTimeout(() => ok(''), 1500))]));
  // Mirror :root tokens onto #node.id so custom properties (--menu, --sans, --mono)
  // resolve identically inside <foreignObject> across Chromium & WebKit.
  const safeCss = css.replace(/:root\b/g, `:root,#${node.id}`);
  const style = document.createElement('style');
  style.textContent = safeCss + `
    *{animation:none!important;transition:none!important;backdrop-filter:none!important}
    #${node.id}{position:relative!important;inset:auto!important;width:${rect.width}px!important;
      height:${rect.height}px!important;color:var(--ink);font:14px/1.4 var(--sans);-webkit-font-smoothing:antialiased;max-width:none!important;max-height:none!important;opacity:1!important;filter:none!important;clip-path:none!important;-webkit-clip-path:none!important}
    #dockSlide{height:100%}
    #dockMore>div{transform:translateY(-${node.querySelector('#dockMore')?.scrollTop || 0}px)}
    button{transform:none!important}
    #${node.id}{overflow:hidden!important}
    *{scrollbar-width:none!important}`;
  if (typeof copy.prepend === 'function') copy.prepend(style);
  const w = Math.round(rect.width*ratio), h = Math.round(rect.height*ratio);
  // Register deduplicated @font-face ONCE in <svg><defs><style> ahead of <foreignObject>
  // (half the SVG payload, parsed by SVGImage before <foreignObject> lays out a single glyph).
  const svgDefs = fonts ? `<defs><style type="text/css"><![CDATA[${fonts.replace(/\]\]>/g, ']]&gt;')}]]></style></defs>` : '';
  // Always use data:image/svg+xml (never blob: URL, which can taint 2D canvas -> WebGL texImage2D SecurityError!).
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${rect.width} ${rect.height}">${svgDefs}<foreignObject width="100%" height="100%">${new XMLSerializer().serializeToString(copy)}</foreignObject></svg>`;
  const image = new Image();
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await image.decode();
  const bitmap = document.createElement('canvas');
  bitmap.width=w; bitmap.height=h;
  bitmap.getContext('2d').drawImage(image,0,0);
  // Only a bitmap rasterised with the proven HUD faces may be cached or reused as a hold frame.
  bitmap._fonted = !!fonts || !hudFontsConfigured();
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
// The crop and sweep span cover the outgoing panel too, so the part of a
// larger dock outside the new sheet is wiped by the same front.
export function sheetBounds(rect, other) {
  if (!other) return rect;
  const left=Math.min(rect.left,other.left), top=Math.min(rect.top,other.top);
  const right=Math.max(rect.right,other.right), bottom=Math.max(rect.bottom,other.bottom);
  return { left, top, right, bottom, width:right-left, height:bottom-top };
}

export function advanceFoldMs(elapsed, delta) {
  return elapsed + Math.min(100, Math.max(0,delta));
}

export function createLiquidReveal(ctx,scope,dock,mini,initialFold) {
  const renderer = ctx.renderer;
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  let show=1, open=Number(!initialFold), goalShow=show, goalOpen=open;
  let rowsOnly=false, rowMaterial, visibilityMaterial, sheet=null, choice=null, choicePoint=null, from=null;
  let clipTop=0, sweepDir=1, targetCacheKey=null;
  let holdPanel=null, warmTimer=0;
  const snapCache=new Map();
  let version=0, pending=false, failed=false, watchdog=0, panels=[];
  let previousRow, rowMs;
  let start=0, fromShow, fromOpen, duration, ratio, bufW, bufH, tri, uniforms;
  const viewport=new THREE.Vector4(), scissor=new THREE.Vector4();
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  // Warm inlined HUD faces immediately on init so Bricolage Grotesque is ready before the first click.
  const onFontsReady = () => { snapCache.clear(); ctx.warmHudSheet?.(dock, 'city', 60); };
  fontReadyListeners.add(onFontsReady);
  embedHudFonts();
  if (document.fonts?.ready?.then) document.fonts.ready.then(() => { if (!scope.disposed) embedHudFonts(); });
  scope.trackCleanup(()=>{ clearTimeout(warmTimer); fontReadyListeners.delete(onFontsReady); });

  function clearHold() {
    if (!holdPanel) return;
    holdPanel.panel?.dispose();
    holdPanel.city?.dispose();
    holdPanel = null;
  }
  function commit() {
    dock.classList.toggle('collapsed',!goalOpen);
    document.body.classList.toggle('hud-hidden',!goalShow);
  }
  function stop() {
    version++;
    clearTimeout(watchdog);
    clearHold();
    ctx.renderHudLiquid=undefined;
    pending=false;
    sheet?.classList.remove('liquid-sheet','liquid-body');
    sheet?.style?.removeProperty?.('--liquid-clip-y');
    sheet=choice=choicePoint=from=null;
    clipTop=0; sweepDir=1; targetCacheKey=null;
    show=goalShow; open=goalOpen;
    if (!scope.disposed) commit();
    document.body.classList.remove('liquid-active','liquid-mini');
    dock.classList.remove('rows-moving');
    dock.removeAttribute('aria-busy');
    if (uniforms) uniforms.city.value=uniforms.panel.value=null;
    if (uniforms) uniforms.prev.value=null;
    for (const p of panels) {
      p.panel.dispose();
      p.city?.dispose();
      p.prev?.dispose();
    }
    panels=[];
  }
  function fail(error) {
    console.warn('[HUD] Liquid reveal unavailable',error);
    failed=true;
    stop();
  }
  const exposeOnFocus = e => {
    // Live top strip (#timecard/#dockTog) & disaster tabs stay interactive during body-only sweeps!
    if(clipTop > .5 && dock.contains(e.target)) return;
    if(rowsOnly && (mini.contains(e.target) || e.target===dock.querySelector('#dockTog'))) return;
    if(pending || panels.length) stop();
  };
  scope.trackListener(dock,'focusin',exposeOnFocus);
  scope.trackListener(mini,'focusin',exposeOnFocus);
  scope.trackListener(window,'resize',()=>{ snapCache.clear(); stop(); });
  scope.trackListener(reduced,'change',stop);
  scope.trackListener(document,'visibilitychange',stop);
  scope.trackListener(renderer?.domElement,'webglcontextlost',stop);
  scope.trackCleanup(() => {
    stop();
    snapCache.clear();
    ctx.revealHudSheet=ctx.captureHudSheet=ctx.warmHudSheet=undefined;
    tri?.geometry.dispose();
    visibilityMaterial?.dispose();
    rowMaterial?.dispose();
  });

  function init() {
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0],3));
    uniforms={};
    for(const k of ['size','crop','origin','insetPx','pulse','prevOffset','prevSize','span']) uniforms[k]={ value:new THREE.Vector2() };
    for(const k of ['panel','city','prev','header','ratio','opened','mirror','reveal','hasPrev','clipTop']) uniforms[k]={ value:null };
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
    duration=choice ? 380 : clipTop>.5 ? 320 : sheet ? 410 : (fromShow===goalShow?(goalOpen?820:750):goalShow?845:735)*Math.max(.32,Math.sqrt(span));
    ctx.renderHudLiquid=draw;
  }

  function cacheKeyFor(node, key, rect, r) {
    if (!key) return null;
    // Body-only transitions keep #timecard live in DOM, so #clock ticks never invalidate
    // the cached body bitmap (keying strictly on body state + size + ratio)!
    let stateSig = '';
    if (node === dock && key === 'city') {
      const wx = node.querySelector('#wx button[aria-pressed="true"]')?.dataset?.v ?? '';
      const sc = node.querySelector('#schedLbl')?.textContent ?? '';
      const ss = node.querySelector('#schedSub')?.textContent ?? '';
      const pj = node.querySelector('#pjb')?.getAttribute('aria-pressed') ?? '';
      const pjl = node.querySelector('#pjLbl')?.textContent ?? '';
      const cl = node.querySelector('#celb')?.getAttribute('aria-pressed') ?? '';
      const cll = node.querySelector('#celLbl')?.textContent ?? '';
      const lb = node.querySelector('#lbls')?.getAttribute('aria-pressed') ?? '';
      const hv = node.querySelector('#hovb')?.getAttribute('aria-pressed') ?? '';
      const wn = node.querySelector('#windb')?.getAttribute('aria-pressed') ?? '';
      const au = node.querySelector('#audiob')?.getAttribute('aria-pressed') ?? '';
      stateSig = `|${wx}|${sc}|${ss}|${pj}:${pjl}|${cl}:${cll}|${lb}|${hv}|${wn}|${au}`;
    } else if (node === dock && key.startsWith('dis:')) {
      // Include live #disaster-status text so initial "Preparing simulation…" never poisons the cache
      // once sim.prepare() resolves to "Click or tap the map to launch".
      const st = node.querySelector('#disaster-status')?.textContent ?? '';
      stateSig = `|${st}`;
    }
    return `${node.id}|${key}${stateSig}|${Math.round(rect.width)}x${Math.round(rect.height)}|${r.toFixed(2)}`;
  }
  function pageFontsReady() {
    if (!hudFontsConfigured()) return true;
    const root = document.documentElement;
    return !root?.classList?.contains || root.classList.contains('fonts-ok');
  }
  function cachePut(k, bmp) {
    if (!k || !bmp) return;
    // Never cache a fallback-face or pre-fonts-ok bitmap: it would replay the wrong font on later switches.
    if (hudFontsConfigured() && (!bmp._fonted || !pageFontsReady())) return;
    if (snapCache.size >= 24) snapCache.delete(snapCache.keys().next().value);
    snapCache.set(k, bmp);
  }
  function snapRatioFor(isBody) {
    const r = renderer?.getPixelRatio ? renderer.getPixelRatio() : 1;
    const dpr = typeof window !== 'undefined' && window.devicePixelRatio ? window.devicePixelRatio : r;
    return isBody ? Math.min(2, Math.max(r, dpr)) : Math.min(1.5, Math.max(r, dpr));
  }

  async function prepare(token) {
    ratio=renderer.getPixelRatio();
    bufW=renderer.domElement.width;
    bufH=renderer.domElement.height;
    const css=panelStyles();
    const slide=dock.querySelector('#dockSlide');
    // Measure locally: a collapsed slide is already translated down, so its
    // clock offset must never be measured against the expanded outer dock.
    const header=sheet ? 0 : dock.querySelector('#timecard').getBoundingClientRect().bottom
      -slide.getBoundingClientRect().top+parseFloat(getComputedStyle(slide).paddingBottom);
    const outgoing=from;
    const isBody = clipTop > .5;
    const items=(sheet?[sheet]:rowsOnly?[dock]:[dock,mini]).filter(n=>n.offsetWidth).map(node=>{
      const rect=node.getBoundingClientRect();
      const box=panelCrop(sheetBounds(rect,outgoing?.rect),ratio,bufW,bufH,rowsOnly || isBody);
      if(box) { box.left=rect.left-box.x/ratio; box.top=rect.top-(bufH-box.y-box.h)/ratio; }
      return {node,rect,box};
    });
    if (!items.length || items.some(i=>!i.box)) return stop();
    const snapRatio=snapRatioFor(isBody);
    const [old,...images]=await Promise.all([outgoing?.image ?? null,
      ...items.map(p=>{
        const ck=p.node===sheet && !choice ? cacheKeyFor(p.node,targetCacheKey,p.rect,snapRatio) : null;
        if(ck && snapCache.has(ck)) return snapCache.get(ck);
        return snapshot(p.node,p.rect,css,snapRatio,!!choice).then(bmp=>{ cachePut(ck,bmp); return bmp; });
      })]);
    if(token!==version) return;
    // A fallback-face snapshot would visibly swap the type mid-sweep. Hand straight
    // back to the live DOM (which already renders Bricolage Grotesque) instead.
    if (hudFontsConfigured() && [old, ...images].some(b => b && b._fonted === false)) return stop();
    if(!tri) init();
    // Both gestures composite display-encoded snapshots rather than scene light.
    const accent=getComputedStyle(sheet || dock).getPropertyValue('--lime').trim() || '#c9f23b';
    uniforms.sweepColor.value.set(accent).convertLinearToSRGB();
    if(choice) {
      const b=choice.getBoundingClientRect(), {rect}=items[0];
      // Mouse/touch starts at the contact point; keyboard starts at the button center.
      const hit=choicePoint && choicePoint.x>=b.left && choicePoint.x<=b.right &&
        choicePoint.y>=b.top && choicePoint.y<=b.bottom;
      uniforms.pulse.value.set((hit?choicePoint.x:b.left+b.width/2)-rect.left,
        (hit?choicePoint.y:b.top+b.height/2)-rect.top);
    } else uniforms.pulse.value.set(-1,-1);
    items.forEach(({node,rect,box},i)=>{
      const panel=new THREE.CanvasTexture(images[i]);
      panel.flipY=false;
      panel.premultiplyAlpha=true;
      // The folded rows can occupy a few pixels. Prefilter their one-time
      // snapshot instead of letting subpixel glyphs flicker along the seam.
      panel.generateMipmaps=true;
      panel.minFilter=THREE.LinearMipmapLinearFilter;
      const city=rowsOnly&&!choice?null:new THREE.FramebufferTexture(box.w,box.h);
      if(city) city.magFilter=city.minFilter=THREE.LinearFilter;
      let prev=null;
      if(old && node===sheet) {
        prev=new THREE.CanvasTexture(old);
        prev.flipY=false;
        prev.premultiplyAlpha=true;
        prev.generateMipmaps=false;
        prev.minFilter=THREE.LinearFilter;
      }
      const span=sheetBounds(rect,prev?outgoing.rect:null);
      panels.push({box,rect,panel,city,prev,from:prev?outgoing.rect:null,
        span:[span.left-rect.left,span.right-rect.left],mini:node===mini,header:node===mini?0:header});
    });
    clearHold();
    pending=false;
    retarget();
  }

  function scissorFor(r, rect, cutY) {
    const sx = r.x / ratio;
    const sy = r.y / ratio;
    const sw = r.w / ratio;
    let sh = r.h / ratio;
    if (cutY > .5) {
      const splitGl = (bufH / ratio) - (rect.top + Math.round(cutY));
      sh = Math.max(0, splitGl - sy);
    }
    renderer.setScissor(sx, sy, sw, sh);
  }

  // Runs only after the existing final composer pass and only while moving.
  function draw() {
    if (renderer.domElement.width!==bufW || renderer.domElement.height!==bufH ||
        renderer.getPixelRatio()!==ratio || renderer.getRenderTarget()) return stop();
    // Synchronous GPU hold frame: keeps the outgoing body painted at reveal=0 while the
    // incoming DOM snapshot decodes (eliminates 1-3 frame flash race condition completely!).
    if (pending && holdPanel) {
      const oldClear=renderer.autoClear;
      const oldTest=renderer.getScissorTest();
      renderer.getViewport(viewport);
      renderer.getScissor(scissor);
      try {
        if (!tri) init();
        const {box:r, rect, panel:holdTex, city:holdCity, clipY} = holdPanel;
        renderer.autoClear=false;
        renderer.setScissorTest(true);
        renderer.copyFramebufferToTexture(holdCity, r);
        renderer.setViewport(r.x/ratio, r.y/ratio, r.w/ratio, r.h/ratio);
        scissorFor(r, rect, clipY);
        const u=uniforms;
        tri.material=visibilityMaterial;
        u.ratio.value=ratio;
        u.reveal.value=0;
        u.panel.value=holdTex;
        u.city.value=holdCity;
        u.prev.value=holdTex;
        u.hasPrev.value=1;
        u.span.value.set(0, rect.width);
        u.prevOffset.value.set(0, 0);
        u.prevSize.value.set(rect.width, rect.height);
        u.origin.value.set(r.x, r.y);
        u.crop.value.set(r.w, r.h);
        u.insetPx.value.set(r.left, r.top);
        u.size.value.set(rect.width, rect.height);
        u.header.value=0;
        u.clipTop.value=clipY;
        u.opened.value=1;
        u.mirror.value=sweepDir;
        renderer.render(tri, camera);
      } catch(error) {
        fail(error);
      } finally {
        renderer.autoClear=oldClear;
        renderer.setViewport(viewport);
        renderer.setScissor(scissor);
        renderer.setScissorTest(oldTest);
      }
      return;
    }
    if (!panels.length) return;
    const now=performance.now();
    const first=start===null;
    const local=rowsOnly || !!sheet;
    if (first) {
      start=now;
      if(local) {
        previousRow=now; rowMs=0;
        if(rowsOnly && !sheet) dock.classList.add('rows-moving');
      } else {
        document.body.classList.add('liquid-active','liquid-mini');
        commit();
      }
    }
    if (local) {
      rowMs=advanceFoldMs(rowMs,now-previousRow);
      previousRow=now;
    }
    const t=Math.min(1,(local?rowMs:now-start)/duration);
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
      u.ratio.value=ratio;
      u.reveal.value=show;
      tri.material=rowsOnly?rowMaterial:visibilityMaterial;
      // Capture before drawing either panel, even if their gutters overlap.
      for(const p of panels) {
        if (p.city) renderer.copyFramebufferToTexture(p.city,p.box);
      }
      for(const p of panels) {
        const {box:r,rect}=p;
        const cutY = p.mini ? 0 : clipTop;
        renderer.setViewport(r.x/ratio,r.y/ratio,r.w/ratio,r.h/ratio);
        scissorFor(r, rect, cutY);
        u.panel.value=p.panel;
        u.city.value=p.city;
        u.prev.value=p.prev;
        u.hasPrev.value=p.prev?1:0;
        u.span.value.set(p.span[0],p.span[1]);
        if(p.from) {
          u.prevOffset.value.set(p.from.left-rect.left,p.from.top-rect.top);
          u.prevSize.value.set(p.from.width,p.from.height);
        } else { u.prevOffset.value.set(0,0); u.prevSize.value.set(1,1); }
        u.origin.value.set(r.x,r.y);
        u.crop.value.set(r.w,r.h);
        u.insetPx.value.set(r.left,r.top);
        u.size.value.set(rect.width,rect.height);
        u.header.value=p.header;
        u.clipTop.value=cutY;
        u.opened.value=sheet || p.mini?1:open;
        u.mirror.value=p.mini?-1:sweepDir;
        renderer.render(tri,camera);
      }
      // Keep the live sheet visible until its first GPU frame succeeds.
      // For clipTop body sweeps, keep the top live DOM intact via .liquid-body clip-path!
      if (first && sheet) {
        if (clipTop > .5) {
          sheet.style?.setProperty?.('--liquid-clip-y', Math.round(clipTop) + 'px');
          sheet.classList.add('liquid-body');
        } else {
          sheet.classList.add('liquid-sheet');
        }
      }
      // Re-arm once after a potential cold compile, not on every frame.
      if (first && local) {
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

  function begin() {
    clearTimeout(watchdog);
    watchdog=setTimeout(stop,2400);
    if (panels.length) return retarget();
    if (pending) return;
    pending=true;
    const token=++version;
    // Transient snapshot decode failures should stop only this transition, never permanently brick WebGL transitions.
    prepare(token).catch(error=>{ if(token===version) { console.warn('[HUD] Liquid snapshot skipped', error); stop(); } });
  }

  // A temporary sheet occupies the dock's slot. Share the compositor and
  // cancellation token, never race two owners of the final framebuffer.
  const available=()=>!failed && !reduced.matches && !document.hidden && renderer?.isWebGLRenderer &&
    !renderer.getContext().isContextLost();
  // Pre-warm a body snapshot in the background so captureHudSheet returns syncBitmap
  // immediately at click time (0-frame flash race elimination).
  ctx.warmHudSheet=(node, cacheKey='city', delayMs=160)=>{
    clearTimeout(warmTimer);
    if (!node || !available()) return;
    warmTimer=setTimeout(()=>{
      if (scope.disposed || pending || panels.length || !node.offsetWidth || node.classList.contains('collapsed')) return;
      if (hudFontsConfigured() && (!hudFontCss || !pageFontsReady())) return;
      const rect=node.getBoundingClientRect();
      const snapRatio=snapRatioFor(true);
      const ck=cacheKeyFor(node,cacheKey,rect,snapRatio);
      if (!ck || snapCache.has(ck)) return;
      snapshot(node,rect,panelStyles(),snapRatio).then(bmp=>cachePut(ck,bmp)).catch(()=>{});
    }, delayMs);
  };
  // Freeze what is on screen now, before the caller changes the DOM; pass
  // the result to revealHudSheet so the new items sweep over it with zero race.
  ctx.captureHudSheet=(node, cacheKey=null)=>{
    if(!node?.offsetWidth || !available()) return null;
    const rect=node.getBoundingClientRect();
    // If a sheet transition is already live on this exact node, reuse its active
    // decoded canvas synchronously so rapid clicks never capture a hidden/stale DOM!
    if(panels.length && sheet===node && panels[0]?.panel?.image) {
      const bmp = panels[0].panel.image;
      return {rect, image:Promise.resolve(bmp), syncBitmap:bmp};
    }
    if(holdPanel && sheet===node && holdPanel.panel?.image) {
      const bmp = holdPanel.panel.image;
      return {rect, image:Promise.resolve(bmp), syncBitmap:bmp};
    }
    const snapRatio=snapRatioFor(true);
    const ck=cacheKeyFor(node,cacheKey,rect,snapRatio);
    if(ck && snapCache.has(ck)) {
      const bmp = snapCache.get(ck);
      return {rect, image:Promise.resolve(bmp), syncBitmap:bmp};
    }
    const image=snapshot(node,rect,panelStyles(),snapRatio).then(bmp=>{ cachePut(ck,bmp); return bmp; });
    image.catch(()=>{});
    return {rect,image,syncBitmap:null};
  };
  ctx.revealHudSheet=(node,pressed=null,point=null,outgoing=null,opts=null)=>{
    if(sheet) stop();
    if(!node || !available()) return;
    if(pending || panels.length) stop();
    sheet=node;
    choice=pressed;
    choicePoint=point;
    from=pressed?null:outgoing;
    clipTop=Math.max(0,Math.round(Number(opts?.clipTop)||0));
    sweepDir=opts?.dir===-1?-1:1;
    targetCacheKey=opts?.cacheKey||null;
    rowsOnly=!!choice;
    show=0;
    // Synchronously lock the outgoing bitmap onto GPU before the browser paints a single
    // frame of the mutated DOM (eliminates the 1-3 frame flash/jump race condition!).
    if (!pressed && clipTop > .5 && outgoing?.syncBitmap && outgoing.rect) {
      ratio=renderer.getPixelRatio();
      bufW=renderer.domElement.width;
      bufH=renderer.domElement.height;
      const box=panelCrop(outgoing.rect,ratio,bufW,bufH,true);
      if (box) {
        box.left=outgoing.rect.left-box.x/ratio;
        box.top=outgoing.rect.top-(bufH-box.y-box.h)/ratio;
        const holdTex=new THREE.CanvasTexture(outgoing.syncBitmap);
        holdTex.flipY=false;
        holdTex.premultiplyAlpha=true;
        holdTex.generateMipmaps=false;
        holdTex.minFilter=THREE.LinearFilter;
        const holdCity=new THREE.FramebufferTexture(box.w,box.h);
        holdCity.magFilter=holdCity.minFilter=THREE.LinearFilter;
        holdPanel={box,rect:outgoing.rect,panel:holdTex,city:holdCity,clipY:clipTop};
        sheet.style?.setProperty?.('--liquid-clip-y', clipTop + 'px');
        sheet.classList.add('liquid-body');
        ctx.renderHudLiquid=draw;
      }
    }
    begin();
  };

  return (visible,expanded,intro=false)=>{
    if(sheet) stop();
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
    begin();
  };
}

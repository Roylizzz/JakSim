import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../src/post/pipeline.js', import.meta.url), 'utf8');
const fx = src.slice(src.indexOf('if (uFxaaOn >'), src.indexOf('/* [DEPTH-AWARE LINEAR HDR OPTICAL'));
test('FXAA early-out fades the complete resolve; TAA rejects mirrored history', () => {
  assert.match(fx, /edgeFade \* clamp\(max\(aaStrength \* edgeK, subpixK\)/);
  assert.match(fx, /mix\(rgbA, rgbB, smoothstep/);
  assert.match(src, /if \(!\(p.w > 1e-6\)\)/);
});

// Opt-in: compile the production FXAA branch, not a JS approximation.
// JAKSIM_GL_TEST=1 node --test tests/temporal-resolve.test.mjs
test('one LSB background change cannot toggle full window AA', {skip: !process.env.JAKSIM_GL_TEST}, async () => {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({channel:'chrome', args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage();
    const output = await page.evaluate(fragment => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 5;
      const gl = canvas.getContext('webgl2');
      const program = gl.createProgram();
      function shader(kind, code) {
        const s = gl.createShader(kind);
        gl.shaderSource(s, '#version 300 es\n' + code);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
        gl.attachShader(program, s);
      }
      shader(gl.VERTEX_SHADER, 'void main(){ gl_Position = vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.); }');
      shader(gl.FRAGMENT_SHADER, `precision highp float;
        #define texture2D texture
        uniform sampler2D tDiffuse;
        out vec4 result;
        float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
        void main(){
          float uFxaaOn=1., rW=1., uZoomG=.3; bool fullBokeh=false;
          vec2 sUv0=vec2(.5), px=vec2(.2);
          vec3 hdr0=texture(tDiffuse,sUv0).rgb;
          ${fragment}
          result=vec4(hdr0,1.);
        }`);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      const pixel = new Uint8Array(4);
      return [143,113,112,111,110,109,108,107,106,105,104,103,102,0].map(bg => {
        const data = new Uint8Array(100).fill(bg);
        data.fill(143,48,52);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,5,5,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
        gl.drawArrays(gl.TRIANGLES,0,3);
        gl.readPixels(2,2,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
        return pixel[0];
      });
    }, fx);
    console.log('FXAA center', output.join(','));
    assert.equal(output[0],143);
    assert.ok(output.at(-1)<135, 'strong edge remains filtered');
    for(let i=2;i<output.length-1;i++) assert.ok(Math.abs(output[i]-output[i-1])<=2);
  } finally { await browser.close(); }
});

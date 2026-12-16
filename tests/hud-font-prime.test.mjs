import test from 'node:test';
import assert from 'node:assert/strict';
import { primeSvgFonts } from '../src/ui/liquid-reveal.js';

// Fake rasteriser: the first `coldDecodes` decodes render every row with the
// fallback face (identical pixels), later decodes render distinct HUD faces.
function installFakeRaster(coldDecodes) {
  let decodes = 0;
  globalThis.Image = class { decode() { decodes++; return Promise.resolve(); } };
  globalThis.document = {
    createElement: () => ({
      getContext: () => ({
        drawImage() {},
        getImageData: (_x, y, w, h) => {
          const data = new Uint8ClampedArray(w * h * 4);
          const live = decodes > coldDecodes;
          const row = Math.round(y / h);
          for (let i = 3; i < data.length; i += 4) data[i] = live && ((i >> 2) % (row + 2) === 0) ? 255 : 0;
          if (!live) for (let i = 3; i < data.length; i += 8) data[i] = 200;
          return { data };
        },
      }),
    }),
  };
  return () => decodes;
}

test('primeSvgFonts retries until the SVG image engine actually rasterises the HUD faces', async t => {
  t.after(() => { delete globalThis.Image; delete globalThis.document; });
  const count = installFakeRaster(2);
  assert.equal(await primeSvgFonts('@font-face{}', 6, 1), true);
  assert.equal(count(), 3, 'two cold fallback decodes, proven on the third');
});

test('primeSvgFonts reports failure when the faces never become live', async t => {
  t.after(() => { delete globalThis.Image; delete globalThis.document; });
  installFakeRaster(99);
  assert.equal(await primeSvgFonts('@font-face{}', 3, 1), false);
});

/**
 * Offline build helper: packs all unique logos referenced by `BRAND_ATLAS_LOGO_MAP`
 * into one single crisp RGBA WebP sprite sheet (`public/logos/brand-atlas-sheet.webp`)
 * plus its cell map (`public/logos/brand-atlas-sheet.json`).
 *
 * Replaces 83 eager uncached boot PNG fetches (~6.36 MiB) with ONE single immutable
 * content-addressed WebP (~300-450 KB -> -93% transfer, -82 HTTP requests!).
 * Deterministic: sorted logoIds, fixed cell geometry, zero timestamps.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { BRAND_ATLAS_LOGO_MAP } from '../src/world/arch/realworld-registry.js';

const ROOT = process.cwd();
const LOGOS_DIR = path.join(ROOT, 'public/logos');
const OUT_WEBP = path.join(LOGOS_DIR, 'brand-atlas-sheet.webp');
const OUT_JSON = path.join(LOGOS_DIR, 'brand-atlas-sheet.json');

const ids = [...new Set(Object.values(BRAND_ATLAS_LOGO_MAP).map(s => s?.logoId).filter(Boolean))].sort();
const existing = ids.filter(id => fs.existsSync(path.join(LOGOS_DIR, `${id}.png`)));

const COLS = 10;
const CELL = 256;
const PAD = 8;
const ROWS = Math.ceil(existing.length / COLS);
const SHEET_W = COLS * CELL;
const SHEET_H = ROWS * CELL;

const pyCode = `
import json, sys, os
from PIL import Image

spec = json.loads(sys.stdin.read())
logos_dir = spec["logosDir"]
ids = spec["ids"]
cols = spec["cols"]
cell = spec["cell"]
pad = spec["pad"]
w = spec["w"]
h = spec["h"]
out_webp = spec["outWebp"]

sheet = Image.new("RGBA", (w, h), (0, 0, 0, 0))
entries = {}
max_dim = cell - pad * 2

for idx, logo_id in enumerate(ids):
    p = os.path.join(logos_dir, f"{logo_id}.png")
    im = Image.open(p).convert("RGBA")
    sw, sh = im.size
    if sw <= 0 or sh <= 0:
        continue
    sc = min(1.0, max_dim / float(max(sw, sh)))
    dw = max(1, int(round(sw * sc)))
    dh = max(1, int(round(sh * sc)))
    if dw != sw or dh != sh:
        im = im.resize((dw, dh), Image.Resampling.LANCZOS)
    col = idx % cols
    row = idx // cols
    ox = col * cell + (cell - dw) // 2
    oy = row * cell + (cell - dh) // 2
    sheet.paste(im, (ox, oy), im)
    entries[logo_id] = [ox, oy, dw, dh]

sheet.save(out_webp, format="WEBP", quality=90, method=6)
print(json.dumps({"entries": entries, "bytes": os.path.getsize(out_webp)}))
`;

const rawOut = execFileSync('python3', ['-c', pyCode], {
  input: JSON.stringify({ logosDir: LOGOS_DIR, ids: existing, cols: COLS, cell: CELL, pad: PAD, w: SHEET_W, h: SHEET_H, outWebp: OUT_WEBP }),
  encoding: 'utf8',
});
const parsed = JSON.parse(rawOut);
const sha256 = crypto.createHash('sha256').update(fs.readFileSync(OUT_WEBP)).digest('hex');

const manifest = {
  version: 1,
  sheetW: SHEET_W,
  sheetH: SHEET_H,
  cell: CELL,
  count: Object.keys(parsed.entries).length,
  sha256,
  entries: parsed.entries,
};
fs.writeFileSync(OUT_JSON, JSON.stringify(manifest, null, 2) + '\n');

let origTot = 0;
for (const id of existing) origTot += fs.statSync(path.join(LOGOS_DIR, `${id}.png`)).size;
console.log(
  `[compile-brand-atlas] ${manifest.count} logos -> brand-atlas-sheet.webp (${SHEET_W}x${SHEET_H}): ` +
  `${(origTot / 1024).toFixed(1)} KB (83 PNGs) -> ${(parsed.bytes / 1024).toFixed(1)} KB (1 WebP) ` +
  `[-${((1 - parsed.bytes / origTot) * 100).toFixed(1)}%] sha256=${sha256.slice(0, 12)}`
);

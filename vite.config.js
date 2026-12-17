import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { defineConfig, parseAst } from 'vite';

const JAKSIM_BANNER = '/*! JakSim 2.0 | Created by 0xNihilist (https://github.com/alexandephilia/JakSim) | MIT License */\n';

const CURATION_SUFFIX = '?curation-only';
const CURATION_PREFIX = '\0jaksim-curation:';

/**
 * Extracts ONLY pure-data `*_CURATION` and `MONAS_PARK_CLEANUP_IDS` exports when imported with `?curation-only`,
 * keeping metadata colocated in landmark modules for static tooling while preventing `osm-buildings.js`
 * from pulling 900 KB of Stage-1 3D landmark builders into the critical Frame-1 bundle.
 */
const jaksimCurationSplitPlugin = {
  name: 'jaksim-curation-split',
  enforce: 'pre',
  async resolveId(source, importer) {
    if (!source.endsWith(CURATION_SUFFIX)) return null;
    const bare = source.slice(0, -CURATION_SUFFIX.length);
    const resolved = await this.resolve(bare, importer, { skipSelf: true });
    if (!resolved) return null;
    return CURATION_PREFIX + resolved.id;
  },
  load(id) {
    if (!id.startsWith(CURATION_PREFIX)) return null;
    const realPath = id.slice(CURATION_PREFIX.length);
    this.addWatchFile(realPath);
    const code = fs.readFileSync(realPath, 'utf8');
    const ast = parseAst(code);
    const out = [];
    for (const node of ast.body) {
      if (node.type === 'ImportDeclaration') {
        const curSpecs = (node.specifiers || []).filter(
          s => s.type === 'ImportSpecifier' && /(?:_CURATION|CLEANUP_IDS)$/.test(s.imported?.name || '')
        );
        if (curSpecs.length > 0) {
          const names = curSpecs.map(s => s.imported.name === s.local.name ? s.local.name : `${s.imported.name} as ${s.local.name}`).join(', ');
          const src = node.source.value;
          const target = src.startsWith('.') ? path.resolve(path.dirname(realPath), src) + CURATION_SUFFIX : src + CURATION_SUFFIX;
          out.push(`import { ${names} } from ${JSON.stringify(target)};`);
        }
      } else if (node.type === 'ExportNamedDeclaration' && node.declaration?.type === 'VariableDeclaration') {
        const match = node.declaration.declarations.some(d => /(?:_CURATION|CLEANUP_IDS)$/.test(d.id?.name || ''));
        if (match) out.push(code.slice(node.start, node.end));
      } else if (node.type === 'ExportNamedDeclaration' && node.specifiers?.length) {
        const curSpecs = node.specifiers.filter(
          s => s.type === 'ExportSpecifier' && /(?:_CURATION|CLEANUP_IDS)$/.test(s.exported?.name || '')
        );
        if (curSpecs.length > 0) {
          const names = curSpecs.map(s => s.local.name === s.exported.name ? s.local.name : `${s.local.name} as ${s.exported.name}`).join(', ');
          if (node.source?.value) {
            const src = node.source.value;
            const target = src.startsWith('.') ? path.resolve(path.dirname(realPath), src) + CURATION_SUFFIX : src + CURATION_SUFFIX;
            out.push(`export { ${names} } from ${JSON.stringify(target)};`);
          } else {
            out.push(`export { ${names} };`);
          }
        }
      }
    }
    return out.join('\n') + '\n';
  },
};

const jaksimBannerPlugin = {
  name: 'jaksim-creator-banner',
  apply: 'build',
  generateBundle(_, bundle) {
    for (const chunk of Object.values(bundle)) {
      if (chunk.type === 'chunk' && chunk.fileName.endsWith('.js')) {
        chunk.code = JAKSIM_BANNER + chunk.code;
      }
    }
  },
};

/**
 * Deterministic Content-Addressed Static Asset Pipeline (`asset-manifest.json` + `/assets/static/<cat>/<name>.<hash12>.<ext>`):
 * - Hashes decompressed payloads for `.gz` files (100% deterministic across macOS & Vercel Linux zlib!)
 *   and raw bytes for images/audio/JSON.
 * - Eliminates dead build-only assets from `dist/`: `public/data/*` (35.56 MiB), `site-audit/coverage` (2.21 MiB),
 *   duplicate `kemenko-ekon.png` (572 KB), unused dead PNGs, canonical test-only packs, and `CREDITS` docs.
 * - Serves `/asset-manifest.json` and `/assets/static/*` identically in `vite dev` so dev & prod share one codepath!
 */
function collectLiveLogoIds(rootDir) {
  const logosDir = path.join(rootDir, 'public/logos');
  const allStems = new Set();
  if (fs.existsSync(logosDir)) {
    for (const f of fs.readdirSync(logosDir)) {
      if (/\.(?:png|webp|json)$/i.test(f)) {
        allStems.add(f.replace(/\.(?:png|webp|json)$/i, ''));
      }
    }
  }
  const live = new Set([
    'brand-atlas-sheet',
    'tj-bus-albedo',
    'tj-bus-emissive',
    'fleet-livery-atlas',
    'rail-brand-atlas',
    'aviation-brand-atlas',
    'garuda-pancasila',
  ]);
  const quoteTokenRe = /['"]([a-z0-9][a-z0-9_-]{1,63})(?:\.(?:png|webp|json))?['"]/gi;
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (ent.name.endsWith('.js')) {
        const src = fs.readFileSync(full, 'utf8');
        let m;
        quoteTokenRe.lastIndex = 0;
        while ((m = quoteTokenRe.exec(src))) {
          const tok = m[1];
          if (allStems.has(tok)) live.add(tok);
        }
      }
    }
  };
  walk(path.join(rootDir, 'src'));
  // `kemenko-ekon.png` is aliased to identical `garuda-pancasila.png` in assetManager
  live.delete('kemenko-ekon');
  return live;
}

function hashFileDeterministic(absPath) {
  const raw = fs.readFileSync(absPath);
  const payload = absPath.endsWith('.gz') ? zlib.gunzipSync(raw) : raw;
  const sha256 = crypto.createHash('sha256').update(payload).digest('hex');
  return { sha256, size: raw.byteLength };
}

function makeHashedFilename(relFromCategory, hash12) {
  const dir = path.posix.dirname(relFromCategory);
  const base = path.posix.basename(relFromCategory);
  const extMatch = base.match(/(\.(?:bin|json)\.gz|\.[a-z0-9]+)$/i);
  const ext = extMatch ? extMatch[1] : '';
  const stem = ext ? base.slice(0, -ext.length) : base;
  // Already contains a long hex hash (e.g. mobile ds2/ds4 bake) -> normalize to 12-char suffix cleanly
  const hashedBase = `${stem}.${hash12}${ext}`;
  return dir === '.' ? hashedBase : `${dir}/${hashedBase}`;
}

function buildStaticAssetPlan(rootDir) {
  const publicDir = path.join(rootDir, 'public');
  const liveLogos = collectLiveLogoIds(rootDir);
  const includeCanonical = process.env.JAKSIM_INCLUDE_CANONICAL === '1';
  const assets = {};
  const copies = []; // { logical, srcAbs, urlPath, sha256, size, category }

  let parcelsMeta = null;
  let worldManifest = null;
  try { parcelsMeta = JSON.parse(fs.readFileSync(path.join(publicDir, 'compiled/parcels-meta.json'), 'utf8')); } catch (_) {}
  try { worldManifest = JSON.parse(fs.readFileSync(path.join(publicDir, 'compiled/manifest.json'), 'utf8')); } catch (_) {}

  const addAsset = (logical, absPath, category, deps = []) => {
    if (!fs.existsSync(absPath)) return;
    const { sha256, size } = hashFileDeterministic(absPath);
    const hash12 = sha256.slice(0, 12);
    const relInCat = logical.replace(new RegExp(`^${category}/`), '');
    const hashedRel = makeHashedFilename(relInCat, hash12);
    const urlPath = `/assets/static/${category}/${hashedRel}`;
    assets[logical] = { url: urlPath, sha256, size, category, immutable: true, ...(deps.length ? { deps } : {}) };
    copies.push({ logical, srcAbs: absPath, urlPath, sha256, size, category });
  };

  // 1) Runtime compiled binary packs (core; canonical only when opted in)
  const compiledDir = path.join(publicDir, 'compiled');
  if (fs.existsSync(compiledDir)) {
    const coreFiles = [
      ['compiled/world.json.gz', []],
      ['compiled/parcels.bin.gz', ['compiled/world.json.gz']],
      ['compiled/parcels-evidence.bin.gz', ['compiled/parcels.bin.gz']],
      ['compiled/core-bakes.bin.gz', ['compiled/world.json.gz', 'compiled/parcels.bin.gz']],
      ['compiled/wind-8dir.bin.gz', ['compiled/world.json.gz']],
    ];
    for (const [logical, deps] of coreFiles) {
      addAsset(logical, path.join(publicDir, logical), 'compiled', deps);
    }
    // Include mobile ds2/ds4 derivatives referenced by manifest.json
    if (worldManifest?.mobileBakes) {
      for (const [packName, pack] of Object.entries(worldManifest.mobileBakes)) {
        for (const ds of [2, 4]) {
          const entry = pack?.[ds];
          if (entry?.file && fs.existsSync(path.join(compiledDir, entry.file))) {
            addAsset(`compiled/${packName}-ds${ds}.bin.gz`, path.join(compiledDir, entry.file), 'compiled', ['compiled/world.json.gz']);
          }
        }
      }
    }
    if (includeCanonical) {
      for (const f of ['world-canonical.json.gz', 'parcels-canonical.bin.gz', 'parcels-evidence-canonical.bin.gz', 'core-bakes-canonical.bin.gz', 'wind-8dir-canonical.bin.gz']) {
        addAsset(`compiled/${f}`, path.join(compiledDir, f), 'compiled');
      }
    }
  }

  // 2) Live logos & pre-baked brand/livery atlases (skips 42 dead PNGs + kemenko-ekon duplicate!)
  const logosDir = path.join(publicDir, 'logos');
  if (fs.existsSync(logosDir)) {
    for (const name of fs.readdirSync(logosDir).sort()) {
      const m = name.match(/^(.+)\.(png|webp|json)$/i);
      if (!m) continue;
      if (!liveLogos.has(m[1])) continue;
      addAsset(`logos/${name}`, path.join(logosDir, name), 'logos');
    }
  }

  // 3) Audio samples & nuclear bank (skips CREDITS.md)
  const audioDir = path.join(publicDir, 'audio');
  if (fs.existsSync(audioDir)) {
    const walkAudio = (dir, relBase) => {
      for (const ent of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
        const full = path.join(dir, ent.name);
        const rel = relBase ? `${relBase}/${ent.name}` : ent.name;
        if (ent.isDirectory()) walkAudio(full, rel);
        else if (/\.(?:mp3|ogg|wav|json)$/i.test(ent.name)) {
          addAsset(`audio/${rel}`, full, 'audio');
        }
      }
    };
    walkAudio(audioDir, '');
  }

  // 4) Ground v2 WebP textures (skips CREDITS.txt)
  const groundDir = path.join(publicDir, 'assets/ground');
  if (fs.existsSync(groundDir)) {
    for (const name of fs.readdirSync(groundDir).sort()) {
      if (!/\.(?:webp|png|ktx2)$/i.test(name)) continue;
      addAsset(`assets/ground/${name}`, path.join(groundDir, name), 'ground');
    }
  }

  const sortedAssets = Object.fromEntries(Object.keys(assets).sort().map(k => [k, assets[k]]));
  const manifestHash = crypto.createHash('sha256').update(JSON.stringify(sortedAssets)).digest('hex').slice(0, 16);
  const manifest = {
    schemaVersion: 1,
    manifestHash,
    parcelVersion: parcelsMeta?.version || 7,
    worldVersion: worldManifest?.version || 2,
    assets: sortedAssets,
  };
  return { manifest, copies, liveLogos };
}

let _resolvedOutDir = '';
const jaksimContentAddressedAssetsPlugin = {
  name: 'jaksim-content-addressed-assets',
  configureServer(server) {
    const rootDir = process.cwd();
    let cachedPlan = null;
    let builtAt = 0;
    const getPlan = () => {
      const now = Date.now();
      if (!cachedPlan || now - builtAt > 5000) {
        cachedPlan = buildStaticAssetPlan(rootDir);
        builtAt = now;
      }
      return cachedPlan;
    };
    server.middlewares.use((req, res, next) => {
      const urlPath = (req.url || '').split('?')[0];
      if (urlPath === '/dev' || urlPath === '/dev/') {
        const qs = (req.url || '').includes('?') ? (req.url || '').slice((req.url || '').indexOf('?')) : '';
        req.url = `/index.html${qs}`;
        next();
        return;
      }
      if (urlPath === '/asset-manifest.json') {
        const { manifest } = getPlan();
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.end(JSON.stringify(manifest, null, 2));
        return;
      }
      if (urlPath.startsWith('/assets/static/')) {
        const { copies } = getPlan();
        const hit = copies.find(c => c.urlPath === urlPath);
        if (hit && fs.existsSync(hit.srcAbs)) {
          const ext = path.extname(hit.srcAbs).toLowerCase();
          const mime = ext === '.gz' ? 'application/octet-stream'
            : ext === '.webp' ? 'image/webp'
            : ext === '.png' ? 'image/png'
            : ext === '.mp3' ? 'audio/mpeg'
            : ext === '.json' ? 'application/json; charset=utf-8'
            : 'application/octet-stream';
          res.setHeader('Content-Type', mime);
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          fs.createReadStream(hit.srcAbs).pipe(res);
          return;
        }
      }
      next();
    });
  },
  configurePreviewServer(server) {
    server.middlewares.use((req, _res, next) => {
      const urlPath = (req.url || '').split('?')[0];
      if (urlPath === '/dev' || urlPath === '/dev/') {
        const qs = (req.url || '').includes('?') ? (req.url || '').slice((req.url || '').indexOf('?')) : '';
        req.url = `/index.html${qs}`;
      }
      next();
    });
  },
  closeBundle() {
    const rootDir = process.cwd();
    const outDir = _resolvedOutDir || path.resolve(rootDir, 'dist');
    if (!fs.existsSync(outDir)) return;

    const { manifest, copies } = buildStaticAssetPlan(rootDir);

    // 1) Emit content-addressed immutable static assets under dist/assets/static/
    for (const item of copies) {
      const dst = path.join(outDir, item.urlPath.replace(/^\/+/, ''));
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(item.srcAbs, dst);
    }

    // 2) Write deterministic /asset-manifest.json
    fs.writeFileSync(path.join(outDir, 'asset-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

    // 3) Prune dead / duplicate unhashed copies from dist/ (keeps dist/ lean instead of 188 MB!)
    const rmForce = (rel) => fs.rmSync(path.join(outDir, rel), { recursive: true, force: true });
    rmForce('data'); // 35.56 MiB offline compile-only inputs
    rmForce('site-audit'); // offline coverage/audit JSON dumps
    rmForce('audio'); // Served exclusively via content-addressed /assets/static/audio/*
    rmForce('logos'); // Served exclusively via content-addressed /assets/static/logos/*
    rmForce('assets/ground'); // Served exclusively via content-addressed /assets/static/ground/*

    // Under dist/compiled/, retain ONLY small pointer manifests (for legacy fallback/tooling),
    // removing huge duplicate unhashed binaries & dead site-audit/coverage/canonical dumps!
    const distCompiled = path.join(outDir, 'compiled');
    if (fs.existsSync(distCompiled)) {
      for (const f of fs.readdirSync(distCompiled)) {
        if (f === 'manifest.json' || f === 'parcels-meta.json') continue;
        rmForce(path.join('compiled', f));
      }
    }
  },
  configResolved(config) {
    _resolvedOutDir = path.resolve(config.root, config.build.outDir);
  },
};

export default defineConfig({
  base: '/',
  publicDir: 'public',
  plugins: [jaksimCurationSplitPlugin, jaksimBannerPlugin, jaksimContentAddressedAssetsPlugin],
  server: {
    host: '127.0.0.1',
    port: 8098,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 8098,
    strictPort: true,
  },
  worker: {
    format: 'es',
  },
  build: {
    target: 'es2022',
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id, { getModuleInfo }) {
          if (id.includes('node_modules/three')) return 'vendor-three';
          if (id.includes('node_modules/motion')) return 'vendor-motion';
          if (id.includes('node_modules/martinez-polygon-clipping') || id.includes('node_modules/robust-predicates')) return 'landmarks-south';
          if (id.includes('/src/world-b/')) return 'world-b';
          if (id.includes('/src/ui/arch-debug-tools.js')) return 'arch-debug';
          if (id.includes('/src/ui/asset-diagnostics.js')) return 'asset-diagnostics';
          if (id.startsWith(CURATION_PREFIX)) return 'city-world';
          if (
            id.includes('/src/world/arch/') ||
            id.includes('/src/world/buildings/civic-taxonomy.js') ||
            id.includes('/src/world/landmarks/text-3d.js') ||
            id.includes('/src/world/tile-stream-manager.js') ||
            id.includes('/src/world/road-corridor-intel.js')
          ) return 'arch-kernel';
          /* Automatic graph-driven Stage-1 regional splitting: any landmark/streetscape file reachable ONLY from
             stage1-central, stage1-west, stage1-south, or non-boot combinations stays out of Frame-1 `landmarks-core`! */
          if (id.includes('/src/world/landmarks/') || id.includes('/src/world/streetscape/')) {
            const regionMask = (modId, seen = new Set()) => {
              if (seen.has(modId)) return 0;
              if (modId.includes('/src/world/landmarks/stage1-central')) return 1;
              if (modId.includes('/src/world/landmarks/stage1-west')) return 2;
              if (modId.includes('/src/world/landmarks/stage1-south')) return 4;
              if (modId.endsWith('/src/main.js') || modId.includes('/src/world/buildings/osm-buildings.js')) return 8;
              const info = getModuleInfo ? getModuleInfo(modId) : null;
              if (!info) return 0;
              seen.add(modId);
              let mask = 0;
              for (const imp of (info.importers || [])) mask |= regionMask(imp, seen);
              for (const imp of (info.dynamicImporters || [])) mask |= regionMask(imp, seen);
              seen.delete(modId);
              return mask;
            };
            const m = regionMask(id);
            if (m === 1) return 'landmarks-central';
            if (m === 2) return 'landmarks-west';
            if (m === 4) return 'landmarks-south';
            if (m === 6) return 'landmarks-shared-ws';
            if (m === 3) return 'landmarks-shared-cw';
            if (m === 5) return 'landmarks-shared-cs';
            if (id.includes('/src/world/landmarks/')) return 'landmarks-core';
          }
          if (id.includes('/src/world/')) return 'city-world';
          if (id.includes('/src/sim/')) return 'city-sim';
          if (id.includes('/src/post/') || id.includes('/src/atmosphere/')) return 'city-atmosphere';
          return undefined;
        },
      },
    },
  },
});

/**
 * Pure, fixture-testable static engine-safety & determinism invariant checks.
 * Imported by both `scripts/audit-invariants.mjs` and `tests/audit-self.test.mjs`
 * so every rule is proven by negative/mutation tests to fail when violated.
 */

export function stripJsComments(src) {
  return String(src)
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:\\])\/\/.*$/gm, '$1');
}

/** Extract brace-matched body of a named function starting at `fnSignature` (e.g. `function tick(`). */
export function extractFunctionBody(src, fnSignature) {
  const clean = stripJsComments(src);
  const idx = clean.indexOf(fnSignature);
  if (idx < 0) return null;
  const open = clean.indexOf('{', idx);
  if (open < 0) return null;
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  let escaped = false;
  for (let i = open; i < clean.length; i++) {
    const ch = clean[i];
    if (escaped) { escaped = false; continue; }
    if (ch === '\\' && (inSingle || inDouble || inTemplate)) { escaped = true; continue; }
    if (!inDouble && !inTemplate && ch === "'") { inSingle = !inSingle; continue; }
    if (!inSingle && !inTemplate && ch === '"') { inDouble = !inDouble; continue; }
    if (!inSingle && !inDouble && ch === '`') { inTemplate = !inTemplate; continue; }
    if (inSingle || inDouble || inTemplate) continue;
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return clean.slice(open, i + 1);
    }
  }
  return clean.slice(open);
}

/** Rule 1: Every file calling `createObjectURL` must also call `revokeObjectURL`. */
export function checkObjectUrlLeaks(fileMap) {
  const findings = [];
  for (const [file, src] of Object.entries(fileMap)) {
    const clean = stripJsComments(src);
    if (/\bcreateObjectURL\s*\(/.test(clean) && !/\brevokeObjectURL\s*\(/.test(clean)) {
      findings.push(`[LEAK] ${file}: calls URL.createObjectURL without URL.revokeObjectURL`);
    }
  }
  return findings;
}

/** Rule 2: Temporary render/scene/camera state mutators must restore state inside `try { ... } finally { ... }`. */
export function checkTryFinallyGuard(source, fnSignature, file) {
  const body = extractFunctionBody(source, fnSignature);
  if (!body) return [];
  if (!/\btry\s*\{[\s\S]*?\bfinally\s*\{/.test(body)) {
    return [`[STATE-GUARD] ${file}: ${fnSignature} mutates state without a try/finally restoration guard`];
  }
  return [];
}

/** Rule 3: Zero `.needsUpdate = true` material/shader stalls inside `frame-loop.js` `tick()`. */
export function checkTickMaterialUpdates(frameLoopSource, file = 'src/loop/frame-loop.js') {
  const body = extractFunctionBody(frameLoopSource, 'function tick(');
  if (!body) return [];
  if (/\.needsUpdate\s*=\s*true\b/.test(body)) {
    return [`[SHADER-STALL] ${file}: tick() sets .needsUpdate = true mid-frame`];
  }
  return [];
}

/** Rule 4: Zero `Math.random()` inside deterministic world generation (`src/world/**`) or offline compilers (`scripts/**`). */
export function checkWorldDeterminism(fileMap) {
  const findings = [];
  for (const [file, src] of Object.entries(fileMap)) {
    const norm = file.replace(/\\/g, '/');
    if (!norm.startsWith('src/world/') && !norm.startsWith('scripts/')) continue;
    if (norm.endsWith('engine-invariants.mjs') || norm.endsWith('audit-invariants.mjs')) continue;
    const clean = stripJsComments(src);
    if (/\bMath\.random\s*\(/.test(clean)) {
      findings.push(`[DETERMINISM] ${file}: non-deterministic Math.random() inside world/compiler code (use ctx.mulberry or ctx.hj)`);
    }
  }
  return findings;
}

/** Rule 5: Zero per-frame THREE math object allocations inside hot loops (`stepTraffic`, `stepPeds`, `tick`). */
export function checkHotLoopAllocations(source, fnSignature, file) {
  const body = extractFunctionBody(source, fnSignature);
  if (!body) return [];
  const match = body.match(/\bnew\s+THREE\.(Vector2|Vector3|Vector4|Matrix3|Matrix4|Quaternion|Color|Box3)\s*\(/);
  if (match) {
    return [`[HOT-LOOP-ALLOC] ${file}: ${fnSignature} allocates '${match[0]}' per frame (hoist scratch object outside loop)`];
  }
  return [];
}

/** Rule 6: Compiled manifest JSON must parse cleanly and include `pbr` & `wind` keys. */
export function checkCompiledManifest(manifestText, file = 'public/compiled/manifest.json') {
  try {
    const m = JSON.parse(manifestText);
    if (!m || typeof m !== 'object' || !m.pbr || !m.wind) {
      return [`[COMPILED-ASSET] ${file} missing expected 'pbr' or 'wind' keys`];
    }
    return [];
  } catch (e) {
    return [`[COMPILED-ASSET] ${file} failed to parse: ${e.message}`];
  }
}

/** Rule 7: Bound unique literal shader `patch(mat, 'key')` variants to prevent WebGL program explosion. */
export function checkPatchKeyBudget(fileMap, maxUniqueKeys = 40) {
  const patchKeys = new Set();
  for (const src of Object.values(fileMap)) {
    const clean = stripJsComments(src);
    for (const m of clean.matchAll(/\bpatch\([^,]+,\s*['"]([^'"]+)['"]/g)) patchKeys.add(m[1]);
  }
  const findings = [];
  if (patchKeys.size > maxUniqueKeys) {
    findings.push(`[SHADER-BUDGET] Unique literal patch() keys (${patchKeys.size}) exceeds budget (${maxUniqueKeys}); share programs via uniforms`);
  }
  return { count: patchKeys.size, keys: patchKeys, findings };
}

const TEMP_SCREENSHOT_DIRS = /^(?:\.dev|tmp|scratch|\.playwright-mcp|playwright-report|test-results)\//i;
const BUILD_DIST_ASSETS_RE = /^\.dev\/(?:[^/]*dist[^/]*\/(?:logos\/|assets\/|favicon\.png$)|[^/]+\/(?:public\/|docs\/screenshots\/))/i;
const IMAGE_EXT_RE = /\.(?:png|jpe?g|webp|gif|bmp)$/i;

/**
 * Rule 8: Zero stray verification/test screenshots left behind in the workspace after testing.
 * Flags any image files at repo root (`foo.png`) or inside temp capture dirs (`.dev/`, `tmp/`,
 * `scratch/`, `.playwright-mcp/`, `playwright-report/`, `test-results/`). Curated assets in
 * `docs/screenshots/`, `public/`, copied dist bundles (`.dev/e2e-dist/`), and baseline repo
 * snapshots (`.dev/<snap>/public/` & `.dev/<snap>/docs/screenshots/`) are ignored.
 */
export function checkNoStrayTestScreenshots(relPaths) {
  const stray = [];
  for (const raw of (relPaths || [])) {
    const norm = String(raw).replace(/\\/g, '/').replace(/^\.\//, '');
    if (!IMAGE_EXT_RE.test(norm) || BUILD_DIST_ASSETS_RE.test(norm)) continue;
    const isRootImage = !norm.includes('/');
    if (isRootImage || TEMP_SCREENSHOT_DIRS.test(norm)) {
      stray.push(norm);
    }
  }
  if (!stray.length) return [];
  const preview = stray.slice(0, 8).join(', ') + (stray.length > 8 ? ` (+${stray.length - 8} more)` : '');
  return [`[CLEAN-TEST-SCREENSHOTS] Found ${stray.length} leftover test screenshot(s) in workspace; delete after testing: ${preview}`];
}

/**
 * Rule 9: Permanent Asset Identity, Caching & Bandwidth Invariants.
 * Prevents regression back to deployment-wide cache-busting, uncached binaries,
 * stale `"7"` parcel cache tags, or eager preloading of deferred regional/disaster bundles.
 */
export function checkAssetBandwidthInvariants({
  vercelJson = '',
  viteConfig = '',
  compileParcels = '',
  parcelLoader = '',
  compiledLoader = '',
  distIndexHtml = '',
} = {}) {
  const findings = [];

  if (vercelJson) {
    try {
      const cfg = JSON.parse(vercelJson);
      const headers = Array.isArray(cfg.headers) ? cfg.headers : [];
      const headerMap = new Map();
      for (const rule of headers) {
        const cc = (rule.headers || []).find(h => /^cache-control$/i.test(h.key))?.value || '';
        const ct = (rule.headers || []).find(h => /^content-type$/i.test(h.key))?.value || '';
        headerMap.set(rule.source, { cc, ct });
      }
      const hasImmutableAssets = [...headerMap.entries()].some(([src, v]) => src.includes('/assets/') && /immutable/i.test(v.cc) && /max-age=31536000/.test(v.cc));
      if (!hasImmutableAssets) {
        findings.push('[ASSET-CACHE] vercel.json missing `public, max-age=31536000, immutable` rule for `/assets/*`');
      }
      const hasImmutableStaticGz = [...headerMap.entries()].some(([src, v]) => src.includes('/assets/static/') && src.includes('gz') && /immutable/i.test(v.cc));
      if (!hasImmutableStaticGz) {
        findings.push('[ASSET-CACHE] vercel.json missing immutable binary rule for `/assets/static/(.*)\\.gz`');
      }
      for (const mutablePath of ['/index.html', '/asset-manifest.json', '/sw.js']) {
        const matched = [...headerMap.entries()].find(([src]) => src === mutablePath || (mutablePath === '/index.html' && src === '/'));
        if (!matched || !/no-cache/i.test(matched[1].cc)) {
          findings.push(`[ASSET-CACHE] vercel.json missing \`Cache-Control: no-cache\` for mutable entrypoint ${mutablePath}`);
        }
        if (matched && /immutable/i.test(matched[1].cc)) {
          findings.push(`[ASSET-CACHE] vercel.json MUST NOT mark mutable entrypoint ${mutablePath} as immutable`);
        }
      }
    } catch (e) {
      findings.push(`[ASSET-CACHE] vercel.json failed to parse: ${e.message}`);
    }
  }

  if (viteConfig) {
    const clean = stripJsComments(viteConfig);
    if (/\b__WORLD_REVISION__\b/.test(clean)) {
      findings.push('[ASSET-CACHE] vite.config.js defines __WORLD_REVISION__ (couples immutable JS hashes to data rebuilds)');
    }
  }

  if (compileParcels) {
    const clean = stripJsComments(compileParcels);
    if (/readdirSync\s*\([^)]*['"]src['"]/.test(clean)) {
      findings.push('[ASSET-CACHE] scripts/compile-parcels.mjs hashes full src/ tree (causes deployment-wide cache-bust cascade)');
    }
  }

  if (parcelLoader) {
    const clean = stripJsComments(parcelLoader);
    if (/meta\.generatedAt\s*\|\|\s*meta\.osmTimestamp\s*\|\|\s*meta\.version/.test(clean)) {
      findings.push('[ASSET-CACHE] src/world/buildings/parcel-loader.js uses stale constant versionTag fallback instead of per-asset content hash');
    }
  }

  if (compiledLoader) {
    const clean = stripJsComments(compiledLoader);
    if (/pruneAssetCache\s*\(\s*manifest\.sha256/.test(clean)) {
      findings.push('[ASSET-CACHE] src/core/compiled-loader.js prunes cache by monolithic manifest.sha256 instead of per-asset hashes');
    }
  }

  if (distIndexHtml) {
    for (const forbidden of ['landmarks-south', 'landmarks-west', 'rapier', 'world-b', 'asset-diagnostics']) {
      const re = new RegExp(`rel=["']modulepreload["'][^>]*\\/assets\\/${forbidden}-|\\/assets\\/${forbidden}-[^>]*rel=["']modulepreload["']`, 'i');
      if (re.test(distIndexHtml)) {
        findings.push(`[ASSET-BANDWIDTH] dist/index.html eagerly modulepreloads deferred chunk '${forbidden}' on Frame 1`);
      }
    }
  }

  return findings;
}

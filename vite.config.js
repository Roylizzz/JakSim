import fs from 'node:fs';
import path from 'node:path';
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
          const names = curSpecs.map(s => s.local.name === s.exported.name ? s.exported.name : `${s.local.name} as ${s.exported.name}`).join(', ');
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

export default defineConfig({
  define: {
    __WORLD_REVISION__: JSON.stringify(JSON.parse(fs.readFileSync('public/compiled/parcels-meta.json')).outputs['public/compiled/world.json.gz']),
  },
  base: '/',
  publicDir: 'public',
  plugins: [jaksimCurationSplitPlugin, jaksimBannerPlugin],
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
          if (id.includes('/src/world-b/')) return 'world-b';
          if (id.includes('/src/ui/arch-debug-tools.js')) return 'arch-debug';
          if (id.startsWith(CURATION_PREFIX)) return 'city-world';
          if (
            id.includes('/src/world/arch/') ||
            id.includes('/src/world/buildings/civic-taxonomy.js') ||
            id.includes('/src/world/landmarks/text-3d.js') ||
            id.includes('/src/world/tile-stream-manager.js') ||
            id.includes('/src/world/road-corridor-intel.js')
          ) return 'arch-kernel';
          /* Automatic graph-driven Stage-1 regional splitting: any landmark/streetscape file reachable ONLY from
             stage1-central, stage1-west, or stage1-south automatically stays out of Frame-1 boot `landmarks-core`! */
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

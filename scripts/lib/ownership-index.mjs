import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { parseAst } from 'vite';

/**
 * Static index of which module curates and builds each accepted building.
 * Read-only: it scans source text and the loaded OSM extract, and imports no world code.
 *
 * A building is "bespoke" when curation gives it `lm.kind === 'own'`, which makes the generic
 * generator in `osm-buildings.js` skip its shell. Some module must then build it, and that module
 * finds the record by ID, by exact name (`r.n === '...'`) or by a flag set with the rule (`r.lm.istWing`).
 */
const ID_RE = /\b(?:[wr]\d{6,}|syn_[a-z0-9_]+|ov_[0-9a-f]{10})\b/g;
const OVERTURE_ID = /^ov_[0-9a-f]{10}$/;
const KIND_RANK = { lookup: 0, name: 1, flag: 1, compare: 2, key: 3, list: 4 };
const EXTRACT_KIND = { b: 'building', p: 'building:part', r: 'road', l: 'rail', w: 'water', a: 'area' };
const QUOTED = `(['"])((?:\\\\.|(?!\\1).)*)\\1`;
const MAX_IDS_PER_NAME_PATTERN = 8; // a wider pattern classifies a building type; it does not pick a site
// These footprints deliberately have no separate shell registration. Point to a
// real parent lookup rather than exempting their IDs even if the builder goes away.
const station = 'src/world/streetscape/transit-decor.js';
const parentSites = new Map([
  ['w1319706063', ['w1319706062', 'src/world/landmarks/spbu-pertamina-sim.js', 'Shell Select is the rear store of the Kemanggisan station']],
  ['w748910293', ['w748910286', 'src/world/landmarks/banteng-wave1.js', 'Amphitheatre tiers are placed relative to the monument']],
  ['w1443046233', ['w507128671', station, 'Drop-off canopy follows the rotunda']],
  ['w493626823', ['w507128671', station, 'East entrance steps and forecourt belong to the station assembly']],
  ['w493626825', ['w507128671', station, 'Keep the station corridor under the Jatibaru flyover open; no separate solid']],
  ['w636067313', ['w507128671', station, 'South concourse uses the station track frame']],
]);

function walk(root, dir, ext, out = []) {
  for (const name of fs.readdirSync(path.join(root, dir)).sort()) {
    const rel = `${dir}/${name}`;
    if (fs.statSync(path.join(root, rel)).isDirectory()) walk(root, rel, ext, out);
    else if (name.endsWith(ext)) out.push(rel);
  }
  return out;
}

/** Blank out comments so an ID mentioned in prose is not read as code. Strings stay: IDs live in them. */
export function stripComments(text) {
  const out = [];
  let block = false, template = false;
  for (const line of text.split('\n')) {
    let code = '', quote = '';
    for (let i = 0; i < line.length; i++) {
      const c = line[i], d = line[i + 1];
      if (block) { if (c === '*' && d === '/') { block = false; i++; code += '  '; } else code += ' '; continue; }
      if (quote || template) {
        code += c;
        if (c === '\\' && d !== undefined) { code += d; i++; }
        else if (quote ? c === quote : c === '`') { quote = ''; template = false; }
        continue;
      }
      if (c === '/' && d === '/') { code += ' '.repeat(line.length - i); break; }
      if (c === '/' && d === '*') { block = true; i++; code += '  '; continue; }
      if (c === "'" || c === '"') quote = c; else if (c === '`') template = true;
      code += c;
    }
    out.push(code);
  }
  return out;
}

const featureId = /^(?:[wr]\d{6,}|syn_[a-z0-9_]+)$/;
const keyName = key => key?.name ?? key?.value;
const siteBuilder = file => /^src\/world\/(?:landmarks|streetscape)\//.test(file);

function regCalleeName(callee) {
  if (callee?.type === 'Identifier' && /^(?:addDet|addPartDet)$/.test(callee.name)) return callee.name;
  if (callee?.type === 'MemberExpression' && !callee.computed && callee.property?.type === 'Identifier'
    && /^(?:addDet|addPartDet)$/.test(callee.property.name)) return callee.property.name;
  return null;
}
function unwrapFreeze(expr) {
  if (expr?.type === 'CallExpression' && expr.callee?.type === 'MemberExpression' && !expr.callee.computed
    && expr.callee.object?.name === 'Object' && expr.callee.property?.name === 'freeze') return expr.arguments[0];
  return expr;
}
function extractObjectKeysEntriesTarget(expr) {
  if (expr?.type === 'CallExpression' && expr.callee?.type === 'MemberExpression' && !expr.callee.computed
    && expr.callee.object?.name === 'Object' && (expr.callee.property?.name === 'keys' || expr.callee.property?.name === 'entries')
    && expr.arguments[0]?.type === 'Identifier') {
    return { method: expr.callee.property.name, tableName: expr.arguments[0].name };
  }
  return null;
}

function scanIds(file, text, codeLines, refs, data, modMap) {
  // Never turn a reference to a rejected gap-fill candidate into ownership.
  const accepts = id => featureId.test(id) || (OVERTURE_ID.test(id) && data.get(id)?.kind === 'building');
  if (!/\b(?:[wr]\d{6,}|syn_\w+|ov_[0-9a-f]{10})\b/.test(text) && !/\b(?:addDet|addPartDet)\s*\(/.test(text)) return;
  const mod = { consts: new Map(), tables: new Map(), derivedTables: [], keyIndexConsts: [], imports: [], dynamicCalls: [], tableLoops: [] };
  modMap.set(file, mod);
  const starts = [];
  let offset = 0;
  for (const [n, line] of text.split('\n').entries()) {
    starts.push(offset);
    offset += line.length + 1;
    for (const m of line.matchAll(ID_RE)) {
      if (accepts(m[0]) && !codeLines[n].startsWith(m[0], m.index)) refs.push({ id: m[0], file, line: n + 1, kind: 'comment', role: 'comment' });
    }
  }
  const lineOf = pos => {
    let lo = 0, hi = starts.length;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >>> 1;
      if (starts[mid] <= pos) lo = mid; else hi = mid;
    }
    return lo + 1;
  };
  // Resolve direct registrations in literal for-of tables, including tuple columns,
  // as well as Object.keys(TABLE) / Object.entries(TABLE) registration loops.
  const loopCalls = new WeakMap();
  const capturedLoopCalls = new WeakSet();
  function walkBodyCalls(n, fn) {
    if (!n || typeof n !== 'object') return;
    if (n.type === 'CallExpression') fn(n);
    for (const v of Object.values(n)) {
      if (Array.isArray(v)) { for (const c of v) if (c?.type) walkBodyCalls(c, fn); }
      else if (v?.type) walkBodyCalls(v, fn);
    }
  }
  function traceLoop(node) {
    const binding = node.left.declarations?.[0]?.id;
    if (!binding) return;
    if (node.right.type === 'ArrayExpression') {
      for (const stmt of (node.body.type === "BlockStatement" ? node.body.body : [node.body])) {
        const call = stmt.expression;
        const cname = call?.type === 'CallExpression' ? regCalleeName(call.callee) : null;
        if (!cname) continue;
        const arg = call.arguments[0];
        if (arg?.type !== 'Identifier') continue;
        const col = binding.type === 'ArrayPattern' ? binding.elements.findIndex(el => el?.name === arg.name) : -1;
        if (col < 0 && binding.name !== arg.name) continue;
        capturedLoopCalls.add(call);
        for (const row of node.right.elements) {
          const literal = col < 0 ? row : row?.elements?.[col];
          if (literal?.type !== 'Literal' || !accepts(literal.value)) continue;
          const calls = loopCalls.get(literal) ?? [];
          calls.push(cname); loopCalls.set(literal, calls);
        }
      }
      return;
    }
    const target = extractObjectKeysEntriesTarget(node.right);
    if (!target) return;
    const idVar = target.method === 'keys'
      ? (binding.type === 'Identifier' ? binding.name : null)
      : (binding.type === 'ArrayPattern' && binding.elements[0]?.type === 'Identifier' ? binding.elements[0].name : null);
    if (!idVar) return;
    walkBodyCalls(node.body, call => {
      const cname = regCalleeName(call.callee);
      if (cname && call.arguments[0]?.type === 'Identifier' && call.arguments[0].name === idVar) {
        capturedLoopCalls.add(call);
        mod.tableLoops.push({ calleeName: cname, tableName: target.tableName, line: lineOf(call.start) });
      }
    });
  }
  function visit(node, parent, table) {
    if (node.type === 'ImportDeclaration' && typeof node.source?.value === 'string' && node.source.value.startsWith('.')) {
      const cleanSpec = node.source.value.split('?')[0];
      const fromFile = path.posix.normalize(path.posix.join(path.posix.dirname(file), cleanSpec));
      for (const sp of node.specifiers ?? []) {
        if (sp.type === 'ImportSpecifier') {
          mod.imports.push({ local: sp.local.name, imported: sp.imported.name, fromFile });
        }
      }
    }
    if (node.type === 'ForOfStatement') traceLoop(node);
    if (node.type === 'VariableDeclarator') {
      table = node.id.name;
      if (node.id.type === 'Identifier' && node.init) {
        if (node.init.type === 'Literal' && typeof node.init.value === 'string' && accepts(node.init.value)) {
          mod.consts.set(node.id.name, node.init.value);
        } else {
          const init = unwrapFreeze(node.init);
          if (init?.type === 'ObjectExpression') {
            const entries = new Map();
            for (const prop of init.properties ?? []) {
              if (prop.type !== 'Property') continue;
              const k = keyName(prop.key);
              if (typeof k === 'string' && accepts(k)) {
                const props = new Set((prop.value?.properties ?? []).map(p => keyName(p.key)).filter(Boolean));
                entries.set(k, props);
              }
            }
            if (entries.size > 0) mod.tables.set(node.id.name, entries);
          } else if (init?.type === 'CallExpression' && init.callee?.type === 'MemberExpression'
            && !init.callee.computed && init.callee.object?.name === 'Object' && init.callee.property?.name === 'fromEntries') {
            const a0 = init.arguments[0];
            const direct = extractObjectKeysEntriesTarget(a0);
            if (direct?.method === 'entries') {
              mod.derivedTables.push({ name: node.id.name, src: direct.tableName, filterProp: null });
            } else if (a0?.type === 'CallExpression' && a0.callee?.type === 'MemberExpression'
              && a0.callee.property?.name === 'filter') {
              const srcTarget = extractObjectKeysEntriesTarget(a0.callee.object);
              if (srcTarget?.method === 'entries') {
                const fn = a0.arguments[0];
                let filterProp = null;
                if (fn?.type === 'ArrowFunctionExpression' && fn.body?.type === 'MemberExpression'
                  && !fn.body.computed && fn.body.property?.type === 'Identifier') {
                  filterProp = fn.body.property.name;
                }
                mod.derivedTables.push({ name: node.id.name, src: srcTarget.tableName, filterProp });
              }
            }
          } else if (node.init.type === 'MemberExpression' && node.init.computed
            && node.init.property?.type === 'Literal' && typeof node.init.property.value === 'number') {
            const kt = extractObjectKeysEntriesTarget(node.init.object);
            if (kt?.method === 'keys') {
              mod.keyIndexConsts.push({ name: node.id.name, table: kt.tableName, idx: node.init.property.value });
            }
          }
        }
      }
    }
    if (node.type === 'CallExpression' && !capturedLoopCalls.has(node)) {
      const cname = regCalleeName(node.callee);
      if (cname && node.arguments[0]?.type === 'Identifier') {
        mod.dynamicCalls.push({ calleeName: cname, argName: node.arguments[0].name, line: lineOf(node.start) });
      }
    }
    const key = parent?.type === 'Property' && parent.key === node;
    const id = node.type === 'Literal' ? node.value : key && node.name;
    if (typeof id === 'string' && accepts(id)) {
      const ref = { id, file, line: lineOf(node.start), table, role: 'use', kind: 'list', how: table ? `literal in ${table}` : 'literal' };
      let siteUse = parent.type === 'ArrayExpression' || (parent.type === 'Property' && keyName(parent.key) === 'id');
      if (key) {
        ref.kind = 'key'; ref.how = `key in ${table ?? 'object'}`;
        const fields = Object.fromEntries((parent.value.properties ?? []).map(p => [keyName(p.key), p.value?.value]));
        const name = fields.n ?? (table?.endsWith('_NAMES') ? parent.value.value : undefined);
        if (typeof name === 'string' || fields.own === true) {
          Object.assign(ref, { role: 'identity', name, type: fields.t, ownFlag: fields.own === true });
        } else siteUse = true;
      } else if (parent.type === 'CallExpression' && parent.arguments[0] === node) {
        const callee = text.slice(parent.callee.start, parent.callee.end);
        ref.kind = 'lookup'; ref.how = `${callee}(…)`;
        ref.registration = /^(?:(?:[\w$]+\.)?add(?:Part)?Det|build[A-Z]\w*)$/.test(callee);
        siteUse = ref.registration || /^(?:getB|getRec|getRecRing|findRec|BID\.get)$/.test(callee);
      } else if (parent.type === 'BinaryExpression') {
        ref.kind = 'compare'; ref.how = `${parent.operator} id`;
        siteUse = ['===', '=='].includes(parent.operator);
      }
      ref.siteUse = siteUse && !/skip|exclu/i.test(table ?? '');
      const calls = loopCalls.get(node);
      if (calls) {
        for (const call of calls) refs.push({ ...ref, kind: 'lookup', registration: true, siteUse: true, how: `${call}(…) via for-of` });
      } else refs.push(ref);
    }
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) { for (const child of value) if (child?.type) visit(child, node, table); }
      else if (value?.type) visit(value, node, table);
    }
  }
  visit(parseAst(text), null, undefined);
}

function loadExtract(root, acceptedRecords, includeCanonicalRoads) {
  const raw = JSON.parse(gunzipSync(fs.readFileSync(path.join(root, 'public/data/jakpus.json.gz'))));
  const data = new Map();
  function add(r,q) {
    if (!r.id || data.has(r.id)) return;
    const ring = r.r?.[0] ?? r.p ?? [];
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i + 1 < ring.length; i += 2) {
      x0 = Math.min(x0, ring[i]); x1 = Math.max(x1, ring[i]); z0 = Math.min(z0, ring[i + 1]); z1 = Math.max(z1, ring[i + 1]);
    }
    data.set(r.id, {
      kind: EXTRACT_KIND[r.k] ?? r.k, name: r.n, type: r.t,
      x: Math.round((x0 + x1) * q / 2), z: Math.round((z0 + z1) * q / 2),
      radius: Math.max(40, Math.ceil(Math.hypot(x1 - x0, z1 - z0) * q * 0.75)),
    });
  }
  for (const r of raw) add(r,raw[0].q);
  // The CLI traces streetscape code used by both maps. Some tunnel ways
  // and crossing metadata only exist in the canonical road network. Keep compiler inputs isolated.
  const canonical = path.join(root, 'public/data/jakpus-canonical.json.gz');
  if (includeCanonicalRoads && fs.existsSync(canonical)) {
    const records = JSON.parse(gunzipSync(fs.readFileSync(canonical)));
    for (const r of records) {
      if (r.k === 'r' && r.id && !data.has(r.id)) {
        add(r, records[0].q);
        data.get(r.id).canonicalOnly = true;
      } else if (r.k === 'xwMeta' && Array.isArray(r.d)) {
        for (const xw of r.d) if (xw?.id && !data.has(xw.id)) {
          data.set(xw.id, { kind: 'crossing', name: xw.n, type: 'crossing', x: 0, z: 0, radius: 40, canonicalOnly: true });
        }
      }
    }
  }
  // Compile callers pass the selected variant *after* road/water/compound
  // screening. Supplemental footprints absent from it must never be indexed.
  if (acceptedRecords?.length) for (const r of acceptedRecords) {
    if (r.k === 'b' && OVERTURE_ID.test(r.id)) add(r,acceptedRecords[0].q);
  }
  return data;
}

export function buildOwnershipIndex(root = process.cwd(), {acceptedRecords, includeCanonicalRoads = false} = {}) {
  const refs = [], own = new Map(), code = new Map(), modMap = new Map();
  const data = loadExtract(root, acceptedRecords, includeCanonicalRoads);
  const mark = (id, file, line, why) => { if (!own.has(id)) own.set(id, { file, line, why }); };
  const ownTables = new Map(), aliases = new Map(), nameRules = [], flagRules = [];

  for (const file of walk(root, 'src', '.js')) {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    const codeLines = stripComments(text), first = refs.length;
    code.set(file, codeLines);
    scanIds(file, text, codeLines, refs, data, modMap);
    for (let n = 0; n < codeLines.length; n++) {
      const line = codeLines[n];
      const alias = /\bconst\s+([\w$]+)\s*=\s*new\s+Set\(\s*Object\.keys\(\s*([\w$]+)\s*\)\s*\)/.exec(line);
      if (alias) aliases.set(alias[1], alias[2]);
      if (!/\bkind:\s*'own'/.test(line)) continue;
      const rule = { file, line: n + 1, flag: /\bkind:\s*'own'\s*,\s*([A-Za-z_$][\w$]*)\s*:\s*true\b/.exec(line)?.[1], ids: new Set() };
      for (const m of line.matchAll(/\b([\w$]+)\.has\(\s*[\w$.]+\.id\s*\)/g)) ownTables.set(m[1], rule);
      const byName = /\bre:\s*\/((?:\\.|[^/\\])+)\/([a-z]*)/.exec(line);
      if (byName) nameRules.push({ ...rule, re: new RegExp(byName[1], byName[2]) });
      for (let i = first; i < refs.length; i++) {
        const r = refs[i];
        if (r.line !== n + 1 || r.kind !== 'compare') continue;
        r.role = 'own-rule'; rule.ids.add(r.id); mark(r.id, file, r.line, 'inline rule');
      }
      if (rule.flag) flagRules.push(rule);
    }
  }
  // Resolve cross-module imports, derived tables (e.g. Object.fromEntries/filter), and Object.keys()[i] bindings.
  for (let pass = 0; pass < 2; pass++) {
    for (const [, mod] of modMap) {
      for (const imp of mod.imports) {
        const srcMod = modMap.get(imp.fromFile);
        if (!srcMod) continue;
        if (srcMod.consts.has(imp.imported)) mod.consts.set(imp.local, srcMod.consts.get(imp.imported));
        if (srcMod.tables.has(imp.imported)) mod.tables.set(imp.local, srcMod.tables.get(imp.imported));
      }
      for (const dt of mod.derivedTables) {
        const srcTbl = mod.tables.get(dt.src);
        if (!srcTbl) continue;
        const out = new Map();
        for (const [id, props] of srcTbl) {
          if (!dt.filterProp || props.has(dt.filterProp)) out.set(id, props);
        }
        mod.tables.set(dt.name, out);
      }
      for (const kc of mod.keyIndexConsts) {
        const srcTbl = mod.tables.get(kc.table);
        if (!srcTbl) continue;
        const keys = [...srcTbl.keys()];
        if (kc.idx >= 0 && kc.idx < keys.length) mod.consts.set(kc.name, keys[kc.idx]);
      }
    }
  }
  for (const [file, mod] of modMap) {
    if (!siteBuilder(file)) continue;
    for (const call of mod.dynamicCalls) {
      const id = mod.consts.get(call.argName);
      if (id) {
        refs.push({ id, file, line: call.line, role: 'use', kind: 'lookup', registration: true, siteUse: true, how: `${call.calleeName}(${call.argName})` });
      }
    }
    for (const loop of mod.tableLoops) {
      const tbl = mod.tables.get(loop.tableName);
      if (!tbl) continue;
      for (const id of tbl.keys()) {
        refs.push({ id, file, line: loop.line, role: 'use', kind: 'lookup', registration: true, siteUse: true, how: `${loop.calleeName}(…) via ${loop.tableName}` });
      }
    }
  }
  for (const [set, rule] of [...ownTables]) if (aliases.has(set)) ownTables.set(aliases.get(set), rule);
  for (const r of refs) {
    if (r.role === 'identity' && r.ownFlag) mark(r.id, r.file, r.line, `own: true in ${r.table ?? 'table'}`);
    const rule = r.role !== 'comment' && ownTables.get(r.table);
    if (!rule) continue;
    if (r.role === 'use') r.role = 'own-rule';
    rule.ids.add(r.id); mark(r.id, rule.file, rule.line, `member of ${r.table}`);
  }

  // The name a builder sees at runtime: curation overwrites the OSM name.
  const nameOf = new Map();
  for (const [id, rec] of data) if (rec.name && rec.kind.startsWith('building')) nameOf.set(id, rec.name);
  for (const r of refs) if (r.role === 'identity' && r.name) nameOf.set(r.id, r.name);
  const idsByName = new Map();
  for (const [id, name] of nameOf) (idsByName.get(name) ?? idsByName.set(name, []).get(name)).push(id);
  for (const [id, rec] of data) {
    const rule = rec.name && rec.kind === 'building' && nameRules.find(l => l.re.test(rec.name));
    if (rule) mark(id, rule.file, rule.line, `name rule ${rule.re}`);
  }

  const use = (ids, file, n, kind, how) => { for (const id of ids ?? []) refs.push({ id, file, line: n + 1, kind, how, role: 'use' }); };
  for (const [file, codeLines] of code) codeLines.forEach((line, n) => {
    for (const m of line.matchAll(new RegExp(`\\.n\\s*===?\\s*${QUOTED}`, 'g'))) use(idsByName.get(m[2]), file, n, 'name', `n === '${m[2]}'`);
    for (const m of line.matchAll(/\/((?:\\.|[^/\\])+)\/([a-z]*)\.test\(\s*[\w$.?]+\.n\b/g)) {
      let re; try { re = new RegExp(m[1], m[2].replace(/[gy]/g, '')); } catch { continue; }
      const ids = [...nameOf].filter(([, name]) => re.test(name)).map(([id]) => id);
      if (ids.length <= MAX_IDS_PER_NAME_PATTERN) use(ids, file, n, 'name', `${re}.test(n)`);
    }
    for (const rule of flagRules) {
      if ((rule.file !== file || rule.line !== n + 1) && new RegExp(`\\blm\\??\\.${rule.flag}\\b`).test(line)) use(rule.ids, file, n, 'flag', `lm.${rule.flag}`);
    }
  });

  const tests = walk(root, 'tests', '.mjs').map(file => {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    return { file, ids: new Set(text.match(ID_RE) ?? []), imports: [...text.matchAll(/from\s+['"]\.\.\/(src\/[^'"]+)['"]/g)].map(m => m[1]) };
  });
  const byId = new Map();
  for (const r of refs) (byId.get(r.id) ?? byId.set(r.id, []).get(r.id)).push(r);
  return { byId, own, data, tests, nameOf, files: [...code.keys()] };
}

/** Everything known about one building, strongest evidence first. */
export function describeBuilding(index, id) {
  const refs = index.byId.get(id) ?? [];
  const uses = refs.filter(r => r.role === 'use').sort((a, b) => KIND_RANK[a.kind] - KIND_RANK[b.kind]);
  // A lookup or site config is a lead, not proof that geometry was emitted.
  // Unrelated traffic lookups, comments and generator exclusion lists are not leads.
  const candidates = uses.filter(r => siteBuilder(r.file) && (r.siteUse || r.kind === 'name' || r.kind === 'flag'));
  const indirect = parentSites.get(id);
  const parentRef = indirect && index.data.has(indirect[0]) && index.byId.get(indirect[0])?.find(r =>
    r.file === indirect[1] && r.role === 'use' && r.siteUse);
  const files = new Set([...uses.map(r => r.file), ...refs.filter(r => r.role === 'identity').map(r => r.file)]);
  if (parentRef) files.add(parentRef.file);
  return {
    id, name: index.nameOf.get(id), data: index.data.get(id), own: index.own.get(id),
    identity: refs.filter(r => r.role === 'identity'),
    type: refs.findLast(r => r.role === 'identity' && r.type)?.type ?? index.data.get(id)?.type,
    uses, candidates, registrations: candidates.filter(r => r.registration), comments: refs.filter(r => r.role === 'comment'),
    parent: parentRef && { ...parentRef, how: `${parentRef.id}: ${indirect[2]}` },
    tests: index.tests.filter(t => t.ids.has(id) || t.imports.some(f => files.has(f))).map(t => t.file),
  };
}

/** Structural gaps to know about before trusting a search by ID. */
export function findOwnershipGaps(index) {
  const gaps = { ownWithoutBuilder: [], sharedBuilders: [], notInExtract: [], duplicateIdentity: [] };
  for (const id of [...new Set([...index.byId.keys(), ...index.own.keys()])].sort()) {
    const d = describeBuilding(index, id);
    if (d.own && !d.parent && !d.candidates.length) gaps.ownWithoutBuilder.push(d);
    if (d.own && d.registrations.length + (d.parent ? 1 : 0) > 1) gaps.sharedBuilders.push(d);
    if (!d.data && !id.startsWith('syn_') && (d.identity.length || d.uses.length)) gaps.notInExtract.push(d);
    if (d.identity.length > 1) gaps.duplicateIdentity.push(d);
  }
  return gaps;
}

/**
 * Static World Surface Integrity & Banned-Hack Gate across `src/world/**`.
 * Enforces zero slope-scaled `polygonOffsetFactor !== 0`, zero world `depthTest: false`,
 * and zero blanket `allowCoplanar: true` without an explicit `coplanarContract`.
 */
export function auditSurfaceIntegritySource(root = process.cwd()) {
  const violations = [];
  const worldFiles = walk(root, 'src/world', '.js');
  for (const file of worldFiles) {
    const raw = fs.readFileSync(path.join(root, file), 'utf8');
    const lines = stripComments(raw);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const slopeMatch = /\bpolygonOffsetFactor\s*[:=]\s*(-?[1-9]\d*(?:\.\d+)?|-?0\.\d*[1-9]\d*)/.exec(line);
      if (slopeMatch) {
        violations.push({
          code: 'BANNED_SLOPE_POLYGON_OFFSET',
          file,
          line: i + 1,
          detail: `polygonOffsetFactor=${slopeMatch[1]} (must be 0; slope-scaled factor causes grazing-angle depth inversion)`,
        });
      }
      if (/\bdepthTest\s*:\s*false\b/.test(line)) {
        violations.push({
          code: 'BANNED_DEPTH_TEST_DISABLED',
          file,
          line: i + 1,
          detail: 'depthTest: false is banned on world geometry',
        });
      }
      if (/\ballowCoplanar\s*:\s*true\b/.test(line) && !/\bcoplanarContract\b/.test(line)) {
        const ctxWindow = lines.slice(Math.max(0, i - 2), Math.min(lines.length, i + 3)).join(' ');
        if (!/\bcoplanarContract\b/.test(ctxWindow)) {
          violations.push({
            code: 'UNCONTRACTED_COPLANAR_EXEMPTION',
            file,
            line: i + 1,
            detail: 'blanket allowCoplanar: true without explicit coplanarContract is banned',
          });
        }
      }
    }
  }
  return { ok: violations.length === 0, scannedFiles: worldFiles.length, violations };
}

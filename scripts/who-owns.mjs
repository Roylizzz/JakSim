#!/usr/bin/env node
import { buildOwnershipIndex, describeBuilding, findOwnershipGaps } from './lib/ownership-index.mjs';

const USAGE = `Which module curates and builds an OSM building? Run this before editing one.

  node scripts/who-owns.mjs <osm-id>          e.g. w494108449
  node scripts/who-owns.mjs <name words>      e.g. erha central
  node scripts/who-owns.mjs --module <file>   buildings a module curates or builds
  node scripts/who-owns.mjs --gaps            untraced sites, competing registrations and curation gaps
`;
const at = refs => {
  const byFile = new Map();
  for (const r of refs) (byFile.get(r.file) ?? byFile.set(r.file, []).get(r.file)).push(r);
  return [...byFile].map(([file, rs]) => `${file}:${[...new Set(rs.map(r => r.line))].slice(0, 6).join(',')}  ${[...new Set(rs.map(r => r.how ?? r.table))].filter(Boolean).slice(0, 3).join(', ')}`.trimEnd());
};
const row = (label, lines) => lines.forEach((line, i) => console.log(`  ${(i ? '' : label).padEnd(10)}${line}`));
const shell = d => d.own ? 'bespoke' : d.data && !d.data.kind.startsWith('building') ? d.data.kind : 'generic';
const short = d => `${d.id.padEnd(12)} ${shell(d).padEnd(7)}  ${d.name ?? d.data?.name ?? '(unnamed)'}`;

function print(d) {
  console.log(`${d.id}  ${d.name ?? d.data?.name ?? '(unnamed)'}${d.type ? `  [${d.type}]` : ''}`);
  const x = d.data;
  row('extract', [!x ? (d.id.startsWith('syn_') ? 'synthetic record created in code, not an OSM feature' : 'NOT in public/data/jakpus.json.gz: lookups for this ID find nothing')
    : `${x.kind}${x.name ? ` "${x.name}"` : ''}, centre x=${x.x} z=${x.z}${x.canonicalOnly ? " (canonical map only)" : ""}`]);
  if (d.identity.length) row('identity', at(d.identity));
  if (d.identity.length > 1) row('', ['more than one row sets name, height or type: check which one the generator reads last']);
  if (d.own) row('shell', [`bespoke: the generic generator skips it (${d.own.why}, ${d.own.file}:${d.own.line})`]);
  else if (!x || x.kind.startsWith('building')) row('shell', ['generic: extruded by src/world/buildings/osm-buildings.js; references below adjust or add to it']);
  row('registers', at(d.registrations));
  if (d.parent) row('parent', at([d.parent]));
  row('site refs', at(d.candidates.filter(r => !r.registration)));
  row('also in', at(d.uses.filter(r => !d.candidates.includes(r))));
  if (d.own && !d.parent && !d.candidates.length) row('builder', ['UNTRACED: no site builder reference found. Check the district before adding another shell.']);
  if (d.comments.length) row('comments', at(d.comments));
  row('tests', d.tests.length ? d.tests : ['none mention this ID or import a module listed above']);
  if (x) row('inspect', [`window.__inspectTarget(${x.x}, ${x.z}, ${x.radius}, 'obliqueNE')`]);
}

const args = process.argv.slice(2);
if (!args.length || args[0] === '--help' || args[0] === '-h') { console.log(USAGE); process.exit(args.length ? 0 : 1); }
const index = buildOwnershipIndex(process.cwd(), { includeCanonicalRoads: true });

if (args[0] === '--gaps') {
  const gaps = findOwnershipGaps(index);
  console.log(`Bespoke (generator skips the shell): ${index.own.size} buildings.\n`);
  console.log(`${gaps.ownWithoutBuilder.length} bespoke without a site reference or documented parent:`);
  for (const d of gaps.ownWithoutBuilder) console.log(`  ${short(d)}  <- ${d.own.file}:${d.own.line}`);
  console.log(`\n${gaps.sharedBuilders.length} bespoke with multiple builder registrations (check which emits the shell):`);
  for (const d of gaps.sharedBuilders) console.log(`  ${short(d)}\n${at([...d.registrations, ...(d.parent ? [d.parent] : [])]).map(l => `      ${l}`).join('\n')}`);
  console.log(`\n${gaps.notInExtract.length} referenced in code but absent from the loaded extract (the lookup silently finds nothing):`);
  for (const d of gaps.notInExtract) console.log(`  ${short(d)}  <- ${at([...d.identity, ...d.uses])[0]}`);
  console.log(`\n${gaps.duplicateIdentity.length} with more than one identity row (the row read last wins):`);
  for (const d of gaps.duplicateIdentity) console.log(`  ${short(d)}\n${at(d.identity).map(l => `      ${l}`).join('\n')}`);
} else if (args[0] === '--module') {
  const file = index.files.find(f => f === args[1]) ?? index.files.find(f => args[1] && f.endsWith(args[1]));
  if (!file) { console.error(`No source file matches "${args[1] ?? ''}".`); process.exit(1); }
  const rows = [...index.byId].map(([id, all]) => {
    const d = describeBuilding(index, id), refs = all.filter(r => r.file === file && r.role !== 'comment');
    if (d.parent?.file === file) refs.push(d.parent);
    return [d, refs];
  }).filter(([, refs]) => refs.length);
  console.log(`${file}: ${rows.length} records referenced in code\n`);
  for (const [d, refs] of rows.sort((a, b) => a[1][0].line - b[1][0].line)) {
    const roles = [refs.some(r => r.role === 'identity') && 'curates', refs.some(r => r.registration) && 'registers', d.parent?.file === file && 'parent site', refs.some(r => r.role === 'use' && !r.registration && r !== d.parent) && 'references'].filter(Boolean).join('+');
    console.log(`  ${short(d)}  ${roles}  :${[...new Set(refs.map(r => r.line))].slice(0, 5).join(',')}`);
  }
} else {
  const query = args.join(' ');
  let ids = index.byId.has(query) || index.data.has(query) ? [query] : [];
  if (!ids.length) {
    // Match whole-word prefixes, so "erha" finds ERHA Central and not Restoran Sederhana.
    const words = query.split(/\s+/).map(w => new RegExp(`(?:^|[^\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'iu'));
    ids = [...index.nameOf].filter(([, name]) => words.every(w => w.test(name))).map(([id]) => id);
  }
  if (!ids.length) { console.error(`No building with ID or name matching "${query}" in the code or the loaded extract.`); process.exit(1); }
  if (ids.length === 1) print(describeBuilding(index, ids[0]));
  else {
    console.log(`${ids.length} buildings match "${query}". Pass an ID for details:\n`);
    for (const id of ids.slice(0, 40)) console.log(`  ${short(describeBuilding(index, id))}`);
    if (ids.length > 40) console.log(`  … ${ids.length - 40} more`);
  }
}

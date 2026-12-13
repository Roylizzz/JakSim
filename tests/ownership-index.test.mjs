import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { buildOwnershipIndex, describeBuilding, findOwnershipGaps } from '../scripts/lib/ownership-index.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const landmark = name => `src/world/landmarks/${name}.js`;
const kebon = landmark('kebon-sirih-hotels');
const showcase = landmark('thamrin-cfd-showcase');
const thamrin = landmark('thamrin-corridor');
const hotelOwners = {
  w121706082: showcase, w317753794: kebon, w380531360: thamrin, w120827522: kebon,
};

// All previous multi-builder exceptions (including RSAB Harapan Kita) have been resolved.
const knownRegistrations = {};

function violations(gaps) {
  const findings = [];
  const report = (d, issue, refs) => findings.push(
    `${issue}: ${d.id} at ${refs.map(r => `${r.file}:${r.line}`).join(', ')}; run node scripts/who-owns.mjs ${d.id}`);
  for (const d of gaps.ownWithoutBuilder) report(d, 'Untraced bespoke shell', [d.own]);
  for (const d of gaps.notInExtract) if (d.own) report(d, 'Missing bespoke footprint', [d.own]);
  function checkKnown(d, refs, key, known, issue) {
    const files = refs.map(key).sort();
    const allowed = known[d.id] ?? [];
    if (allowed.length !== files.length || [...allowed].sort().some((v, i) => v !== files[i])) report(d, issue, refs);
  }
  for (const d of gaps.sharedBuilders) {
    checkKnown(d, d.parent ? [...d.registrations, d.parent] : d.registrations, r => r.file, knownRegistrations, 'Multiple builder registrations');
  }
  for (const d of gaps.duplicateIdentity) {
    report(d, 'Multiple curation rows', d.identity);
  }
  return findings;
}

test('Repository bespoke ownership: traceable footprints, no new duplicate registrations or curation rows', () => {
  const index = buildOwnershipIndex(root);
  const gaps = findOwnershipGaps(index);
  for (const [id, file] of Object.entries(hotelOwners)) {
    const d = describeBuilding(index, id);
    assert.ok(d.own && d.data?.kind === 'building', id);
    assert.deepEqual(d.identity.map(r => r.file), [file], id);
    assert.deepEqual(d.registrations.map(r => r.file), [file], id);
  }
  assert.deepEqual(violations(gaps), []);
  const active = new Set(gaps.sharedBuilders.map(d => d.id));
  assert.deepEqual(Object.keys(knownRegistrations).filter(id => !active.has(id)), [], 'Retire resolved exceptions');
});

function fixture(t, ids) {
  const dir = mkdtempSync(path.join(tmpdir(), 'jaksim-ownership-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const name of ['src/world/buildings', 'src/world/landmarks', 'public/data', 'tests']) mkdirSync(path.join(dir, name), { recursive: true });
  writeFileSync(path.join(dir, 'public/data/jakpus.json.gz'), gzipSync(JSON.stringify([
    { k: 'meta', q: 0.5 }, ...ids.map(id => ({ k: 'b', id, r: [[0, 0, 8, 0, 8, 8, 0, 8]] })),
  ])));
  return {
    dir,
    write: (file, text) => writeFileSync(path.join(dir, file), text),
    scan: () => violations(findOwnershipGaps(buildOwnershipIndex(dir))),
  };
}

test('Removing a registration, a second builder and duplicate curation are caught from source', t => {
  const id = 'w987654321';
  const { write, scan } = fixture(t, [id]);
  const curation = 'src/world/buildings/catalog.js';
  const row = `"${id}": {\n n: "Pilot shop",\n own: true,\n}`;
  write(curation, `export const SITES = {${row}};`);
  const builder = landmark('pilot');
  const register = `addDet(\n "${id}", drawShell);`;
  const noise = `// ${register.replaceAll('\n', ' ')}\nconst SKIP = ["${id}"]; console.log("Inspect ${id}");`;
  write(builder, noise + '\n' + register);
  assert.deepEqual(scan(), []);
  write(builder, noise);
  assert.match(scan().join('\n'), /Untraced bespoke shell: w987654321/);
  write(builder, register);
  write(landmark('another'), register);
  assert.match(scan().join('\n'), /Multiple builder registrations: w987654321/);
  write(landmark('another'), `getB("${id}");`); // Reading the footprint is not a second registration.
  assert.deepEqual(scan(), []);
  write(curation, `export const SITES = {${row}, ${row}};`);
  assert.match(scan().join('\n'), /Multiple curation rows: w987654321/);
});

test('A site built through its parent loses ownership when that parent lookup disappears', t => {
  const store = 'w1319706063', station = 'w1319706062';
  const { write, scan } = fixture(t, [store, station]);
  write('src/world/buildings/catalog.js', `const STORES = { ${store}: { own: true } };`);
  const builder = landmark('spbu-pertamina-sim');
  const register = `addDet('${station}', buildStation);`;
  write(builder, register);
  assert.deepEqual(scan(), []);
  write(builder, `${register}\naddDet('${store}', buildStore);`);
  assert.match(scan().join('\n'), /Multiple builder registrations: w1319706063/);
  write(builder, `// ${register}`);
  assert.match(scan().join('\n'), /Untraced bespoke shell: w1319706063/);
});


test('Accepted Overture shell ownership is indexed only in its fused dataset',t=>{
  const {dir,write}=fixture(t,[]);
  const ok='ov_0123456789', ghost='ov_1234567890', malformed='ov_0123456789c';
  const a='src/world/landmarks/museum.js';
  write(a,`
    export const REGISTERED = {
      ${ok}: {n:'Museum roof',own:true},
      ${ghost}: {n:'Rejected',own:true},
      ${malformed}: {n:'Malformed placeholder',own:true}
    };
    addDet('${ok}',buildRoof);
    addDet('${ghost}',buildUnused);
    addDet('${malformed}',buildUnused);
  `);
  assert.equal(buildOwnershipIndex(dir).own.has(ok),false);
  const ix=buildOwnershipIndex(dir,{acceptedRecords:[
    {k:'meta',q:0.25},
    ...[ok,malformed].map(id=>({k:'b', id, r:[[8,0,16,0,16,8,8,8]]})),
  ]});
  const d=describeBuilding(ix,ok);
  assert.equal(d.data.x,3,'use fused coordinate scale');
  assert.ok(d.own);
  assert.equal(d.registrations.length,1);
  assert.equal(d.registrations[0].file,a);
  assert.equal(ix.own.has(ghost),false);
  assert.equal(ix.own.has(malformed),false);
});

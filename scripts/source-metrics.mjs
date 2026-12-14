// node scripts/source-metrics.mjs [git-revision] [--graph]
import { parseAst } from 'rollup/parseAst';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const rev = process.argv.slice(2).find(arg => !arg.startsWith('-'));
const files = (rev
  ? execFileSync('git', ['ls-tree', '-r', '--name-only', rev, 'src'], { encoding: 'utf8' }).trim().split('\n')
  : readdirSync('src', { recursive: true }).map(f => join('src', f))
).filter(f => f.endsWith('.js')).sort();
const graph = new Map(), lines = new Set(), windows = new Set();
const summary = { modules: files.length, sourceLines: 0, nodes: 0, branches: 0, functions: 0, duplicateLines: 0, edges: 0 };
const branch = new Set(['IfStatement', 'ForStatement', 'ForOfStatement', 'ForInStatement', 'WhileStatement', 'DoWhileStatement', 'ConditionalExpression', 'LogicalExpression', 'CatchClause']);
for (const file of files) {
  const source = rev ? execFileSync('git', ['show', rev + ':' + file], { encoding:'utf8', maxBuffer: 8 << 20 }) : readFileSync(file,'utf8');
  const edges = { eager: new Set(), lazy: new Set() };
  graph.set(file, edges);
  function edge(kind, spec) {
    if (typeof spec !== 'string') throw Error('Computed import in ' + file);
    edges[kind].add(spec.startsWith('.') ? join(dirname(file), spec) : spec);
  }
  const rows = source.split('\n');
  const row = new Uint32Array(source.length + 1);
  let offset = 0;
  rows.forEach((line, i) => {
    row.fill(i, offset, offset + line.length + 1);
    offset += line.length + 1;
  });
  lines.clear();
  function visit(node) {
    if (!node?.type) return;
    const t = node.type;
    if (t !== 'Program') {
      lines.add(row[node.start]);
      lines.add(row[node.end - 1]);
    }
    summary.nodes++;
    if (branch.has(t) || (t === 'SwitchCase' && node.test)) summary.branches++;
    if (t.includes('Function')) summary.functions++;
    if (t === 'ImportExpression') edge('lazy', node.source.value);
    if ((t === 'ImportDeclaration' || t.startsWith('Export')) && node.source) edge('eager', node.source.value);
    if (t === 'NewExpression' && node.callee.name === 'URL' && node.arguments[1]?.object?.type === 'MetaProperty')
      edge('lazy', node.arguments[0].value);
    for (const child of Object.values(node)) {
      if (Array.isArray(child)) child.forEach(visit);
      else if (typeof child === 'object') visit(child);
    }
  }
  visit(parseAst(source));
  summary.sourceLines += lines.size;
  summary.edges += new Set([...edges.eager, ...edges.lazy]).size;
  const normalized = [...lines].sort((a,b) => a-b).map(i => rows[i].trim().replace(/\s+/g,' ')).filter(s => /\w/.test(s));
  let last = 0;
  for (let end = 8; end <= normalized.length; end++) {
    const key = normalized.slice(end-8, end).join('\n');
    if (windows.has(key)) {
      summary.duplicateLines += Math.min(8, end - last);
      last = end;
    } else windows.add(key);
  }
}
function closure(lazy) {
  const seen = new Set(['src/main.js']);
  for (const file of seen) {
    const e = graph.get(file);
    for (const spec of lazy ? [...e.eager, ...e.lazy] : e.eager) {
      const target = spec.split('?')[0];
      if (graph.has(target)) seen.add(target);
      else if (target.startsWith('src/') && target.endsWith('.js')) throw Error('Missing ' + spec);
    }
  }
  return seen;
}
const reachable = closure(true);
summary.static = closure(false).size;
summary.lazyOnly = reachable.size - summary.static;
summary.outside = files.filter(f => !reachable.has(f));
if (process.argv.includes('--graph')) summary.graph = Object.fromEntries(graph);
console.log(JSON.stringify(summary, (_, value) => value instanceof Set ? [...value] : value, 2));

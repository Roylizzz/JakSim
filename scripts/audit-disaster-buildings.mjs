// Exercise every compiled building footprint as the primary contact in
// isolation. This tests the picker and the structural solver, not GPU draws.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { buildOwnershipIndex } from './lib/ownership-index.mjs';
import { createAnalyticalPicker } from '../src/core/analytical-picker.js';
import { contact, solve } from '../src/disaster/fracture-support.js';
import { peakPressure } from '../src/disaster/energy.js';
import { PROFILES } from '../src/disaster/meteor.js';

const { own } = await buildOwnershipIndex();
const suffix = process.argv.includes('--canonical') ? '-canonical' : '';
const raw = JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz', import.meta.url))));
const { q } = raw[0];
const FT = raw.filter(r => r.k === 'b').map(rec => ({
  kind:'b', rec: own.has(rec.id) ? { ...rec, bespoke:true } : rec, top:rec.h + 4,
}));
const picker = createAnalyticalPicker({ FT, pts2(a) {
  const points = [];
  for (let i=0;i<a.length;i+=2) points.push([q*a[i],q*a[i+1]]);
  return points;
} });
const seen = new Set(), failed = [], counts = {};
const sim = { pressure:peakPressure, query:() => [] };
let extent = 0;
for (const {rec} of FT) for (const n of rec.r[0]) extent = Math.max(extent,Math.abs(q*n));
picker.buildingsInBox(-extent,-extent,extent,extent,-Infinity, entity => {
  seen.add(entity.fid);
  const family = entity.rec.bespoke ? 'custom' : 'generic';
  const west = entity.rings[0].reduce((a,b) => a[0] < b[0] ? a : b);
  for (const [size,profile] of Object.entries(PROFILES)) {
    const e = { ...profile, x:entity.x, z:entity.z, y:entity.y1, fid:entity.fid, seed:42, vx:65, vy:-340, vz:0, strength:1 };
    const hit = contact(entity,e);
    const result = hit && solve(sim,e,hit);
    const stats = counts[family+' direct '+size] ??= [0,0,0,0,0];
    stats[result?.state ?? 0]++;
    // Isolate lateral overpressure at one third of the reach, with no
    // intervening buildings. Outside the reach no contact should be queued.
    const flank = { ...e, fid:-1, x:west[0]-profile.reach/3, z:west[1], y:0, energy:undefined };
    const edge = contact(entity,flank);
    const side = edge && solve(sim,flank,edge);
    const lateral = counts[family+' lateral '+size] ??= [0,0,0,0,0];
    lateral[side?.state ?? 0]++;
    if (!side || !Number.isFinite(side.cutY) || contact(entity,{ ...flank,x:west[0]-profile.reach-1 })) failed.push(entity.id);
    if (!result || !Number.isFinite(result.cutY + result.demand) || result.cutY > entity.y1) failed.push(entity.id);
  }
});
console.log({ buildings:FT.length, indexed:seen.size, counts, failures:failed.length, examples:failed.slice(0,8) });
if (failed.length || FT.length !== seen.size || !seen.size) process.exitCode = 1;

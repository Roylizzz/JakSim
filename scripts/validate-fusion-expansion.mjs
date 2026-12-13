#!/usr/bin/env node
import fs from 'node:fs';
import zlib from 'node:zlib';
import { intersection } from 'martinez-polygon-clipping';

const raw=JSON.parse(zlib.gunzipSync(fs.readFileSync('public/data/jakpus-expanded.json.gz')));
const cov=JSON.parse(fs.readFileSync('.dev/expansion-coverage.json'));
const meta=raw[0];
if(JSON.stringify(meta.slab)!=='[-4450,-1985,2520,7150]')throw Error('bad slab');
const ids=new Set;
let dup=[];
for(const r of raw)if(r.id&&(ids.has(r.id)?dup.push(r.id):ids.add(r.id)));
if(dup.length)throw Error('duplicate ids '+dup.slice(0,5));
const buildings=raw.filter(r=>r.k==='b'&&r.r?.[0]);
const east=buildings.filter(r=>r.r[0].some((x,i)=>!(i%2)&&x*.5>=1185));
console.log('[validate]',{records:raw.length,buildings:buildings.length,eastBuildings:east.length,seam:cov.seam,anchors:cov.anchors});
for(const id of ['w176433009','w208651820'])if(!raw.find(r=>r.id===id))throw Error('missing anchor '+id);
const rings=b=>Array.from({length:b.r[0].length/2},(_,i)=>[b.r[0][2*i]*.5,b.r[0][2*i+1]*.5]);
for(const id of ['w176433009','w208651820']){
 const row=raw.find(r=>r.id===id),ok=row&&rings(row).every(([x,z])=>x>=1185&&x<=2520&&z>=1260&&z<=5040);
 if(!ok)throw Error('anchor out of bounds');
}
if(!cov.seam.roadEnds)throw Error('no road seam continuity evidence');

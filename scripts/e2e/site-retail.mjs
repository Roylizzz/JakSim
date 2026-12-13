import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { intersection } from 'polyclip-ts';
import { chromium } from 'playwright';
import { serveStatic } from './lib/server.mjs';
import { bounds } from '../world-compiler/site-ownership.mjs';

const server=await serveStatic('dist');
const browser=await chromium.launch({channel:'chrome',headless:true,
  args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});
try {
  for (const variant of ['default','canonical']) {
    const suffix=variant==='canonical'?'-canonical':'';
    const world=JSON.parse(gunzipSync(readFileSync(`dist/compiled/world${suffix}.json.gz`)));
    const decode=flat=>Array.from({length:flat.length/2},(_,i)=>[flat[i*2],flat[i*2+1]]);
    const monas=world.find(r=>r.k==='a' && r.id==='w628537709').r.map(decode);
    const park=bounds(monas[0]);
    const protectedIds=[], excludedIds=[];
    for (const r of world) {
      if (r.k!=='b') continue;
      if (r.siteRole==='held' || r.siteRole==='roof-child') excludedIds.push(r.id);
      else if (r.siteRole) protectedIds.push(r.id);
      else {
        const b=bounds(decode(r.r[0]));
        if (b.x0<=park.x1 && b.x1>=park.x0 && b.z0<=park.z1 && b.z1>=park.z0 &&
            intersection(monas,r.r.map(decode)).length) protectedIds.push(r.id);
      }
    }
    const errors=[], assets=[];
    const page=await browser.newPage({viewport:{width:1100,height:720}});
    page.on('pageerror',err=>errors.push(err.message));
    page.on('console',msg=>{if (msg.type()==='error') errors.push(msg.text().slice(0,160));});
    page.on('response',res=>{
      const file=new URL(res.url()).pathname.split('/').pop();
      if (/^(world|parcels).*\.gz$/.test(file) && res.ok()) assets.push(file);
    });
    await page.goto(`${server.url}/?e2e=1&world=${variant}`,{waitUntil:'commit'});
    await page.waitForFunction(()=>window.__bootProfile?.hydratedMs,null,{timeout:300000});
    const protection=await page.evaluate(([protectedIds,excludedIds])=>{
      const protectedSet=new Set(protectedIds), excludedSet=new Set(excludedIds);
      const violations=[];
      let checked=0;
      for (const f of window.__dio.placeStreamer.ctx.FT) {
        if (f?.kind!=='b' || !f.rec) continue;
        const {id,typ}=f.rec;
        if (protectedSet.has(id)) checked++;
        if (excludedSet.has(id) || (protectedSet.has(id) && /^(rumah|kampung|villa)$/.test(typ))) violations.push(id);
      }
      return {checked,violations};
    },[protectedIds,excludedIds]);
    console.log(variant,protection.checked,'protected features',protection.violations.slice(0,10));
    assert.ok(protection.checked>0 && !protection.violations.length);
    await page.evaluate(()=>{
      const ctx=window.__dio.placeStreamer.ctx;
      window.rising=new Set();
      window.finished=new Set();
      window.replayed=new Set();
      const watch=()=>{
        const data=ctx.buildField?.data;
        if (data) for (let i=0;i<data.length;i++) {
          if (data[i]>0 && data[i]<255) window.rising.add(i);
          if (data[i]===255 && ctx.buildField.isRevealed(i)) window.finished.add(i);
          else if (window.finished.has(i)) window.replayed.add(i);
        }
        requestAnimationFrame(watch);
      };
      watch();
    });
    let parked=0, ridden=0;
    for (const [name,x,z,zoom,id,yaw=.6] of [
      ['monas',-50,-850,0.8],
      ['gambir',361,-769,4,'w201183532',1.75],
      ['cideng',-1812,-1132,19,'w492911535',1.44],
      ['plaza',-592,1060,6],
      ['benhil',-1537,3322,18,'w497059085',-.8],
      ['sentral',-1215,3741,5,'w120834555',-.65],
      ['festival',570,4114,5,'w125585295',-1.2],
      ['scbd',-1955,4551,3],
      ['birah',-1353,5721,18,'w433777415',-2.42],
      ['kyai-maja',-3800,6410,18,'w529396665',-1.5],
      ['blok-m',-2802,6487,16,'w539176976',1.4],
      ['grand',-725,1340,4,'w974882100'],
      ['return',-1812,-1132,19,'w492911535',1.44],
    ]) {
      await page.evaluate(([x,z,zoom,yaw])=>{
        window.__dio.placeStreamer.ctx.showTip(-1);
        window.__jaksimJump(x,z,zoom,yaw,0,11);
      },[x,z,zoom,yaw]);
      await page.waitForTimeout(4000);
      const stats=await page.evaluate(id=>{
        const d=window.__dio,c=d.placeStreamer.ctx;
        const fi=id ? c.FT.findIndex(f=>f?.rec?.id===id) : -1;
        if (fi>=0) c.showTip(fi);
        const motos={parked:0,ridden:0,wrongMesh:0};
        for (const [key,m] of Object.entries(c.VMESH)) {
          if (!key.startsWith('moto')) continue;
          for (let i=0;i<m.count;i++) {
            const parked=m.geometry.attributes.aBrake.array[i]===-1;
            if (parked !== (key==='motoParked')) motos.wrongMesh++;
            if (parked) motos.parked++; else motos.ridden++;
          }
        }
        return {fi,typ:c.FT[fi]?.rec?.typ,hud:fi<0?null:document.querySelector('#tip').textContent,
          motos,rises:window.rising.size,loopFaults:d.getResourceInventory().loopFaults,
          lost:d.renderer.getContext().isContextLost(),audit:window.__tenantAudit(),lots:window.__streetLots};
      },id);
      console.log(variant,name,JSON.stringify(stats));
      if (process.env.SITE_CAPTURE) {
        await page.waitForTimeout(450);
        await page.screenshot({path:`${process.env.SITE_CAPTURE}-${variant}-${name}.jpg`,quality:88});
      }
      assert.ok(!stats.lost && !stats.loopFaults && stats.audit.ok);
      assert.equal(stats.motos.wrongMesh,0);
      parked+=stats.motos.parked;
      ridden+=stats.motos.ridden;
      if (name==='birah') assert.match(stats.hud,/Indomaret/);
      if (name==='blok-m') {
        assert.match(stats.hud,/McDonald/i);
        assert.doesNotMatch(stats.hud,/Locator resmi/);
      }
      if (name==='cideng') {
        assert.match(stats.hud,/Locator resmi/);
        assert.doesNotMatch(stats.hud,/Deret ruko/);
        assert.ok(stats.audit.byProv.verified>0);
      }
      if (name==='grand') {
        assert.match(stats.hud,/Foodprint/);
        assert.match(stats.hud,/Tier fidelitasA/);
        assert.doesNotMatch(stats.hud,/kampung/);
      }
    }
    console.log(variant,{assets,errors});
    assert.ok(parked && ridden);
    assert.deepEqual(await page.evaluate(()=>[...window.replayed]),[]);
    for (const asset of [`world${suffix}.json.gz`,`parcels${suffix}.bin.gz`,`parcels-evidence${suffix}.bin.gz`])
      assert.ok(assets.includes(asset),asset);
    assert.ok(await page.evaluate(()=>window.rising.size>0));
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}

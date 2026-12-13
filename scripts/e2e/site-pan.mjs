import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import { serveStatic } from './lib/server.mjs';
import { FRONTAGES } from '../../src/world/buildings/site-frontage.js';

const [dist = 'dist', capture] = process.argv.slice(2);
const server = await serveStatic(dist);
const browser = await chromium.launch({ channel: 'chrome', headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const errors = new Set();
  page.on('pageerror', e => errors.add(e.message));
  page.on('console', e => { if (e.type() === 'error') errors.add(e.text().slice(0, 160)); });
  const motion = capture === 'motion';
  const bench = motion ? '&bench=motion&checkpan' : ['auto','soak_all'].includes(capture) ? `&prof&bench=${capture}` : '';
  const cohort = capture === 'cohorts';
  const control = process.argv.includes('control');
  const variant = process.argv.includes('canonical') ? '&world=canonical' : '';
  await page.goto(`${server.url}/?e2e=1${bench}${variant}${control?'&cohorts=0':''}`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__bootProfile?.hydratedMs, null, { timeout: 480000 });
  if (cohort) {
    await checkCohorts(page,control,variant);
  } else if (motion) {
    await page.waitForFunction(() => window.__benchReport?.panCheck, null, { timeout: 240000 });
    console.log(await page.evaluate(() => {
      const { scenarios, panCheck, draws } = window.__benchReport;
      return { times: Object.entries(scenarios).map(([k,v]) => [k,v.fps,v.p95Ms,v.loopFaults]),
        top: draws.slice(0,5), pixels: panCheck.samples.map(s => [s.phase,s.offset,s.mae,s.spikes]) };
    }));
  } else if (bench) {
    await page.waitForFunction(() => window.__benchReport, null, {timeout:480000});
    console.log(await page.evaluate(() => JSON.stringify(window.__benchReport.scenarios,
      (key,value) => ['topMeshes','topProgramKeys','rts','trisByKey','registry','topProf'].includes(key) ? undefined : value)));
  } else {
    if (capture !== 'sweep') await runSitePan(page);
    if (process.argv.includes('sweep')) await captureViews(page);
    if (process.argv.includes('verify')) await verifyWorld(page);
  }
  if (errors.size) throw new Error([...errors].join('\n'));
} finally {
  await browser.close();
  await server.close();
}

async function runSitePan(page) {
  const resident = id => page.waitForFunction(region =>
    window.__dio.worldStreamer.getRegionState(region) === 'resident', id, { timeout: 180000 });
  await page.evaluate(() => {
    window.__dio.setWxMode(1);
    window.__jaksimJump(-1955, 4551, 4.5, .785, 0, 14);
  });
  await resident('south_semanggi_scbd');
  await page.waitForTimeout(16000);
  if (capture) await page.screenshot({ path: capture, type: 'jpeg', quality: 94, timeout: 90000 });
  console.log(browser.version(), await page.evaluate(() => {
    const d = window.__dio, c = d.renderer.domElement;
    const anchors = d.WORLD_ANCHORS, parked = anchors.parkedVehicles ?? [];
    return { buffer: [c.width, c.height], msaa: d.CFG.msaa, taa: d.taa.enabled,
      sameAnchors: anchors === d.placeStreamer.ctx.WORLD_ANCHORS,
      parked: parked.length, parkedKeys: anchors.parkedKeys?.size ?? 0,
      scbdParked: parked.filter(p => p.x > -2400 && p.x < -1200 && p.z > 4100 && p.z < 5500).length,
      ...d.placeStreamer.stats() };
  }));
  for (const [x,z,region] of [[-1955,4551,'south_semanggi_scbd'],[-1718,-1727,'west_tomang_cideng']]) {
    await page.evaluate(([x, z]) => window.__jaksimJump(x, z, 4.5, .785, 0, 14), [x, z]);
    await resident(region);
    await page.waitForTimeout(6000);
    const passes = process.argv.includes('repeat') ? 2 : 1;
    for (let pass = 1; pass <= passes; pass++) {
      const report = await measurePan(page, x, z);
      console.log(JSON.stringify({ pass, ...report }));
      if (report.contextLost || report.loopFaults) process.exitCode = 1;
    }
  }
}

async function measurePan(page, x, z, dx=420, dz=115, arrivalYaw=null) {
  return page.evaluate(async ([x, z, dx, dz, arrivalYaw]) => {
      const d = window.__dio, s = d.placeStreamer, before = s.stats();
      const dt = [], cost = [], original = s.update;
      s.update = function (...args) {
        const t = performance.now();
        original.apply(this, args);
        cost.push(performance.now() - t);
      };
      const originalRender = d.composer.render;
      let done;
      d.composer.render = function (...args) {
        originalRender.apply(this, args);
        done(performance.now());
      };
      const frame = () => new Promise(resolve => { done = resolve; });
      const jumpAt = performance.now();
      if (arrivalYaw!==null) window.__jaksimJump(x,z,8,arrivalYaw,0,10);
      const start = await frame();
      let last = start;
      // Identical camera samples, including turns, regardless of display refresh.
      for (let i = 1; i <= 300; i++) {
        const a = 2 * Math.PI * i / 300;
        d.CAM.goal.x = d.CAM.cur.x = x + dx * Math.sin(a);
        d.CAM.goal.z = d.CAM.cur.z = z + dz * Math.sin(2 * a);
        const t = await frame();
        dt.push(t - last); last = t;
      }
      s.update = original;
      d.composer.render = originalRender;
      const stats = s.stats(), {render,memory,rtCount,totalRtMB,loopFaults} = d.getResourceInventory();
      const times = list => {
        list.sort((a,b) => a-b);
        return [.5, .95, .99, 1].map(q => +list[Math.min(list.length - 1, Math.floor(q * list.length))]?.toFixed(2));
      };
      return { x, z, fps: +(300000 / (last-start)).toFixed(2), frameMs: times(dt), streamerMs: times(cost),
        firstSubmitMs: arrivalYaw!==null ? +(start-jumpAt).toFixed(2) : undefined,
        submitted: dt.length, updates: cost.length, streamTotalMs: +cost.reduce((a,b)=>a+b,0).toFixed(2),
        render,memory,rtCount,totalRtMB,loopFaults,workers:s._packPool?.size ?? 0,
        over20: dt.filter(v => v > 20).length, over33: dt.filter(v => v > 33.34).length,
        builds: stats.builtCount - before.builtCount,
        drops: stats.staleDroppedCount - before.staleDroppedCount, mounted: stats.activeCells,
        heapMB: Math.round(performance.memory.usedJSHeapSize / 1048576), gpuMs: d.AQ.gpuMs,
        contextLost: d.renderer.getContext().isContextLost(), perf: JSON.parse(document.documentElement.dataset.perf || '{}') };
    }, [x,z,dx,dz,arrivalYaw]);
}

async function checkCohorts(page,control,variant) {
  const suffix=variant?'-canonical':'';
  const {mounts}=JSON.parse(readFileSync(`src/world/buildings/site-cohorts${suffix}.json`));
  const views=[[-2009,-1637,3.34],[-2399,2406,-.72],[-4278,677,2.85]];
  await page.addStyleTag({content:'.ui, #labels { visibility:hidden!important }'});
  console.log(browser.version(),suffix||'legacy',control?'control':'pilot',await page.evaluate(()=>{
    const d=window.__dio, c=d.renderer.domElement;
    d.setWxMode(1);
    return {buffer:[c.width,c.height],msaa:d.CFG.msaa,taa:d.taa.enabled};
  }));
  const sheet = await page.evaluateHandle(cols=>{
    const canvas=document.createElement('canvas');
    canvas.width=800*cols;
    canvas.height=1000;
    return canvas.getContext('2d');
  },views.length);
  for (const [i,[x,z,yaw]] of views.entries()) {
    for (const pass of ['arrival','repeat']) {
      if (pass==='repeat') await page.waitForTimeout(6000);
      const {perf,...stats}=await measurePan(page,x,z,125,70,pass==='arrival'?yaw:null);
      console.log(JSON.stringify({pass,...stats,aq:perf.aqLvl}));
      if (stats.contextLost || stats.loopFaults || stats.submitted!==300) throw new Error('cohort render failed');
    }
    if (variant) continue;
    for (const [row,zoom] of [10,24].entries()) {
      await page.evaluate(([x,z,zoom,yaw])=>window.__jaksimJump(x,z,zoom,yaw,0,10),[x,z,zoom,yaw]);
      await page.waitForTimeout(3000);
      const jpeg=await page.screenshot({type:'jpeg',quality:95,timeout:90000});
      await sheet.evaluate(async (ctx,[i,row,data])=>{
        const img=new Image();
        img.src=`data:image/jpeg;base64,${data}`;
        await img.decode();
        ctx.drawImage(img,800*i,500*row,800,500);
      },[i,row,jpeg.toString('base64')]);
    }
  }
  const {bound,fits,blocked,skipped,missing,approaches}=await page.evaluate(([mounts,specs])=>{
    const s=window.__dio.placeStreamer, fits={},blocked={},skipped={},seen=new Set();
    let bound=0, approaches=0;
    for (const cell of s.cells.values()) for (const b of cell.list) {
      const id=b.r.id;
      if (!mounts[id] && !b.siteFrontage) continue;
      if (!mounts[id] || seen.has(id)) throw new Error(`unexpected or duplicate host ${id}`);
      seen.add(id);
      if (!b.siteFrontage) {
        const reason=`${mounts[id][0]}:${b.typ}:${b.r.zone}`;
        skipped[reason]=(skipped[reason]||0)+1;
        continue;
      }
      if (JSON.stringify(mounts[id])!==JSON.stringify(b.siteFrontage)) throw new Error(`stale mount ${id}`);
      bound++;
      const reason=s.ctx.siteFits.get(b.r.id);
      if (reason===b.siteFrontage[0]) {
        fits[reason]=(fits[reason]||0)+1;
        if (b.siteFrontage[3]/100>specs[reason].depth) approaches++;
      }
      else blocked[b.r.id]=reason??'not visited';
    }
    return {bound,fits,blocked,skipped,approaches,missing:Object.keys(mounts).filter(id=>!seen.has(id))};
  },[mounts,FRONTAGES]);
  console.log({bound,fits,approaches,blocked,skipped,missing});
  if (control ? bound!==0 : Object.keys(fits).length!==6 || !approaches || Object.keys(blocked).length || missing.length)
    throw new Error('unexpected mounted profiles or unresolved hosts');
  if (!variant) {
    const data=await sheet.evaluate(ctx=>ctx.canvas.toDataURL('image/jpeg',.95).split(',')[1]);
    writeFileSync(`docs/screenshots/site-cohorts-${control?'before':'after'}.jpg`,Buffer.from(data,'base64'));
  }
  await sheet.dispose();
}

async function captureViews(page) {
  await page.addStyleTag({content:'.ui, #labels {visibility:hidden!important}'});
  await page.evaluate(() => {
    window.__dio.setWxMode(1);
    window.__jaksimJump(-1955,4551,4.5,.785,0,10);
  });
  await page.waitForFunction(() => window.__dio.worldStreamer.getRegionState('south_semanggi_scbd') === 'resident',
    null, {timeout:180000});
  await page.waitForTimeout(10000);
  // The normal diorama locks pitch even on perspective presets. Override
  // only this inspection page's camera, before view culling and rendering.
  const inspection = await page.evaluateHandle(() => {
    const camera = window.__dio.placeStreamer.ctx.persp;
    const update = camera.updateProjectionMatrix;
    const state = {pose:null,restore:() => { camera.updateProjectionMatrix = update; }};
    camera.updateProjectionMatrix = function () {
      if (state.pose) {
        const [x,y,z,tx,ty,tz,fov] = state.pose;
        this.position.set(x,y,z);
        this.lookAt(tx,ty,tz);
        this.near = .25;
        this.fov = fov;
      }
      return update.call(this);
    };
    return state;
  });
  const views = [
    ['plan'], ['obliqueNE'], ['obliqueSW'],
    ['grazingN',-1958,4433,125,'lit',[-1958,2.1,4411,-1958,4,4433,57]],
    ['grazingE',-1901,4549,125,'lit',[-1879,2.1,4549,-1901,4,4549,57]],
    ['grazingS',-1955,4630,125,'lit',[-1950,2.1,4640,-1955,3.1,4631,69]],
    ['grazingW',-2011,4549,125,'lit',[-2031,2.1,4549,-2011,4,4549,57]],
    ['courtyardUp',-1954,4614,135,'lit',[-1954,32.6,4627,-1954,46,4602,75]],
    ['courtyardUp',-1954,4614,90,'lit',[-1946,68,4621,-1946,30,4618,49]],
    ['obliqueNE',-1955,4551,190,'clay'], ['obliqueSW',-1955,4551,190,'wire'], ['plan',-1954,4614,90,'normals'],
  ];
  const sheet = await page.evaluateHandle(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1920;
    canvas.height = 1600;
    return canvas.getContext('2d');
  });
  for (const [i,[view,x=-1955,z=4551,r=190,mode='lit']] of views.entries()) {
    await inspection.evaluate((state,pose) => { state.pose = pose; },views[i][5] ?? null);
    await page.evaluate(([x,z,r,view,mode]) => window.__inspectTarget(x,z,r,view,
      {mode,hour:10,hideTrees:mode !== 'lit'}), [x,z,r,view,mode]);
    await page.waitForTimeout(1800);
    const jpg = await page.screenshot({type:'jpeg',quality:94,timeout:90000});
    await sheet.evaluate(async (ctx,{i,image}) => {
      const img = new Image();
      img.src = `data:image/jpeg;base64,${image}`;
      await img.decode();
      ctx.drawImage(img,640*(i%3),400*Math.floor(i/3),640,400);
    }, {i,image:jpg.toString('base64')});
  }
  const encoded = await sheet.evaluate(ctx => ctx.canvas.toDataURL('image/jpeg',.95).split(',')[1]);
  writeFileSync('docs/screenshots/site-pp-views.jpg', Buffer.from(encoded,'base64'));
  await sheet.dispose();
  await inspection.evaluate(state => state.restore());
  await inspection.dispose();
  await page.evaluate(() => window.__setArchDebugMode('lit'));
}

async function verifyWorld(page) {
  const result = await page.evaluate(async () => {
    const d = window.__dio, ctx = d.placeStreamer.ctx;
    const pack = ctx.siteBySource?.get('w125583159');
    if (!pack || Object.values(pack.hosts).length !== 7 ||
        !Object.values(pack.hosts).every(ref => ctx.siteBySource.get(ref) === pack))
      throw Error('Missing South site or inconsistent host registration');
    const modes = [];
    for (const cel of [true,false]) {
      await d.setCel(cel,true);
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const air = ctx.AVIATION_MESHES.map(m => m.visible);
      modes.push({cel:d.CEL.cur,air,peds:ctx.pedMesh.visible,places:d.placeStreamer.root.visible});
      if (cel ? air.some(Boolean) || ctx.pedMesh.visible || d.placeStreamer.root.visible :
        !ctx.airJetMesh.visible || !ctx.heliMesh.visible || !d.placeStreamer.root.visible)
        throw Error(`World visibility mismatch: ${JSON.stringify(modes)}`);
    }
    return {site:pack.site,hash:pack.hash,modes};
  });
  console.log(JSON.stringify(result));
}

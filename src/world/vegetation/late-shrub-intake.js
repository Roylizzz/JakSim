import {isPcpDeck,onPcpSoil} from './pcp-deck-guard.js';

// Late-authored foliage uses the same recipes as boot-time street shrubs.
// No new geometry/material: only bounded, packed placement rows per cell and kind.
export function createLateShrubIntake({ cells, cfgs, cellSize, allow = () => true }) {
  const cfgByKind = new Map(cfgs.map(cfg => [cfg.key, cfg]));
  const owners = new Set(), positions = new Set(), appended = [];
  // Previously 32 x 256 rows. A 3-plant court shouldn't spend a full
  // 256-plant bed's budget. Bound source keys and physical rows separately.
  const maxOwners = 64, maxRows = 256, maxTotalRows = 8192;
  let accepted = 0, disposed = false;
  function enqueue(key, rows) {
    if (disposed || typeof key !== 'string' || !key.length || key.length > 96 ||
        !Array.isArray(rows) || rows.length > maxRows || owners.has(key) || owners.size >= maxOwners ||
        accepted + rows.length > maxTotalRows) return 0;
    const roof=isPcpDeck(key);
    const bins = new Map();
    let n = 0;
    for (const row of rows) {
      if (!Array.isArray(row) || row.length !== 11) continue;
      const [x,y,z,,sx,sy,sz,r,g,b,kind] = row;
      const cfg = cfgByKind.get(kind);
      if (!cfg || row.slice(0,10).some(v => !Number.isFinite(v)) ||
          Math.max(Math.abs(x),Math.abs(z)) > 20000 || y < -1 || (roof ? !onPcpSoil(key,row) : y > 64) ||
          [sx,sy,sz].some(v => v < 0.05 || v > 6) ||
          [r,g,b].some(v => v < 0 || v > 1.5)) continue;
      const id = [Math.round(x*20),Math.round(y*20),Math.round(z*20)].join(',');
      if (positions.has(id) || !allow(row,cfg,roof)) continue;
      positions.add(id);
      const ax=Math.floor(x/cellSize), az=Math.floor(z/cellSize), bucket=[kind,ax,az].join(',');
      if (!bins.has(bucket)) bins.set(bucket,{cfg,ax,az,items:[]});
      bins.get(bucket).items.push(row);
      n++;
    }
    if (!n) return 0;
    owners.add(key);
    for (const {cfg,ax,az,items} of bins.values()) {
      const cnt=items.length, qBuf=new Float32Array(cnt*10);
      for (let i=0;i<cnt;i++) for (let j=0;j<10;j++) qBuf[i*10+j]=items[i][j];
      const entry={
        kind:'shrub', cfg, qBuf, cnt,
        cx:(ax+0.5)*cellSize, cz:(az+0.5)*cellSize,
        minZ:cfg.minZ, cast:cfg.cast, castZ:cfg.castZ,
        estBytes:cnt*76, mesh:null, lastFrame:0,
      };
      cells.push(entry);
      appended.push(entry);
    }
    accepted += n;
    return n;
  }
  return {
    enqueue,
    stats: () => ({
      curatedShrubs:accepted,
      curatedShrubCells:appended.length,
      curatedShrubsVisible:appended.reduce((sum,c)=>sum+(c.mesh?.visible?c.cnt:0),0),
    }),
    dispose() {
      disposed=true; accepted=0; appended.length=0; positions.clear(); owners.clear();
    },
  };
}

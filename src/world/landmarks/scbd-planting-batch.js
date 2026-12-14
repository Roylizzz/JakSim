import {isPcpDeck} from '../vegetation/pcp-deck-guard.js';

// One synchronous landmark pass owns a whole planted corridor, not each pot.
// Keep the intake's 256-row limit, validation, spatial bins and replay keys.
export function submitScbdPlanting(ctx, key, rows) {
  for (let start=0; start<rows.length; start+=256) {
    const batch=rows.slice(start,start+256);
    if (ctx.streetStreamer?.enqueueShrubs) {
      ctx.streetStreamer.enqueueShrubs(key+'-'+start/256,batch);
    } else (globalThis.__EXTRA_SHRUBS ||= []).push(...batch);
  }
}

// The North Gate and Lot 10/11 kits each consist of multiple independently
// callable builders in the same South task. Collect only their own planting
// requests; never swap the shared streamer across an async task yield.
export function scbdPlantingScope(ctx, key) {
  const rows=[];
  const local=Object.create(ctx);
  local.streetStreamer={enqueueShrubs(site, plants) {
    // Preserve the two height-checked Lot 10 bed identities across batching.
    if (isPcpDeck(site) && ctx.streetStreamer?.enqueueShrubs) return ctx.streetStreamer.enqueueShrubs(site,plants);
    rows.push(...plants);
  }};
  return {
    ctx:local,
    flush() {
      submitScbdPlanting(ctx,key,rows);
      rows.length=0;
    },
  };
}

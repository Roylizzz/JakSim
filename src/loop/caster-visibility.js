/**
 * Exact record of which static shadow casters were visible at the last static shadow render.
 * Replaces an order-free sum of ids, under which swapping one visible LOD pair for another with the same
 * id sum ({500, 901} -> {501, 900}) looked unchanged and left a stale shadow. A different caster order
 * after a registry rescan can only report a change, never hide one.
 */
export function createCasterVisibility() {
  let cur = new Int32Array(256), curN = 0;
  let done = new Int32Array(256), doneN = -1;
  return {
    /** Record the ids of `list` entries for which `visible(o)` holds, in list order. */
    capture(list, visible) {
      if (cur.length < list.length) cur = new Int32Array(Math.max(list.length, cur.length * 2));
      let n = 0;
      for (let i = 0; i < list.length; i++) { const o = list[i]; if (visible(o)) cur[n++] = o.id; }
      curN = n;
    },
    /** True when the last capture differs from the last committed render. */
    changed() {
      if (curN !== doneN) return true;
      for (let i = 0; i < curN; i++) if (cur[i] !== done[i]) return true;
      return false;
    },
    /** Casters recorded at the last commit (-1 before the first render). */
    get committedCount() { return doneN; },
    /** The static shadow was rendered with the last capture. */
    commit() {
      if (done.length < curN) done = new Int32Array(cur.length);
      done.set(cur.subarray(0, curN));
      doneN = curN;
    },
  };
}

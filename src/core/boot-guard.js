/* Crash-loop breaker. A tab killed for memory (iOS jetsam, Android OOM) fires no event, so the browser
   reloads it straight into the same heavy boot. A boot marks itself in localStorage, clears the mark on
   hydration, and also clears it on pagehide so manual reloads and navigations are not counted as crashes. */

export const BOOT_GUARD_KEY = 'jaksim_boot_guard';

/** Only phones and tablets get killed silently and reloaded into the same boot. Desktop browsers show their own
    crash page and never auto-reload, so on desktop the guard must not count, redirect or stop anything. */
export function crashGuardApplies({ ua = '', platform = '', maxTouchPoints = 0 } = {}) {
  return /iPhone|iPad|iPod|Android/i.test(ua) || (platform === 'MacIntel' && maxTouchPoints > 1);
}
export const BOOT_GUARD_WINDOW_MS = 10 * 60 * 1000;

const read = (storage, now) => {
  try {
    const v = JSON.parse(storage.getItem(BOOT_GUARD_KEY) || 'null');
    if (!v || !Number.isFinite(v.n) || !Number.isFinite(v.t) || now - v.t > BOOT_GUARD_WINDOW_MS) return 0;
    return Math.max(0, v.n | 0);
  } catch (_) {
    return 0;
  }
};

/** Returns the action for this boot: 'boot', 'lite' (reload into the lightest tier) or 'stop'. */
export function beginBoot(storage, now, { alreadyLite = false } = {}) {
  const crashes = read(storage, now);
  let action = 'boot';
  if (crashes >= 2) action = 'stop';
  else if (crashes === 1 && !alreadyLite) action = 'lite';
  if (action === 'boot') {
    try { storage.setItem(BOOT_GUARD_KEY, JSON.stringify({ n: crashes + 1, t: now })); } catch (_) {}
  }
  return { action, crashes };
}

/** The page was left on purpose (pagehide) mid-boot: not a crash, so drop only this attempt. */
export function releaseBoot(storage, now) {
  const n = read(storage, now);
  try {
    if (n > 1) storage.setItem(BOOT_GUARD_KEY, JSON.stringify({ n: n - 1, t: now }));
    else storage.removeItem(BOOT_GUARD_KEY);
  } catch (_) {}
}

/** Hydration finished (or the user asked to retry): the device can boot, forget every recorded crash. */
export function resetBootGuard(storage) {
  try { storage.removeItem(BOOT_GUARD_KEY); } catch (_) {}
}

/* On-device boot log: survives the tab being killed, so ?diag=1 can show where the previous boots died. */
export const BOOT_LOG_KEY = 'jaksim_boot_log';
const LOG_MAX = 8;

export function readBootLog(storage) {
  try {
    const v = JSON.parse(storage.getItem(BOOT_LOG_KEY) || '[]');
    return Array.isArray(v) ? v.filter(e => e && typeof e === 'object') : [];
  } catch (_) {
    return [];
  }
}

export function createBootLog(storage, entry) {
  const log = readBootLog(storage);
  log.push({ ...entry, step: 'start', ev: [] });
  while (log.length > LOG_MAX) log.shift();
  const idx = log.length - 1;
  const save = () => { try { storage.setItem(BOOT_LOG_KEY, JSON.stringify(log)); } catch (_) {} };
  save();
  const cur = log[idx];
  return {
    step(name, ms, heapBytes) {
      cur.step = name;
      cur.ms = Math.round(ms);
      if (Number.isFinite(heapBytes) && heapBytes > 0) {
        cur.heapMiB = Math.round(heapBytes / 1048576);
        if (cur.heapMiB > (cur.maxHeapMiB || 0)) {
          cur.maxHeapMiB = cur.heapMiB;
          cur.maxHeapStep = name;
        }
      }
      save();
    },
    event(name, ms) { if (cur.ev.length < 12) cur.ev.push(`${name}@${Math.round(ms / 1000)}s`); save(); },
  };
}

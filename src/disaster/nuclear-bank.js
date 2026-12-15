// Loads the surface-burst score rendered by scripts/audio/synth-nuclear.mjs.
// Bytes are fetched once per page (on demand, when the nuclear family is
// chosen or a burst lands); decoding happens once per AudioContext. Each
// class is one 4-channel ambisonic sprite (W Y Z X, rebuilt from two stereo
// files) and one mono sprite; the ringing is a head-locked stereo file.

function baseUrl() {
  const base = import.meta.env?.BASE_URL ?? '/';
  return (base.endsWith('/') ? base : `${base}/`) + 'audio/nuclear/';
}

let bytes = null;
export function prefetchNuclearAudio(fetcher = globalThis.fetch) {
  // Relative asset URLs need a page; outside one (node tests) there is nothing to fetch.
  if (bytes || typeof fetcher !== 'function' || typeof location === 'undefined') return bytes;
  const get = async name => {
    const res = await fetcher(baseUrl() + name, { cache: 'force-cache' });
    if (!res.ok) throw new Error(`nuclear audio: ${name} ${res.status}`);
    return res;
  };
  bytes = (async () => {
    const manifest = await (await get('manifest.json')).json();
    const names = [manifest.ears.file];
    for (const c of Object.values(manifest.classes)) names.push(c.foa.a, c.foa.b, c.mono.file);
    const files = {};
    await Promise.all(names.map(async n => { files[n] = await (await get(n)).arrayBuffer(); }));
    return { manifest, files };
  })();
  // A failed fetch may be retried by the next burst.
  bytes.catch(err => { console.warn(err); bytes = null; });
  return bytes;
}

const decoded = new WeakMap();
export function loadNuclearBank(ac) {
  if (decoded.has(ac)) return decoded.get(ac);
  const pending = prefetchNuclearAudio();
  if (!pending) return null;
  const job = pending.then(async ({ manifest, files }) => {
    const decode = name => ac.decodeAudioData(files[name].slice(0));
    const classes = {};
    for (const [size, c] of Object.entries(manifest.classes)) {
      const [a, b, mono] = await Promise.all([decode(c.foa.a), decode(c.foa.b), decode(c.mono.file)]);
      const n = Math.min(a.length, b.length), foa = ac.createBuffer(4, n, a.sampleRate);
      foa.getChannelData(0).set(a.getChannelData(0).subarray(0, n));
      foa.getChannelData(3).set(a.getChannelData(1).subarray(0, n));
      foa.getChannelData(1).set(b.getChannelData(0).subarray(0, n));
      foa.getChannelData(2).set(b.getChannelData(1).subarray(0, n));
      classes[size] = { foa, mono, stems: { ...c.foa.stems, ...c.mono.stems }, k: c.k };
    }
    return { manifest, classes, ears: await decode(manifest.ears.file) };
  });
  job.catch(() => decoded.delete(ac));
  decoded.set(ac, job);
  return job;
}

// Loads the surface-burst score rendered by scripts/audio/synth-nuclear.mjs.
// Bytes are fetched lazily per yield class (`localized` or `regional`) via content-addressed
// immutable URLs (`assetManager.resolveUrl`), eliminating premature 4.62 MB downloads on tab click.

import { assetManager } from '../core/asset-manager.js';

function resolveNuclearUrl(name) {
  return assetManager.resolveUrl(`audio/nuclear/${name}`);
}

let manifestPromise = null;
const filePromises = new Map();
const loadedFiles = {};

async function fetchManifest(fetcher) {
  if (!manifestPromise) {
    manifestPromise = (async () => {
      const res = await fetcher(resolveNuclearUrl('manifest.json'), { cache: 'force-cache' });
      if (!res.ok) throw new Error(`nuclear audio: manifest.json ${res.status}`);
      return res.json();
    })();
    manifestPromise.catch((err) => { console.warn(err); manifestPromise = null; });
  }
  return manifestPromise;
}

async function fetchFile(fetcher, name) {
  if (loadedFiles[name]) return loadedFiles[name];
  if (!filePromises.has(name)) {
    const p = (async () => {
      const res = await fetcher(resolveNuclearUrl(name), { cache: 'force-cache' });
      if (!res.ok) throw new Error(`nuclear audio: ${name} ${res.status}`);
      const buf = await res.arrayBuffer();
      loadedFiles[name] = buf;
      return buf;
    })();
    p.catch((err) => { console.warn(err); filePromises.delete(name); });
    filePromises.set(name, p);
  }
  return filePromises.get(name);
}

export function prefetchNuclearAudio(fetcher = globalThis.fetch, classKey = null) {
  // Relative asset URLs need a page; outside one (node tests) there is nothing to fetch.
  if (typeof fetcher !== 'function' || typeof location === 'undefined') return null;
  const job = (async () => {
    const manifest = await fetchManifest(fetcher);
    const names = [manifest.ears.file];
    const keys = classKey && manifest.classes[classKey]
      ? [classKey]
      : Object.keys(manifest.classes);
    for (const k of keys) {
      const c = manifest.classes[k];
      if (c) names.push(c.foa.a, c.foa.b, c.mono.file);
    }
    await Promise.all(names.map(n => fetchFile(fetcher, n)));
    return { manifest, files: loadedFiles };
  })();
  job.catch(() => {});
  return job;
}

const decodedState = new WeakMap();
export function loadNuclearBank(ac, classKey = null) {
  let st = decodedState.get(ac);
  if (!st) {
    st = { manifest: null, ears: null, classes: {}, pendingByClass: new Map() };
    decodedState.set(ac, st);
  }
  const cacheKey = classKey || '__all__';
  if (classKey && st.classes[classKey] && st.ears) return Promise.resolve(st);
  if (!classKey && st.manifest && st.ears && Object.keys(st.manifest.classes).every(k => st.classes[k])) {
    return Promise.resolve(st);
  }
  if (st.pendingByClass.has(cacheKey)) return st.pendingByClass.get(cacheKey);

  const pending = prefetchNuclearAudio(globalThis.fetch, classKey);
  if (!pending) return null;
  const job = pending.then(async ({ manifest, files }) => {
    st.manifest = manifest;
    const decode = name => ac.decodeAudioData(files[name].slice(0));
    if (!st.ears) st.ears = await decode(manifest.ears.file);
    const keys = classKey && manifest.classes[classKey] ? [classKey] : Object.keys(manifest.classes);
    for (const size of keys) {
      if (st.classes[size]) continue;
      const c = manifest.classes[size];
      const [a, b, mono] = await Promise.all([decode(c.foa.a), decode(c.foa.b), decode(c.mono.file)]);
      const n = Math.min(a.length, b.length), foa = ac.createBuffer(4, n, a.sampleRate);
      foa.getChannelData(0).set(a.getChannelData(0).subarray(0, n));
      foa.getChannelData(3).set(a.getChannelData(1).subarray(0, n));
      foa.getChannelData(1).set(b.getChannelData(0).subarray(0, n));
      foa.getChannelData(2).set(b.getChannelData(1).subarray(0, n));
      st.classes[size] = { foa, mono, stems: { ...c.foa.stems, ...c.mono.stems }, k: c.k };
    }
    st.pendingByClass.delete(cacheKey);
    return st;
  });
  job.catch(() => st.pendingByClass.delete(cacheKey));
  st.pendingByClass.set(cacheKey, job);
  return job;
}

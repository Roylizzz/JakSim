export function hash(value) {
  const str = String(value);
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

export { mulberry as rng } from '../core/math.js';

import { BufferAttribute } from 'three';

// Run once before attaching instance attributes. Only reuse recent vertices
// so the GPU can reuse their shader results. Preserve all seams and winding.
export function indexStaticTriangles(g, windowSize = 4) {
  const n = g.attributes.position.count;
  const attrs = Object.values(g.attributes);
  if (g.index || !n || g.attributes.position.itemSize !== 3 || !(g.attributes.position.array instanceof Float32Array) || Object.keys(g.morphAttributes).length ||
      attrs.some(a => a.isInterleavedBufferAttribute || a.isInstancedBufferAttribute ||
        a.count !== n || !(a.array instanceof Float32Array || a.array instanceof Int8Array || a.array instanceof Uint8Array))) return;
  const bits = attrs.map(a => a.array instanceof Float32Array
    ? new Uint32Array(a.array.buffer, a.array.byteOffset, a.array.length) : a.array);
  const pos = bits[attrs.indexOf(g.attributes.position)];
  const Index = n >= 65535 ? Uint32Array : Uint16Array;
  const indices = new Index(n);
  const source = new Index(n);
  let unique = 0;
  for (let i = 0; i < n; i++) {
    let match = -1;
    candidate: for (let j = unique - 1; j >= 0 && j >= unique - windowSize; j--) {
      const prev = source[j];
      if (pos[i*3] !== pos[prev*3] || pos[i*3+1] !== pos[prev*3+1] || pos[i*3+2] !== pos[prev*3+2]) continue;
      for (let k = 0; k < attrs.length; k++) {
        const size = attrs[k].itemSize, words = bits[k];
        for (let c = 0; c < size; c++) {
          if (words[i * size + c] !== words[prev * size + c]) continue candidate;
        }
      }
      match = j;
      break;
    }
    if (match < 0) { match = unique++; source[match] = i; }
    indices[i] = match;
  }
  const stride = attrs.reduce((bytes, a) => bytes + a.array.BYTES_PER_ELEMENT * a.itemSize, 0);
  if ((n - unique) * stride <= indices.byteLength) return;
  for (let k = 0; k < attrs.length; k++) {
    const a = attrs[k], size = a.itemSize;
    const packed = new bits[k].constructor(unique * size);
    for (let j = 0; j < unique; j++) {
      for (let c = 0; c < size; c++) packed[j * size + c] = bits[k][source[j] * size + c];
    }
    a.array = new a.array.constructor(packed.buffer);
    a.count = unique;
  }
  g.setIndex(new BufferAttribute(indices, 1));
}

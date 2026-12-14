/**
 * Use the first vertex of each primitive for flat varyings.
 *
 * WebGL defaults to the last vertex. Metal only has the first, so ANGLE's Metal
 * backend (Chrome on macOS, WebKit) emulates the default by rewriting index
 * data for every draw of a program with a flat varying, and keeps the pooled
 * buffers. Measured on Chrome 158 / M4: 9.6 GB of GPU-process memory after
 * hydration and a context loss on zoom-out; with this call, 2.2 GB.
 *
 * Only exact when every flat varying is constant over each primitive; the
 * list of reviewed varyings lives in tests/provoking-vertex.test.mjs.
 */
export function useFirstVertexConvention(gl) {
  const ext = gl?.getExtension?.('WEBGL_provoking_vertex');
  if (!ext) return false;
  ext.provokingVertexWEBGL(ext.FIRST_VERTEX_CONVENTION_WEBGL);
  return true;
}

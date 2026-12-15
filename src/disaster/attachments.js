import { BufferAttribute, DynamicDrawUsage } from 'three';

// Keep a small writable index for merged, non-indexed hardware. All passes
// (including depth and emissive) lose the same triangles on support failure.
export function attachmentBatch(mesh) {
  const g = mesh.geometry, n = g.attributes.position.count;
  if (g.index) throw new Error('Attachment ranges require triangle soup');
  const array = n >= 65535 ? new Uint32Array(n) : new Uint16Array(n);
  for (let i = 0; i < n; i++) array[i] = i;
  const index = new BufferAttribute(array, 1).setUsage(DynamicDrawUsage);
  g.setIndex(index);
  mesh.userData.noSplit = g.userData.noCold = true;
  return (start, end, broken) => {
    if (!(end > start)) return;
    for (let i = start; i < end; i++) array[i] = broken ? start : i;
    index.addUpdateRange(start, end - start);
    index.needsUpdate = true;
  };
}

export function registerScreens(ctx, panels, face, frame, glow, parts) {
  const screen = attachmentBatch(face), cabinet = attachmentBatch(frame);
  const spill = glow && attachmentBatch(glow);
  const offsets = [0];
  for (const part of parts) offsets.push(offsets.at(-1) + part.attributes.position.count);
  const units = ctx.damageAttachments ??= [];
  for (let i = 0; i < panels.length; i++) {
    const p = panels[i], next = panels[i + 1];
    const end = next?.face ?? face.geometry.attributes.position.count;
    const a = offsets[p.frame], b = offsets[next?.frame ?? parts.length];
    units.push({ ...p, id: 'screen:' + i, kind: 'videotron', setBroken(value) {
      screen(p.face, end, value);
      cabinet(a, b, value);
      if (p.glow != null) spill?.(p.glow, p.glow + 6, value);
    } });
  }
}

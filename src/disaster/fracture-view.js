import { Box3, BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, ShaderChunk, Sphere } from 'three';
import { fractureGeometry } from './fracture-geometry.js';
import { installCraterShader } from './crater-shader.js';

const PAGE = 16384 * 9;
const SHADOW_LOOKUP = 'shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );';
export const SLAB_SHADOW_VERTEX = ShaderChunk.shadowmap_vertex.replace(SHADOW_LOOKUP,
  'shadowWorldPosition = worldPosition + vec4( 0.0, 6.0 * directionalLightShadows[ i ].shadowNormalBias, 0.0, 0.0 );');
const MAX_PAGES = 16;

// Keep each surface contiguous. A second strike only compacts the affected
// page, not the entire district, and never leaves another copy at the old cut.
export function createFractures(ctx) {
  const pages = [], hosts = new Map();
  let scope, material, depth, reduced = 0;
  function allocate() {
    if (!scope) {
      scope = ctx.resources.createScope('disaster-fractures');
      material = scope.trackMaterial(new MeshStandardMaterial({
        roughness: 0.95, vertexColors: true, flatShading: true, side: DoubleSide,
      }));
      // A host's long floor triangles can span a later excavation even if all
      // three corners are supported. Cut them against the same field as depth.
      material.onBeforeCompile = shader => {
        installCraterShader(ctx, shader, { debris: true });
        // The slabs carry no normals (flat shaded), so three's normal bias is
        // zero and every heap top shadowed itself: navy acne that crawled as
        // the cascade texel changed with zoom. Look up the shadow a fixed
        // ~1.3 texels above the surface instead; the city's own bias scales
        // with zoom, so this follows it.
        shader.vertexShader = shader.vertexShader.replace('#include <shadowmap_vertex>', SLAB_SHADOW_VERTEX);
      };
      material.customProgramCacheKey = () => 'disaster-fracture-v2';
      depth = scope.trackMaterial(new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide }));
      // Caster-side bias that holds at every cascade texel size: the slabs
      // cast from 1.5 m below themselves, so a heap top can never shade its
      // own surface, while a heap still shadows the ground around it.
      depth.onBeforeCompile = shader => {
        installCraterShader(ctx, shader);
        shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', 'transformed.y -= SLAB_CAST_DROP;\n#include <project_vertex>');
        shader.vertexShader = '#define SLAB_CAST_DROP 1.5\n' + shader.vertexShader;
      };
      depth.customProgramCacheKey = () => 'disaster-fracture-depth-v2';
    }
    const geo = scope.trackGeometry(new BufferGeometry());
    const pos = new BufferAttribute(new Float32Array(PAGE), 3).setUsage(DynamicDrawUsage);
    const tint = new BufferAttribute(new Uint8Array(PAGE), 3, true).setUsage(DynamicDrawUsage);
    geo.setAttribute('position', pos);
    geo.setAttribute('color', tint);
    geo.boundingBox = new Box3();
    geo.boundingSphere = new Sphere();
    const mesh = new Mesh(geo, material);
    mesh.customDepthMaterial = depth;
    mesh.name = `disaster-fracture-${pages.length}`;
    // CPU pages stay writable for later strikes, but the surviving slabs
    // belong in both static cascades, including when dynamic shadows fade.
    mesh.userData.noCold = mesh.userData.noSplit = true;
    mesh.receiveShadow = mesh.castShadow = true;
    ctx.scene.add(mesh);
    ctx.shadowRegistry?.trackStatic(mesh, scope);
    scope.trackCleanup(() => mesh.removeFromParent());
    const page = { geo, pos, tint, used: 0, entries: [] };
    pages.push(page);
    return page;
  }
  function changed(page, offset) {
    if (ctx.SH) ctx.SH.localCutDirty = ctx.SH.damageDirty = true;
    page.geo.setDrawRange(0, page.used / 3);
    if (page.used === offset) return;
    for (const attr of [page.pos, page.tint]) {
      const range = attr.updateRanges[0];
      if (range) {
        range.start = Math.min(range.start, offset);
        range.count = page.used - range.start;
      } else attr.addUpdateRange(offset, page.used - offset);
      attr.needsUpdate = true;
    }
  }
  function remove(slot) {
    const { page, offset, length } = slot;
    for (const attr of [page.pos, page.tint]) attr.array.copyWithin(offset, offset + length, page.used);
    page.used -= length;
    const index = page.entries.indexOf(slot);
    page.entries.splice(index, 1);
    for (let i = index; i < page.entries.length; i++) page.entries[i].offset -= length;
    changed(page, offset);
  }

  function replace(record) {
    if (record.state < 2) return true;
    const old = hosts.get(record.id);
    const near = record.distance < 120 || record.floors >= 6;
    const priority = record.distance < 12 || record.floors >= 12;
    let detail = priority || (near && pages.length < 7) ? 2 : pages.length < 12 ? 1 : 0;
    let page, data;
    // Bespoke stumps keep their own geometry below the cut (capped by the
    // collapse view); a footprint prism there is what turned Monas into a box.
    // Only the rubble at the foot is added.
    const shape = record.arch?.bespoke && record.state < 4
      ? { ...record, state: 4, cutY: record.entity.y0, floors: 1 } : record;
    for (; detail >= -1; detail--) {
      data = fractureGeometry(shape, (x, z) => ctx.getGroundY(x, z), detail);
      if (!data.positions.length || data.positions.length > PAGE) continue;
      page = pages.find(p => p.used + data.positions.length <= PAGE + (p === old?.page ? old.length : 0));
      if (!page && pages.length < MAX_PAGES) page = allocate();
      if (page) break;
    }
    if (!page) {
      if (old) { remove(old); hosts.delete(record.id); }
      return false;
    }
    if (detail <= 0) reduced++;
    if (old) remove(old);
    const slot = { page, offset: page.used, length: data.positions.length };
    hosts.set(record.id, slot);
    page.entries.push(slot);
    page.pos.array.set(data.positions, page.used);
    page.tint.array.set(data.colors, page.used);
    page.used += slot.length;
    changed(page, slot.offset);
    const { min, max } = page.geo.boundingBox;
    for (let i = slot.offset; i < page.used; i += 3) {
      const x = page.pos.array[i], y = page.pos.array[i + 1], z = page.pos.array[i + 2];
      min.x = Math.min(min.x, x); min.y = Math.min(min.y, y); min.z = Math.min(min.z, z);
      max.x = Math.max(max.x, x); max.y = Math.max(max.y, y); max.z = Math.max(max.z, z);
    }
    page.geo.boundingBox.getBoundingSphere(page.geo.boundingSphere);
    return true;
  }

  function reset() {
    scope?.dispose();
    scope = material = depth = null;
    hosts.clear();
    pages.length = reduced = 0;
  }
  function stats() {
    return { surfaces: hosts.size, batches: pages.length, triangles: pages.reduce((n, p) => n + p.used / 9, 0), reduced };
  }
  return { replace, reset, stats };
}

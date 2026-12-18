/**
 * Lightweight Development-Only Asset Cache & Bandwidth Diagnostics Panel.
 * Loaded strictly on demand via `?assetDebug=1` or `window.__openAssetDiagnostics()`
 * so regular production visitors pay 0 bytes for this chunk.
 * Uses pure safe DOM APIs (`createElement` + `textContent`, zero `innerHTML`).
 */

import { assetManager } from '../core/asset-manager.js';

function fmtBytes(n) {
  const v = Number(n) || 0;
  if (v < 1024) return `${v} B`;
  if (v < 1048576) return `${(v / 1024).toFixed(1)} KB`;
  return `${(v / 1048576).toFixed(2)} MB`;
}

function makeEl(tag, styles = null, text = '') {
  const el = document.createElement(tag);
  if (styles) Object.assign(el.style, styles);
  if (text) el.textContent = text;
  return el;
}

let _mounted = null;

export function mountAssetDiagnostics(ctx = null) {
  if (_mounted) return _mounted;
  if (typeof document === 'undefined') return { dispose() {} };

  const root = makeEl('aside', {
    position: 'fixed',
    top: '14px',
    right: '14px',
    width: '360px',
    maxWidth: 'calc(100vw - 28px)',
    maxHeight: 'calc(100vh - 28px)',
    overflowY: 'auto',
    zIndex: '99999',
    background: 'rgba(17, 20, 22, 0.92)',
    color: '#eef2f5',
    borderRadius: '10px',
    padding: '14px 16px',
    fontFamily: '"Bricolage Grotesque", system-ui, -apple-system, sans-serif',
    fontSize: '12px',
    lineHeight: '1.45',
    boxShadow: '0 14px 36px rgba(0, 0, 0, 0.45)',
    backdropFilter: 'blur(12px)',
    pointerEvents: 'auto',
  });
  root.id = 'jaksim-asset-diagnostics';
  root.setAttribute('aria-label', 'Diagnóstico de la caché de recursos');

  const header = makeEl('div', {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '10px',
  });
  const title = makeEl('strong', { fontSize: '13px', fontWeight: '700', letterSpacing: '0.02em' }, 'Diagnóstico de la caché de recursos');
  const btnRow = makeEl('div', { display: 'flex', gap: '6px' });

  const mkBtn = (label, bg, onClick) => {
    const b = makeEl('button', {
      background: bg,
      color: '#eef2f5',
      border: 'none',
      borderRadius: '6px',
      padding: '4px 8px',
      fontSize: '11px',
      fontWeight: '700',
      cursor: 'pointer',
    }, label);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  };

  const statusMsg = makeEl('div', { fontSize: '11px', color: '#8bc7aa', marginBottom: '8px', minHeight: '14px' });
  const grid = makeEl('div', {
    display: 'grid',
    gridTemplateColumns: '1fr auto',
    gap: '4px 12px',
    marginBottom: '10px',
  });

  const rows = {};
  const fields = [
    ['manifest', 'Manifiesto'],
    ['manifestSource', 'Origen del manifiesto'],
    ['netBytes', 'Transferido por red'],
    ['localBytes', 'Servido localmente'],
    ['hitRatio', 'Aciertos de caché'],
    ['persistentSize', 'Caché persistente (L3+L4)'],
    ['quota', 'Cuota de almacenamiento'],
    ['persisted', 'Almacenamiento persistente'],
    ['inFlight', 'Descargas en curso'],
    ['deduped', 'Solicitudes duplicadas bloqueadas'],
    ['corrupt', 'Recuperaciones por corrupción'],
  ];
  for (const [key, label] of fields) {
    grid.appendChild(makeEl('span', { color: '#9aa7b2' }, label));
    const val = makeEl('span', { fontWeight: '700', textAlign: 'right' }, '...');
    grid.appendChild(val);
    rows[key] = val;
  }

  const regionsTitle = makeEl('div', { fontWeight: '700', color: '#8bc7aa', marginTop: '6px', marginBottom: '4px' }, 'Estado de la caché por región');
  const regionsBody = makeEl('div', { color: '#cfd7de', marginBottom: '8px', wordBreak: 'break-word' }, 'central: activa');

  const invTitle = makeEl('div', { fontWeight: '700', color: '#8bc7aa', marginTop: '6px', marginBottom: '4px' }, 'Motivos de invalidación de la caché');
  const invBody = makeEl('div', { color: '#cfd7de', wordBreak: 'break-word' }, 'Ninguno');

  let disposed = false;
  let timer = null;

  async function refresh() {
    if (disposed) return;
    try {
      const diag = await assetManager.getDiagnostics();
      if (disposed) return;
      rows.manifest.textContent = `${String(diag.manifestHash || 'dev').slice(0, 12)} (${diag.manifestAssetCount} recursos)`;
      rows.manifestSource.textContent = String(diag.manifestSource || 'desconocido');
      const netReqs = diag.misses ?? diag.networkRequests ?? 0;
      const rtBytes = diag.resourceTiming?.transferredBytes;
      rows.netBytes.textContent = `${fmtBytes(diag.networkBytes)} (${netReqs} solicitudes${Number.isFinite(rtBytes) ? `, RT ${fmtBytes(rtBytes)}` : ''})`;
      rows.localBytes.textContent = `${fmtBytes(diag.localBytes)} (${diag.hits?.total || 0} aciertos)`;
      const ratio = Number.isFinite(diag.hitRatio) ? diag.hitRatio : 0;
      rows.hitRatio.textContent = `${(ratio * 100).toFixed(1)}%`;
      const pc = diag.persistentCache || {};
      const l3Bytes = (pc.l3AssetBytes || 0) + (pc.l3SwBytes || 0);
      const l4Bytes = pc.l4DerivedBytes || 0;
      const persistBytes = pc.totalBytes || (l3Bytes + l4Bytes);
      rows.persistentSize.textContent = `${fmtBytes(persistBytes)} (L3:${fmtBytes(l3Bytes)} L4:${fmtBytes(l4Bytes)})`;
      if (diag.quota && diag.quota.quota > 0) {
        rows.quota.textContent = `${fmtBytes(diag.quota.usage)} / ${fmtBytes(diag.quota.quota)} (${diag.quota.pct}%)`;
      } else {
        rows.quota.textContent = 'No disponible';
      }
      const persisted = diag.quota?.persisted;
      rows.persisted.textContent = persisted === true ? 'Concedido' : (persisted === false ? 'Según disponibilidad' : 'Desconocido');
      rows.inFlight.textContent = String(diag.inFlight || 0);
      rows.deduped.textContent = String(diag.dedupedRequests || 0);
      rows.corrupt.textContent = String(diag.corruptRecoveries || 0);

      const regKeys = Object.keys(diag.regions || {});
      regionsBody.textContent = regKeys.length
        ? regKeys.map(k => `${k}: ${diag.regions[k].status}`).join(', ')
        : 'central: activa (regiones diferidas sin cargar)';

      const reasons = diag.invalidationReasons || [];
      invBody.textContent = reasons.length ? reasons.join('; ') : 'Ninguno (todos los recursos en caché son válidos)';
    } catch (err) {
      statusMsg.textContent = `Error al actualizar: ${err?.message || err}`;
    }
  }

  const refreshBtn = mkBtn('Actualizar', '#273138', () => {
    statusMsg.textContent = 'Actualizado';
    refresh();
  });
  const resetBtn = mkBtn('Restablecer caché', '#7a2b2b', async () => {
    statusMsg.textContent = 'Limpiando las cachés L1/L3/L4…';
    await assetManager.resetAllCaches();
    statusMsg.textContent = 'Cachés persistentes limpiadas. Recarga para probar la carga en frío.';
    refresh();
  });
  const closeBtn = mkBtn('Cerrar', '#273138', () => dispose());

  btnRow.appendChild(refreshBtn);
  btnRow.appendChild(resetBtn);
  btnRow.appendChild(closeBtn);
  header.appendChild(title);
  header.appendChild(btnRow);

  root.appendChild(header);
  root.appendChild(statusMsg);
  root.appendChild(grid);
  root.appendChild(regionsTitle);
  root.appendChild(regionsBody);
  root.appendChild(invTitle);
  root.appendChild(invBody);
  document.body.appendChild(root);

  refresh();
  timer = setInterval(() => {
    if (!document.hidden) refresh();
  }, 1500);

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (timer) { clearInterval(timer); timer = null; }
    root.remove();
    if (_mounted?.dispose === dispose) _mounted = null;
  }

  ctx?.resources?.createScope?.('asset-diagnostics')?.trackCleanup(dispose);
  _mounted = { dispose, refresh, element: root };
  return _mounted;
}

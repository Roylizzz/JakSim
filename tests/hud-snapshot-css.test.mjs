import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sheetBounds } from '../src/ui/liquid-reveal.js';

// The liquid reveal captures HUD panels by re-serialising CSSOM rules. Chrome
// writes a var() shorthand that shares a rule with one of its own longhands
// (font: 400 11px var(--sans); font-variant-numeric: ...) as empty longhands,
// so the captured panel lost those sizes and the text jumped at the handoff.
// Prefixed properties that are genuinely NOT longhands of their prefix shorthand
// (verified empirically against Chrome CSSOM `rule.cssText` — note `font-optical-sizing`,
// `font-size-adjust`, and `font-language-override` ARE longhands of `font` in Blink and MUST NOT be listed here!).
const NOT_LONGHAND = new Set(['border-radius', 'border-image', 'outline-offset', 'background-blend-mode',
  'stroke-linecap', 'stroke-linejoin']);

test('HUD and loader rules never mix a var() shorthand with any of its own longhands', () => {
  const css = readFileSync(new URL('../src/styles/main.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const bad = [];
  for (const [, selector, body] of css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
    const sel = selector.trim();
    const decls = body.split(';').map(d => d.split(':')[0].trim()).filter(Boolean);
    for (const d of body.split(';')) {
      const [name, ...rest] = d.split(':');
      const prop = name.trim(), value = rest.join(':');
      if (!value.includes('var(') || prop.includes('-')) continue;
      const own = decls.filter(o => o.startsWith(prop + '-') && !NOT_LONGHAND.has(o));
      if (own.length) bad.push(`${sel} { ${prop} … ${own.join(', ')} }`);
    }
  }
  assert.deepEqual(bad, []);
});

test('a sheet switch sweeps across both the outgoing and the incoming panel', () => {
  const panel = { left: 20, top: 600, right: 274, bottom: 740, width: 254, height: 140 };
  const dock = { left: 20, top: 520, right: 340, bottom: 780, width: 320, height: 260 };
  assert.equal(sheetBounds(panel, null), panel);
  assert.deepEqual(sheetBounds(panel, dock), { left: 20, top: 520, right: 340, bottom: 780, width: 320, height: 260 });
});

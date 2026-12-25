// node --test test/
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { household } from './data.mjs';
const src = fs.readFileSync(new URL('../power-hogs-card.js', import.meta.url), 'utf8');
const { analyse } = await import('data:text/javascript,' + encodeURIComponent(src.slice(src.indexOf('// Calculation:'))));
const NOW = Date.parse('2026-06-15T12:00:00Z'), near = (a, b, tol, n) => assert.ok(Math.abs(a - b) <= tol, `${n}: got ${a.toFixed(2)}, expected ${b.toFixed(2)}`);
for (const [n, phases, car] of [['three phases with car', 3, true], ['three phases without car', 3, false], ['one total value', 1, true]]) test(n, () => {
  const h = household(NOW, 7, phases, car), r = analyse(h.stat, car ? h.car : undefined, 7, NOW), e = h.expected;
  near(r.total, e.total, e.total * .03, 'total'); near(r.parts.always, e.always, .3, 'always on'); near(r.car, e.car, .05, 'car'); near(r.parts.large, e.large, e.large * .15, 'large appliances');
  assert.ok(r.parts.cycling > .3, 'fridge found'); assert.equal(r.hours.length, 24);
});
test('not enough data', () => { const h = household(NOW, 7); assert.equal(analyse({ l1: h.stat.l1.slice(-100) }, [], 7, NOW), null); assert.equal(analyse({ l1: undefined }, undefined, 7, NOW), null); });
test('gap in one phase', () => { const h = household(NOW, 7); h.stat.l2.splice(400, 300); const r = analyse(h.stat, h.car, 7, NOW); near(r.parts.always, h.expected.always, .3, 'always on'); });

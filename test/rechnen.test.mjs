// node --test test/
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { haushalt } from './daten.mjs';
const q = fs.readFileSync(new URL('../stromfresser.js', import.meta.url), 'utf8');
const { rechne } = await import('data:text/javascript,' + encodeURIComponent(q.slice(q.indexOf('// Rechenteil:'))));
const J = Date.parse('2026-06-15T12:00:00Z'), nah = (a, b, tol, n) => assert.ok(Math.abs(a - b) <= tol, `${n}: ${a.toFixed(2)} statt ${b.toFixed(2)}`);
for (const [n, ph, auto] of [['drei Phasen mit Auto', 3, true], ['drei Phasen ohne Auto', 3, false], ['ein Gesamtwert', 1, true]]) test(n, () => {
  const h = haushalt(J, 7, ph, auto), e = rechne(h.stat, auto ? h.car : undefined, 7, J);
  nah(e.gesamt, h.soll.gesamt, h.soll.gesamt * .03, 'Summe'); nah(e.teile.dauer, h.soll.dauer, .3, 'Dauerlast'); nah(e.auto, h.soll.auto, .05, 'Auto'); nah(e.teile.gross, h.soll.gross, h.soll.gross * .15, 'Große Geräte');
  assert.ok(e.teile.takt > .3, 'Kühlschrank erkannt'); assert.equal(e.stunden.length, 24);
});
test('zu wenig Daten', () => { const h = haushalt(J, 7); assert.equal(rechne({ l1: h.stat.l1.slice(-100) }, [], 7, J), null); assert.equal(rechne({ l1: undefined }, undefined, 7, J), null); });
test('Lücke in einer Phase', () => { const h = haushalt(J, 7); h.stat.l2.splice(400, 300); const e = rechne(h.stat, h.car, 7, J); nah(e.teile.dauer, h.soll.dauer, .3, 'Dauerlast'); });

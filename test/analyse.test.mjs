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

function chargingDay(watts, reported = watts.reduce((a, b) => a + b, 0), simultaneous = false) {
  const stat = Object.fromEntries(watts.map((_, i) => ['l' + (i + 1), []])), car = [];
  for (let i = 0; i < 288; i++) {
    const start = NOW - (288 - i) * 3e5, charging = i >= 144 && i < 156;
    watts.forEach((v, j) => {
      const power = 100 + (charging ? v + (simultaneous && j === 0 ? 1500 : 0) : 0);
      stat['l' + (j + 1)].push({ start, min: power, mean: power, max: power });
    });
    if (reported !== undefined) car.push({ start, mean: charging ? reported : 0 });
  }
  return { stat, car };
}
for (const [name, watts] of [['one phase', [0, 0, 12000]], ['balanced three phase', [4000, 4000, 4000]], ['unbalanced three phase', [6300, 3500, 2200]]]) test('EV charging: ' + name, () => {
  const { stat, car } = chargingDay(watts), r = analyse(stat, car, 1, NOW);
  near(r.total, 19.2, 1e-8, 'total'); near(r.car, 12, 1e-8, 'car'); near(r.parts.always, 7.2, 1e-8, 'always on'); near(r.parts.rest, 0, 1e-8, 'rest');
});
test('EV charging with a simultaneous 1500 W household load', () => {
  const { stat, car } = chargingDay([4000, 4000, 4000], 12000, true), r = analyse(stat, car, 1, NOW);
  near(r.total, 20.7, 1e-8, 'total'); near(r.car, 12, 1e-8, 'car'); near(r.parts.rest, 1.5, 1e-8, 'other use');
});
test('EV charging: aggregate meter', () => {
  const { stat, car } = chargingDay([12000]), r = analyse(stat, car, 1, NOW);
  near(r.total, 14.4, 1e-8, 'total'); near(r.car, 12, 1e-8, 'car');
});
test('EV measurement exceeding supply is capped without double counting', () => {
  const { stat, car } = chargingDay([4000, 4000, 4000], 20000), r = analyse(stat, car, 1, NOW);
  near(r.total, 19.2, 1e-8, 'total'); near(r.car, 12.3, 1e-8, 'car capped to measured load');
});
test('Missing, negative and non-finite EV readings do not invent energy', () => {
  const { stat, car } = chargingDay([4000, 4000, 4000]);
  for (const readings of [undefined, [], car.map(x => ({ ...x, mean: -1 })), car.map(x => ({ ...x, mean: Infinity }))]) {
    const r = analyse(stat, readings, 1, NOW);
    near(r.total, 19.2, 1e-8, 'total'); near(r.car, 0, 1e-8, 'car');
  }
});
test('Low positive EV reading is subtracted too', () => {
  const { stat, car } = chargingDay([0, 0, 30]), r = analyse(stat, car, 1, NOW);
  near(r.total, 7.23, 1e-8, 'total'); near(r.car, .03, 1e-8, 'car');
});
test('EV charging: all-day three-phase charging', () => {
  const { stat, car } = chargingDay([4000, 4000, 4000]);
  for (const phase of Object.values(stat)) for (const row of phase) row.mean = row.min = row.max = 4100;
  for (const row of car) row.mean = 12000;
  const r = analyse(stat, car, 1, NOW);
  near(r.total, 295.2, 1e-8, 'total'); near(r.car, 288, 1e-8, 'car');
});
test('EV charging: partly missing history', () => {
  const { stat, car } = chargingDay([4000, 4000, 4000]);
  const r = analyse(stat, car.filter((_, i) => i < 150 || i >= 156), 1, NOW);
  near(r.total, 19.2, 1e-8, 'total'); near(r.car, 6, 1e-8, 'only reported car energy');
});

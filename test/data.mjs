// Invented household with known values, so the result can be checked. No real data.
export function household(now, days = 7, phases = 3, withCar = true) {
  let z = 7; const random = () => (z = (z * 16807) % 2147483647) / 2147483647;
  const M = 3e5, end = Math.floor(now / M) * M, n = days * 288, st = { l1: [], l2: [], l3: [] }, car = [], expected = { always: 0, large: 0, car: 0, total: 0 };
  for (let i = n; i > 0; i--) {
    const t = end - i * M, d = new Date(t), h = d.getHours() + d.getMinutes() / 60, wd = d.getDay();
    const base = [110, 65, 45], w = base.map(b => ({ min: b, mean: b + 2 * random(), max: b + 6 }));
    if (i % 8 < 3) { w[1].mean += 75; w[1].max += 95; if (i % 8 === 1) w[1].min += 70; }          // fridge cycling
    if (h >= 17.5 && h < 23) { w[2].mean += 140; w[2].max += 170; w[2].min += 90; }               // lights and TV
    let g = 0, a = 0;
    if (h >= 18 && h < 18.6) g = 1700; if ((wd === 2 || wd === 6) && h >= 10 && h < 11) g = 1300; // cooking, washing
    if (g) { w[0].mean += g; w[0].max += g * 1.3; w[0].min += g * .4; }
    if (withCar && (wd === 3 || wd === 0) && h >= 1 && h < 4) { a = 2000; w[2].mean += a; w[2].max += a; w[2].min += a; }
    if (withCar) car.push({ start: t, min: a, mean: a, max: a });
    expected.large += g / 12e3; expected.car += a / 12e3; expected.total += w.reduce((x, y) => x + y.mean, 0) / 12e3;
    ['l1', 'l2', 'l3'].forEach((p, k) => st[p].push({ start: t, ...w[k] }));
  }
  expected.always = 220 * .024; for (const k of ['large', 'car', 'total']) expected[k] /= days;
  if (phases === 1) return { stat: { l1: st.l1.map((x, i) => { const o = { start: x.start }; for (const k of ['min', 'mean', 'max']) o[k] = st.l1[i][k] + st.l2[i][k] + st.l3[i][k]; return o; }) }, car, expected };
  return { stat: st, car, expected };
}

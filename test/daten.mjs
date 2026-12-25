// Erfundener Haushalt mit bekannten Werten, damit sich das Ergebnis nachrechnen lässt. Keine echten Daten.
export function haushalt(jetzt, tage = 7, phasen = 3, auto = true) {
  let z = 7; const zufall = () => (z = (z * 16807) % 2147483647) / 2147483647;
  const M = 3e5, ende = Math.floor(jetzt / M) * M, n = tage * 288, st = { l1: [], l2: [], l3: [] }, car = [], soll = { dauer: 0, gross: 0, auto: 0, gesamt: 0 };
  for (let i = n; i > 0; i--) {
    const t = ende - i * M, d = new Date(t), h = d.getHours() + d.getMinutes() / 60, wt = d.getDay();
    const basis = [110, 65, 45], w = basis.map(b => ({ min: b, mean: b + 2 * zufall(), max: b + 6 }));
    if (i % 8 < 3) { w[1].mean += 75; w[1].max += 95; if (i % 8 === 1) w[1].min += 70; }          // Kühlschrank taktet
    if (h >= 17.5 && h < 23) { w[2].mean += 140; w[2].max += 170; w[2].min += 90; }               // Licht und Fernseher
    let g = 0, a = 0;
    if (h >= 18 && h < 18.6) g = 1700; if ((wt === 2 || wt === 6) && h >= 10 && h < 11) g = 1300; // Kochen, Waschen
    if (g) { w[0].mean += g; w[0].max += g * 1.3; w[0].min += g * .4; }
    if (auto && (wt === 3 || wt === 0) && h >= 1 && h < 4) { a = 2000; w[2].mean += a; w[2].max += a; w[2].min += a; }
    if (auto) car.push({ start: t, min: a, mean: a, max: a });
    soll.gross += g / 12e3; soll.auto += a / 12e3; soll.gesamt += w.reduce((x, y) => x + y.mean, 0) / 12e3;
    ['l1', 'l2', 'l3'].forEach((p, k) => st[p].push({ start: t, ...w[k] }));
  }
  soll.dauer = 220 * .024; for (const k of ['gross', 'auto', 'gesamt']) soll[k] /= tage;
  if (phasen === 1) return { stat: { l1: st.l1.map((x, i) => { const o = { start: x.start }; for (const k of ['min', 'mean', 'max']) o[k] = st.l1[i][k] + st.l2[i][k] + st.l3[i][k]; return o; }) }, car, soll };
  return { stat: st, car, soll };
}

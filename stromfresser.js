// Stromfresser-Finder: Karte für Home Assistant / card for Home Assistant. MIT-Lizenz.
// Rechnet nur im Browser, sendet nichts nach außen. / Runs in the browser only, sends nothing out.
const MERK = 'stromfresser';
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; }, zahl = v => { const n = parseFloat(v); return isFinite(n) ? n : null; };
const CSS = `:host{display:block}*{box-sizing:border-box;margin:0}
.w{--bg:#fff;--ink:#14181b;--sec:#626b72;--li:#e3e7ea;--fl:#f1f4f6;--ak:#0b66e4;--on:#fff;--bar:#cfd7dd;--rot:#b3261e;background:var(--bg);color:var(--ink);font:400 16px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-variant-numeric:tabular-nums;padding:18px 18px 28px;border-radius:var(--ha-card-border-radius,12px)}
.w.dunkel{--bg:#0f1214;--ink:#f3f5f6;--sec:#9ba4ab;--li:#262b2f;--fl:#1c2124;--ak:#5aa5ff;--on:#08111c;--bar:#38434c;--rot:#ff8a80}
.in{max-width:1040px;margin:0 auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,400px),1fr));gap:26px 44px;align-items:start}.hd{grid-column:1/-1;display:flex;justify-content:space-between;gap:16px;align-items:end;flex-wrap:wrap}
.sp{display:grid;grid-template-columns:minmax(0,1fr);gap:26px}section{min-width:0}.se{border-top:1px solid var(--li);padding-top:12px}h1{font-size:34px;line-height:1.1;font-weight:600;letter-spacing:-.02em}h2{font-size:17px;font-weight:600;margin-bottom:6px}.s,small{color:var(--sec);font-size:14px}.hd .r{text-align:right}.hd .r b{font-size:34px;font-weight:600;line-height:1.1}
.z{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 14px;padding:7px 0}.z b{font-weight:500;text-align:right;white-space:nowrap}.z small{overflow-wrap:anywhere}.z small:last-of-type{text-align:right}.z i{grid-column:1/-1;height:8px;border-radius:4px;background:var(--li);overflow:hidden;margin-top:3px}.z i:before{content:"";display:block;height:100%;width:var(--p);background:var(--ak);border-radius:4px}.z.un b,.z.un span{font-weight:600}
.ph{display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:10px;margin:10px 0 4px}.ph div{background:var(--fl);border-radius:12px;padding:10px 12px}.ph b{display:block;font-size:20px;font-weight:600}
.st{display:flex;height:120px;gap:3px;margin-top:10px}.st div{flex:1;min-width:0;display:grid;grid-template:minmax(0,1fr) 20px/100%;justify-items:center}.st u{width:100%;align-self:end;background:linear-gradient(to top,var(--ak) var(--d),var(--bar) var(--d));border-radius:3px 3px 0 0}.st span{font-size:12px;color:var(--sec);width:0;display:flex;justify-content:center;align-self:end}
button,input{font:inherit;color:inherit}button{min-height:44px;border:0;border-radius:12px;padding:0 18px;background:var(--fl);font-weight:600;cursor:pointer}button.ha{background:var(--ak);color:var(--on)}button.x{min-height:32px;min-width:32px;padding:0 9px;font-weight:400;color:var(--sec);background:none}button:focus-visible,input:focus-visible{outline:2px solid var(--ak);outline-offset:2px}button:disabled{opacity:.45;cursor:default}
.kn{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.gr{font-size:40px;font-weight:600;letter-spacing:-.03em;line-height:1.15}form{display:grid;grid-template-columns:minmax(0,1fr) 96px;gap:8px;margin-top:12px}form label{font-size:14px;color:var(--sec);display:grid;gap:4px}form input{width:100%;height:44px;border:1px solid var(--li);border-radius:12px;background:var(--fl);padding:0 12px;color:var(--ink);font-size:16px}
.kl{background:var(--fl);border-radius:16px;padding:16px;margin-top:10px}.fe{color:var(--rot)}[hidden]{display:none!important}`;
class StromfresserCard extends HTMLElement {
  setConfig(c) {
    if (!c?.power) throw new Error('stromfresser: "power" fehlt / is missing (sensor in W)');
    const ph = c.phases?.length ? [].concat(c.phases) : [c.power];
    this._c = { days: 7, price: .30, ...c, known: (c.known || []).map(k => ({ name: k.name || '?', entities: [].concat(k.entities || k.entity || []) })) };
    this._c.days = Math.min(10, Math.max(1, +this._c.days || 7));
    this._p = Object.fromEntries(ph.map((e, i) => ['l' + (i + 1), e]));
    this._n = 0;
  }
  static getStubConfig(h) { const e = Object.values(h?.states || {}).find(s => s.attributes.device_class === 'power'); return { power: e?.entity_id || 'sensor.power' }; }
  get _lang() { return this._h?.locale?.language || this._h?.language || 'de'; }
  _t(d, e) { return this._lang.startsWith('de') ? d : e; }
  _nf(x, n = 0) { return (+x).toLocaleString(this._lang, { minimumFractionDigits: n, maximumFractionDigits: n }); }
  _geld(x, n = 0) { return (+x).toLocaleString(this._lang, { style: 'currency', currency: this._h?.config?.currency || 'EUR', minimumFractionDigits: n, maximumFractionDigits: n }); }
  getCardSize() { return 12; }
  set hass(h) { const neu = !this._h; this._h = h; if (this._r) { if (neu) { this._geruest(); this._n = 0; this._tick(); } this._live(); } }
  connectedCallback() {
    if (!this._r) {
      this._r = this.attachShadow({ mode: 'open' }); this._mess = { s: 0 }; this._puf = []; this._liste = [];
      this._q = s => this._r.querySelector(s);
      this._r.addEventListener('click', e => { const b = e.target.closest('button[data-a]'); if (b) this._klick(b.dataset.a, b.dataset.i); });
      this._r.addEventListener('submit', e => { e.preventDefault(); const f = e.target, n = f.n.value.trim(), st = Math.min(24, Math.max(0, parseFloat(f.st.value.replace(',', '.')) || 0)); if (n) this._sichern([...this._liste, { n: n.slice(0, 60), w: Math.round(this._mess.d * 10) / 10, p: this._mess.p, st }]).then(ok => { if (ok) { this._mess = { s: 0 }; this._suche(); this._zeichne(); } }); });
    }
    this._geruest(); clearInterval(this._iv); this._n = 0; this._iv = setInterval(() => this._tick(), 1000); this._tick(); if (this._h) this._live();
  }
  _geruest() {
    const t = (d, e) => this._t(d, e);
    this._r.innerHTML = `<style>${CSS}</style><div class="w"><div class="in"><section class="hd"><div><h1>${esc(this._c?.title || t('Stromfresser', 'Power hogs'))}</h1><p class="s kopf">${t('Lade …', 'Loading …')}</p></div><div class="r"><b class="jetzt">–</b><p class="s">${t('gerade jetzt', 'right now')}</p></div></section><div class="sp"><section class="se wo"></section><section class="se im"></section></div><div class="sp"><section class="se su"><h2>${t('Suchhilfe', 'Find a device')}</h2><div class="sb" aria-live="polite"></div></section><section class="se tg"></section><section class="se gg"></section></div></div></div>`;
    this._suche(); if (this._e) this._zeichne();
  }
  disconnectedCallback() { clearInterval(this._iv); }
  _w(e) { const s = this._h?.states[e]; return s ? zahl(s.state) : null; }
  _preis() { const p = this._c.price; return typeof p === 'string' && p.includes('.') && isNaN(p) ? this._w(p) || .30 : +p || .30; }
  _eur(kwhTag) { return this._geld(kwhTag * 365 * this._preis()); }
  _frisch() { const s = this._h?.states[this._c.power]; return s && zahl(s.state) != null && Date.now() - new Date(s.last_reported || s.last_updated) < 6e5; }
  _live() { this._q('.w').classList.toggle('dunkel', !!this._h.themes?.darkMode); const w = this._w(this._c.power); this._q('.jetzt').textContent = this._frisch() ? this._nf(w) + ' W' : this._t('keine Daten', 'no data'); }
  _tick() {
    if (!this._h) return;
    if (this._n % 600 === 0) this._laden(); this._n++;
    this._puf.push({ t: Date.now(), ...Object.fromEntries(Object.entries(this._p).map(([k, e]) => [k, this._w(e)])) }); if (this._puf.length > 40) this._puf.shift();
    const m = this._mess; if (m.s === 1 || m.s === 2) { m.r = Math.max(0, m.bis - Date.now()); if (m.s === 1 && !m.r) { m.basis = this._mittel(); m.s = 2; this._suche(); } else if (m.s === 1) { const z = this._q('.rest'); if (z) z.textContent = Math.ceil(m.r / 1000); } else this._diff(); }
  }
  _mittel() { const l = this._puf.slice(-20), o = {}; for (const k of Object.keys(this._p)) { const v = l.map(x => x[k]).filter(x => x != null); o[k] = { m: med(v) ?? 0, r: v.length ? (Math.max(...v) - Math.min(...v)) / 2 : 0 }; } return o; }
  _unter() { const j = this._mittel(), b = this._mess.basis, l = Object.keys(this._p).map(k => ({ p: k, d: j[k].m - b[k].m, r: Math.max(3, b[k].r) })).sort((x, y) => Math.abs(y.d) / y.r - Math.abs(x.d) / x.r); return l[0]; }
  _diff() { const u = this._unter(), z = this._q('.diff'); if (z) z.textContent = (u.d > 0 ? '+' : u.d < 0 ? '−' : '') + this._nf(Math.abs(u.d)) + ' W'; }
  async _klick(a, i) {
    if (a === 'start') { this._mess = { s: 1, bis: Date.now() + 25e3 }; this._puf = []; } else if (a === 'fertig') { const u = this._unter(); this._mess = { s: 3, d: Math.abs(u.d), p: u.p, klar: Math.abs(u.d) >= u.r }; } else if (a === 'ab') this._mess = { s: 0 };
    else if (a === 'weg') { await this._sichern(this._liste.filter((_, k) => k !== +i)); return this._zeichne(); }
    this._suche();
  }
  _suche() {
    const m = this._mess, b = this._q('.sb'); if (!b) return;
    const t = (d, e) => this._t(d, e), ab = `<button data-a="ab">${t('Abbrechen', 'Cancel')}</button>`, viele = Object.keys(this._p).length > 1;
    const s = [`<p>${t('Finde heraus, was ein einzelnes Gerät verbraucht. Du brauchst kein Messgerät, nur den Schalter oder Stecker.', 'Find out what a single device uses. No meter needed, just its switch or plug.')}</p><div class="kn"><button class="ha" data-a="start">${t('Messen starten', 'Start measuring')}</button></div>`,
      `<p>${t('Bitte gerade nichts ein- oder ausschalten.', 'Please do not switch anything right now.')}</p><p class="gr"><span class="rest">25</span> <small>${t('Sekunden', 'seconds')}</small></p><div class="kn">${ab}</div>`,
      `<p>${t('Jetzt das Gerät <b>aus</b>schalten (oder ein). Warte etwa 30 Sekunden, bis die Zahl ruhig steht.', 'Now switch the device <b>off</b> (or on). Wait about 30 seconds until the number is steady.')}</p><p class="gr diff">0 W</p><div class="kn"><button class="ha" data-a="fertig">${t('Fertig', 'Done')}</button>${ab}</div>`][m.s];
    b.innerHTML = `<div class="kl">${s ?? (m.klar ? `<p class="gr">${this._nf(m.d)} W</p><p>${viele ? t(`Auf Phase ${m.p.slice(1)}. `, `On phase ${m.p.slice(1)}. `) : ''}${t('Läuft es immer, kostet das', 'If it runs all the time, that costs')} <b>${this._eur(m.d * .024)}</b> ${t('im Jahr', 'per year')}.</p><p class="s">${t('Kühlgeräte schalten von selbst. Miss im Zweifel ein zweites Mal.', 'Fridges switch on their own. If in doubt, measure twice.')}</p><form><label>Name<input name="n" maxlength="60" required autocomplete="off" placeholder="${t('z. B. Gefrierschrank', 'e.g. freezer')}"></label><label>${t('Std. am Tag', 'Hours a day')}<input name="st" inputmode="decimal" value="24"></label><button class="ha">${t('Merken', 'Save')}</button><button type="button" data-a="ab">${t('Verwerfen', 'Discard')}</button></form>` : `<p><b>${t('Kein klarer Unterschied.', 'No clear difference.')}</b> ${t('Das Gerät braucht sehr wenig, oder etwas anderes hat gleichzeitig geschaltet.', 'The device uses very little, or something else switched at the same time.')}</p><div class="kn"><button class="ha" data-a="start">${t('Noch einmal', 'Try again')}</button>${ab}</div>`)}<p class="fe" role="alert"></p></div>`;
  }
  async _sichern(l) { try { await this._h.callWS({ type: 'frontend/set_user_data', key: MERK, value: l }); this._liste = l; return true; } catch { const f = this._q('.fe'); if (f) f.textContent = this._t('Speichern hat nicht geklappt.', 'Saving failed.'); return false; } }
  async _laden() {
    try {
      const [d, u] = await Promise.all([this._h.callWS({ type: 'recorder/statistics_during_period', start_time: new Date(Date.now() - this._c.days * 864e5).toISOString(), statistic_ids: [...Object.values(this._p), this._c.car].filter(Boolean), period: '5minute', types: ['min', 'mean', 'max'] }), this._h.callWS({ type: 'frontend/get_user_data', key: MERK }).catch(() => ({}))]);
      this._liste = Array.isArray(u?.value) ? u.value : this._liste;
      this._e = rechne(Object.fromEntries(Object.entries(this._p).map(([k, e]) => [k, d[e]])), d[this._c.car], this._c.days); this._zeichne();
    } catch { this._q('.kopf').textContent = this._t('Die Verlaufsdaten sind gerade nicht erreichbar.', 'History data is not available right now.'); this._n = 540; }
  }
  _zeichne() {
    const t = (d, e) => this._t(d, e), nf = (x, n) => this._nf(x, n), e = this._e; if (!e) { this._q('.kopf').textContent = t('Noch zu wenig Daten. Es braucht mindestens einen Tag.', 'Not enough data yet. At least one day is needed.'); return; }
    const jahr = t(' im Jahr', ' per year'), viele = Object.keys(this._p).length > 1, T = e.teile;
    const z = (n, b, k, kr, p, c = '') => `<div class="z ${c}"><span>${n}</span><b>${b}</b><small>${k}</small><small>${kr}</small>${p == null ? '' : `<i style="--p:${Math.round(p)}%"></i>`}</div>`;
    this._q('.kopf').textContent = t(`Etwa ${nf(e.gesamt, 1)} kWh am Tag, das wären ${this._eur(e.gesamt)} im Jahr, ohne Grundgebühr. Berechnet aus den letzten ${nf(e.tage)} Tagen.`, `About ${nf(e.gesamt, 1)} kWh a day, that would be ${this._eur(e.gesamt)} a year without the base fee. Based on the last ${nf(e.tage)} days.`);
    this._q('.wo').innerHTML = `<h2>${t('Wofür das Geld draufgeht', 'Where the money goes')}</h2>` + [[t('Läuft immer', 'Always on'), T.dauer, t(`${nf(e.dauerW)} W, Tag und Nacht`, `${nf(e.dauerW)} W, day and night`)], [t('Große Geräte', 'Large appliances'), T.gross, t('alles ab 800 W, z. B. Kochen, Waschen, Spülen', 'anything from 800 W, e.g. cooking, washing')], [t('Springt an und aus', 'Cycling'), T.takt, t('auch nachts, typisch für Kühlgeräte', 'also at night, typical for fridges')], [t('Licht, Fernseher, Kleines', 'Lights, TV, small things'), T.rest, t('was sonst am Tag dazukommt', 'everything else during the day')], ...(this._c.car ? [[t('Auto', 'Car'), T.auto, t('an der Ladestation geladen', 'charged at home')]] : [])].sort((a, b) => b[1] - a[1]).map(([n, v, k]) => z(n, this._eur(v), k, nf(v, 1) + t(' kWh am Tag', ' kWh a day'), v / e.gesamt * 100)).join('');
    const bek = this._c.known.map(k => [k.name, k.entities.reduce((a, x) => a + (this._w(x) || 0), 0)]).filter(x => x[1] > 0), dau = this._liste.filter(x => x.st >= 24), offen = e.dauerW - bek.reduce((a, x) => a + x[1], 0) - dau.reduce((a, x) => a + x.w, 0);
    this._q('.im').innerHTML = `<h2>${t('Läuft immer', 'Always on')}: ${nf(e.dauerW)} W</h2>` + (offen > 5 ? z(t('Noch ungeklärt', 'Still unknown'), nf(offen) + ' W', t('Hier lohnt sich die Suchhilfe', 'Use "Find a device" for this'), this._eur(offen * .024) + jahr, null, 'un') : offen < -5 ? `<p class="s">${t('Die bekannten Werte ergeben zusammen mehr als gemessen. Einzelne sind also zu hoch.', 'The known values add up to more than measured, so some are too high.')}</p>` : '') + bek.map(([n, w]) => z(esc(n), nf(w) + ' W', t('laut Home Assistant', 'from Home Assistant'), this._eur(w * .024) + jahr)).join('') + (viele ? `<div class="ph">${Object.keys(this._p).map(k => `<div><small>Phase ${k.slice(1)}</small><b>${nf(e.ph[k].basis)} W</b></div>`).join('')}</div><p class="s">${t('Die Phasen sind getrennte Stromkreise im Haus.', 'Phases are separate circuits in the house.')}</p>` : '') + (this._liste.length ? `<h2 style="margin-top:16px">${t('Von dir gemessen', 'Measured by you')}</h2>` + this._liste.map((x, i) => `<div class="z"><span>${esc(x.n)}</span><b>${nf(x.w)} W <button class="x" data-a="weg" data-i="${i}" aria-label="${esc(x.n)} ${t('entfernen', 'remove')}">✕</button></b><small>${nf(x.st, x.st % 1 ? 1 : 0)} ${t('Std. am Tag', 'hours a day')}</small><small>${this._eur(x.w * x.st / 1000)}${jahr}</small></div>`).join('') : '');
    const g = e.gross.slice(0, 7), mx = g[0]?.kwh || 1, L = this._lang;
    this._q('.gg').innerHTML = `<h2>${t(`Größte Verbraucher der letzten ${nf(this._c.days)} Tage`, `Largest runs in the last ${nf(this._c.days)} days`)}</h2>` + (g.map(x => { const v = new Date(x.von), m = Math.round((x.bis - x.von) / 6e4) + 5; return z(`${v.toLocaleDateString(L, { weekday: 'short', day: 'numeric', month: 'numeric' })} ${v.toLocaleTimeString(L, { hour: '2-digit', minute: '2-digit' })}`, this._geld(x.kwh * this._preis(), 2), t(`${m} Minuten, bis ${nf(x.max / 1000, 1)} kW`, `${m} minutes, up to ${nf(x.max / 1000, 1)} kW`) + (viele ? `, Phase ${x.p.slice(1)}` : ''), nf(x.kwh, 1) + ' kWh', x.kwh / mx * 100); }).join('') || `<p class="s">${t('Keine größeren Läufe.', 'No larger runs.')}</p>`);
    const sm = Math.max(...e.stunden, 1);
    this._q('.tg').innerHTML = `<h2>${t('Ein normaler Tag', 'A normal day')}</h2><p class="s">${t(`Durchschnitt je Stunde, höchster Wert ${nf(sm)} W. Blau ist, was immer läuft.`, `Average per hour, highest value ${nf(sm)} W. Blue is always on.`)}</p><div class="st" role="img" aria-label="${t('Durchschnittlicher Verbrauch je Stunde', 'Average use per hour')}">${e.stunden.map((v, i) => `<div title="${i}:00 – ${nf(v)} W"><u style="height:${v / sm * 100}%;--d:${Math.min(100, e.dauerW / Math.max(v, 1) * 100)}%"></u><span>${i % 6 ? '' : i}</span></div>`).join('')}</div>`;
  }
}
customElements.get('stromfresser-card') || customElements.define('stromfresser-card', StromfresserCard);
(window.customCards = window.customCards || []).push({ type: 'stromfresser-card', name: 'Stromfresser', description: 'Zeigt, wofür der Strom draufgeht / Shows where your power goes' });

// Rechenteil: zerlegt die Zählerwerte (5-Minuten-Statistik je Phase) in Dauerlast, Taktendes, große Geräte und Rest. Keine KI, nur Rechnen.
const MIN5 = 3e5;
const quant = (a, q) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0; };
const mit = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
export function rechne(stat, lade, tage = 7, jetzt = Date.now()) {
  const PH = Object.keys(stat);
  const ab = jetzt - tage * 864e5, laden = new Map((lade || []).map(x => [+x.start, x.mean || 0]));
  const erg = { ph: {}, gross: [], tage: 0 }, slots = new Map();
  PH.forEach(p => { for (const x of stat[p] || []) if (+x.start >= ab && x.mean != null) { const s = slots.get(+x.start) || {}; s[p] = x; slots.set(+x.start, s); } });
  const voll = [...slots].filter(([, s]) => PH.every(p => s[p])).sort((a, b) => a[0] - b[0]);
  if (voll.length < 288) return null;
  erg.tage = voll.length / 288;
  const jeTag = wmin => wmin * 5 / 60 / 1000 / erg.tage; // Summe W·Slots -> kWh je Tag
  // Auto von der Phase abziehen, auf der es gerade am meisten zieht
  const w = voll.map(([t, s]) => { const m = PH.map(p => s[p].mean), a = laden.get(t) || 0; if (a > 50) { const i = m.indexOf(Math.max(...m)); m[i] = Math.max(0, m[i] - a); } return { t, m, mx: PH.map(p => s[p].max), auto: a }; });
  const nacht = w.filter(x => { const h = new Date(x.t).getHours(); return h >= 1 && h < 5; });
  let dauer = 0, takt = 0, gross = 0, rest = 0;
  PH.forEach((p, i) => {
    const basis = quant(voll.map(([, s]) => s[p].min), .05), takte = Math.max(0, mit(nacht.map(x => x.m[i]).filter(v => v < basis + 250)) - basis);
    let g = 0, r = 0, lauf = null;
    for (const x of w) {
      const ueber = Math.max(0, x.m[i] - basis - takte);
      if (x.mx[i] >= 800 && x.auto <= 50) {
        g += ueber;
        if (lauf && x.t - lauf.bis <= 3 * MIN5) { lauf.bis = x.t; lauf.kwh += ueber / 12e3; lauf.max = Math.max(lauf.max, x.mx[i]); } else { lauf = { p, von: x.t, bis: x.t, kwh: ueber / 12e3, max: x.mx[i] }; erg.gross.push(lauf); }
      } else r += x.m[i] - basis - takte;
    }
    erg.ph[p] = { basis, takt: takte }; dauer += basis; takt += takte; gross += g; rest += r;
  });
  erg.auto = jeTag(w.reduce((a, x) => a + x.auto, 0));
  erg.dauerW = dauer; erg.taktW = takt;
  erg.teile = { dauer: dauer * .024, takt: takt * .024, gross: jeTag(gross), rest: Math.max(0, jeTag(rest)), auto: erg.auto };
  erg.gesamt = Object.values(erg.teile).reduce((a, b) => a + b, 0);
  erg.gross = erg.gross.filter(x => x.kwh >= .15).sort((a, b) => b.kwh - a.kwh);
  erg.stunden = Array.from({ length: 24 }, (_, h) => mit(w.filter(x => new Date(x.t).getHours() === h).map(x => x.m.reduce((a, b) => a + b, 0))));
  return erg;
}

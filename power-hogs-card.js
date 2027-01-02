// Power hogs: a Home Assistant card that shows where your power goes. MIT license.
// Runs in the browser only and sends nothing out.
const STORE = 'power-hogs';
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; }, num = v => { const n = parseFloat(v); return isFinite(n) ? n : null; };
const CSS = `:host{display:block}*{box-sizing:border-box;margin:0}
.w{--bg:#fff;--ink:#14181b;--sec:#626b72;--li:#e3e7ea;--fl:#f1f4f6;--ak:#0b66e4;--on:#fff;--bar:#cfd7dd;--rot:#b3261e;background:var(--bg);color:var(--ink);font:400 16px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-variant-numeric:tabular-nums;padding:18px 18px 28px;border-radius:var(--ha-card-border-radius,12px)}
.w.dark{--bg:#0f1214;--ink:#f3f5f6;--sec:#9ba4ab;--li:#262b2f;--fl:#1c2124;--ak:#5aa5ff;--on:#08111c;--bar:#38434c;--rot:#ff8a80}
.in{max-width:1040px;margin:0 auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,400px),1fr));gap:26px 44px;align-items:start}.hd{grid-column:1/-1;display:flex;justify-content:space-between;gap:16px;align-items:end;flex-wrap:wrap}
.sp{display:grid;grid-template-columns:minmax(0,1fr);gap:26px}section{min-width:0}.se{border-top:1px solid var(--li);padding-top:12px}h1{font-size:34px;line-height:1.1;font-weight:600;letter-spacing:-.02em}h2{font-size:17px;font-weight:600;margin-bottom:6px}.s,small{color:var(--sec);font-size:14px}.hd .r{text-align:right}.hd .r b{font-size:34px;font-weight:600;line-height:1.1}
.z{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 14px;padding:7px 0}.z b{font-weight:500;text-align:right;white-space:nowrap}.z small{overflow-wrap:anywhere}.z small:last-of-type{text-align:right}.z i{grid-column:1/-1;height:8px;border-radius:4px;background:var(--li);overflow:hidden;margin-top:3px}.z i:before{content:"";display:block;height:100%;width:var(--p);background:var(--ak);border-radius:4px}.z.un b,.z.un span{font-weight:600}
.ph{display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:10px;margin:10px 0 4px}.ph div{background:var(--fl);border-radius:12px;padding:10px 12px}.ph b{display:block;font-size:20px;font-weight:600}
.st{display:flex;height:120px;gap:3px;margin-top:10px}.st div{flex:1;min-width:0;display:grid;grid-template:minmax(0,1fr) 20px/100%;justify-items:center}.st u{width:100%;align-self:end;background:linear-gradient(to top,var(--ak) var(--d),var(--bar) var(--d));border-radius:3px 3px 0 0}.st span{font-size:12px;color:var(--sec);width:0;display:flex;justify-content:center;align-self:end}
button,input{font:inherit;color:inherit}button{min-height:44px;border:0;border-radius:12px;padding:0 18px;background:var(--fl);font-weight:600;cursor:pointer}button.ha{background:var(--ak);color:var(--on)}button.x{min-height:32px;min-width:32px;padding:0 9px;font-weight:400;color:var(--sec);background:none}button:focus-visible,input:focus-visible{outline:2px solid var(--ak);outline-offset:2px}button:disabled{opacity:.45;cursor:default}
.kn{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.gr{font-size:40px;font-weight:600;letter-spacing:-.03em;line-height:1.15}form{display:grid;grid-template-columns:minmax(0,1fr) 96px;gap:8px;margin-top:12px}form label{font-size:14px;color:var(--sec);display:grid;gap:4px}form input{width:100%;height:44px;border:1px solid var(--li);border-radius:12px;background:var(--fl);padding:0 12px;color:var(--ink);font-size:16px}
.kl{background:var(--fl);border-radius:16px;padding:16px;margin-top:10px}.fe{color:var(--rot)}[hidden]{display:none!important}`;
class PowerHogsCard extends HTMLElement {
  setConfig(c) {
    if (!c?.power) throw new Error('power-hogs-card: "power" is missing (a sensor in W)');
    const ph = c.phases?.length ? [].concat(c.phases) : [c.power];
    this._c = { days: 7, price: .30, ...c, known: (c.known || []).map(k => ({ name: k.name || '?', entities: [].concat(k.entities || k.entity || []) })) };
    this._c.days = Math.min(10, Math.max(1, +this._c.days || 7));
    this._p = Object.fromEntries(ph.map((e, i) => ['l' + (i + 1), e]));
    this._n = 0;
  }
  static getStubConfig(h) { const e = Object.values(h?.states || {}).find(s => s.attributes.device_class === 'power'); return { power: e?.entity_id || 'sensor.power' }; }
  get _lang() { return this._h?.locale?.language || this._h?.language || 'en'; }
  _nf(x, n = 0) { return (+x).toLocaleString(this._lang, { minimumFractionDigits: n, maximumFractionDigits: n }); }
  _money(x, n = 0) { return (+x).toLocaleString(this._lang, { style: 'currency', currency: this._h?.config?.currency || 'EUR', minimumFractionDigits: n, maximumFractionDigits: n }); }
  getCardSize() { return 12; }
  set hass(h) { const first = !this._h; this._h = h; if (this._r) { if (first) { this._frame(); this._n = 0; this._tick(); } this._live(); } }
  connectedCallback() {
    if (!this._r) {
      this._r = this.attachShadow({ mode: 'open' }); this._probe = { s: 0 }; this._buf = []; this._saved = [];
      this._q = s => this._r.querySelector(s);
      this._r.addEventListener('click', e => { const b = e.target.closest('button[data-a]'); if (b) this._click(b.dataset.a, b.dataset.i); });
      this._r.addEventListener('submit', e => { e.preventDefault(); const f = e.target, n = f.n.value.trim(), st = Math.min(24, Math.max(0, parseFloat(f.st.value.replace(',', '.')) || 0)); if (n) this._save([...this._saved, { n: n.slice(0, 60), w: Math.round(this._probe.d * 10) / 10, p: this._probe.p, st }]).then(ok => { if (ok) { this._probe = { s: 0 }; this._finder(); this._draw(); } }); });
    }
    this._frame(); clearInterval(this._iv); this._n = 0; this._iv = setInterval(() => this._tick(), 1000); this._tick(); if (this._h) this._live();
  }
  _frame() {
    this._r.innerHTML = `<style>${CSS}</style><div class="w"><div class="in"><section class="hd"><div><h1>${esc(this._c?.title || 'Power hogs')}</h1><p class="s summary">Loading …</p></div><div class="r"><b class="now">–</b><p class="s">right now</p></div></section><div class="sp"><section class="se split"></section><section class="se base"></section></div><div class="sp"><section class="se finder"><h2>Find a device</h2><div class="finder-body" aria-live="polite"></div></section><section class="se day"></section><section class="se runs"></section></div></div></div>`;
    this._finder(); if (this._e) this._draw();
  }
  disconnectedCallback() { clearInterval(this._iv); }
  _w(e) { const s = this._h?.states[e]; return s ? num(s.state) : null; }
  _price() { const p = this._c.price; return typeof p === 'string' && p.includes('.') && isNaN(p) ? this._w(p) || .30 : +p || .30; }
  _perYear(kwhPerDay) { return this._money(kwhPerDay * 365 * this._price()); }
  _fresh() { const s = this._h?.states[this._c.power]; return s && num(s.state) != null && Date.now() - new Date(s.last_reported || s.last_updated) < 6e5; }
  _live() { this._q('.w').classList.toggle('dark', !!this._h.themes?.darkMode); const w = this._w(this._c.power); this._q('.now').textContent = this._fresh() ? this._nf(w) + ' W' : 'no data'; }
  _tick() {
    if (!this._h) return;
    if (this._n % 600 === 0) this._load(); this._n++;
    this._buf.push({ t: Date.now(), ...Object.fromEntries(Object.entries(this._p).map(([k, e]) => [k, this._w(e)])) }); if (this._buf.length > 40) this._buf.shift();
    const m = this._probe; if (m.s === 1 || m.s === 2) { m.r = Math.max(0, m.until - Date.now()); if (m.s === 1 && !m.r) { m.base = this._median(); m.s = 2; this._finder(); } else if (m.s === 1) { const z = this._q('.rest'); if (z) z.textContent = Math.ceil(m.r / 1000); } else this._diff(); }
  }
  _median() { const l = this._buf.slice(-20), o = {}; for (const k of Object.keys(this._p)) { const v = l.map(x => x[k]).filter(x => x != null); o[k] = { m: med(v) ?? 0, r: v.length ? (Math.max(...v) - Math.min(...v)) / 2 : 0 }; } return o; }
  _change() { const j = this._median(), b = this._probe.base, l = Object.keys(this._p).map(k => ({ p: k, d: j[k].m - b[k].m, r: Math.max(3, b[k].r) })).sort((x, y) => Math.abs(y.d) / y.r - Math.abs(x.d) / x.r); return l[0]; }
  _diff() { const u = this._change(), z = this._q('.diff'); if (z) z.textContent = (u.d > 0 ? '+' : u.d < 0 ? '−' : '') + this._nf(Math.abs(u.d)) + ' W'; }
  async _click(a, i) {
    if (a === 'start') { this._probe = { s: 1, until: Date.now() + 25e3 }; this._buf = []; } else if (a === 'done') { const u = this._change(); this._probe = { s: 3, d: Math.abs(u.d), p: u.p, clear: Math.abs(u.d) >= u.r }; } else if (a === 'cancel') this._probe = { s: 0 };
    else if (a === 'remove') { await this._save(this._saved.filter((_, k) => k !== +i)); return this._draw(); }
    this._finder();
  }
  _finder() {
    const m = this._probe, b = this._q('.finder-body'); if (!b) return;
    const cancel = `<button data-a="cancel">Cancel</button>`, multi = Object.keys(this._p).length > 1;
    const s = [`<p>Find out what a single device uses. No meter needed, just its switch or plug.</p><div class="kn"><button class="ha" data-a="start">Start measuring</button></div>`,
      `<p>Please do not switch anything right now.</p><p class="gr"><span class="rest">25</span> <small>seconds</small></p><div class="kn">${cancel}</div>`,
      `<p>Now switch the device <b>off</b> (or on). Wait about 30 seconds until the number is steady.</p><p class="gr diff">0 W</p><div class="kn"><button class="ha" data-a="done">Done</button>${cancel}</div>`][m.s];
    b.innerHTML = `<div class="kl">${s ?? (m.clear ? `<p class="gr">${this._nf(m.d)} W</p><p>${multi ? `On phase ${m.p.slice(1)}. ` : ''}If it runs all the time, that costs <b>${this._perYear(m.d * .024)}</b> per year.</p><p class="s">Fridges switch on their own. If in doubt, measure twice.</p><form><label>Name<input name="n" maxlength="60" required autocomplete="off" placeholder="e.g. freezer"></label><label>Hours a day<input name="st" inputmode="decimal" value="24"></label><button class="ha">Save</button><button type="button" data-a="cancel">Discard</button></form>` : `<p><b>No clear difference.</b> The device uses very little, or something else switched at the same time.</p><div class="kn"><button class="ha" data-a="start">Try again</button>${cancel}</div>`)}<p class="fe" role="alert"></p></div>`;
  }
  async _save(l) { try { await this._h.callWS({ type: 'frontend/set_user_data', key: STORE, value: l }); this._saved = l; return true; } catch { const f = this._q('.fe'); if (f) f.textContent = 'Saving failed.'; return false; } }
  async _load() {
    try {
      const [d, u] = await Promise.all([this._h.callWS({ type: 'recorder/statistics_during_period', start_time: new Date(Date.now() - this._c.days * 864e5).toISOString(), statistic_ids: [...Object.values(this._p), this._c.car].filter(Boolean), period: '5minute', types: ['min', 'mean', 'max'] }), this._h.callWS({ type: 'frontend/get_user_data', key: STORE }).catch(() => ({}))]);
      this._saved = Array.isArray(u?.value) ? u.value : this._saved;
      this._e = analyse(Object.fromEntries(Object.entries(this._p).map(([k, e]) => [k, d[e]])), d[this._c.car], this._c.days); this._draw();
    } catch { this._q('.summary').textContent = 'History data is not available right now.'; this._n = 540; }
  }
  _draw() {
    const nf = (x, n) => this._nf(x, n), e = this._e; if (!e) { this._q('.summary').textContent = 'Not enough data yet. At least one day is needed.'; return; }
    const perYear = ' per year', multi = Object.keys(this._p).length > 1, T = e.parts;
    const z = (n, b, k, right, p, c = '') => `<div class="z ${c}"><span>${n}</span><b>${b}</b><small>${k}</small><small>${right}</small>${p == null ? '' : `<i style="--p:${Math.round(p)}%"></i>`}</div>`;
    this._q('.summary').textContent = `About ${nf(e.total, 1)} kWh a day, that would be ${this._perYear(e.total)} a year without the base fee. Based on the last ${nf(e.days)} days.`;
    this._q('.split').innerHTML = `<h2>Where the money goes</h2>` + [['Always on', T.always, `${nf(e.alwaysW)} W, day and night`], ['Large appliances', T.large, 'anything from 800 W, e.g. cooking, washing'], ['Cycling', T.cycling, 'also at night, typical for fridges'], ['Lights, TV, small things', T.rest, 'everything else during the day'], ...(this._c.car ? [['Car', T.car, 'charged at home']] : [])].sort((a, b) => b[1] - a[1]).map(([n, v, k]) => z(n, this._perYear(v), k, nf(v, 1) + ' kWh a day', v / e.total * 100)).join('');
    const known = this._c.known.map(k => [k.name, k.entities.reduce((a, x) => a + (this._w(x) || 0), 0)]).filter(x => x[1] > 0), always24 = this._saved.filter(x => x.st >= 24), unknown = e.alwaysW - known.reduce((a, x) => a + x[1], 0) - always24.reduce((a, x) => a + x.w, 0);
    this._q('.base').innerHTML = `<h2>Always on: ${nf(e.alwaysW)} W</h2>` + (unknown > 5 ? z('Still unknown', nf(unknown) + ' W', 'Use "Find a device" for this', this._perYear(unknown * .024) + perYear, null, 'un') : unknown < -5 ? `<p class="s">The known values add up to more than measured, so some are too high.</p>` : '') + known.map(([n, w]) => z(esc(n), nf(w) + ' W', 'from Home Assistant', this._perYear(w * .024) + perYear)).join('') + (multi ? `<div class="ph">${Object.keys(this._p).map(k => `<div><small>Phase ${k.slice(1)}</small><b>${nf(e.ph[k].base)} W</b></div>`).join('')}</div><p class="s">Phases are separate circuits in the house.</p>` : '') + (this._saved.length ? `<h2 style="margin-top:16px">Measured by you</h2>` + this._saved.map((x, i) => `<div class="z"><span>${esc(x.n)}</span><b>${nf(x.w)} W <button class="x" data-a="remove" data-i="${i}" aria-label="${esc(x.n)} remove">✕</button></b><small>${nf(x.st, x.st % 1 ? 1 : 0)} hours a day</small><small>${this._perYear(x.w * x.st / 1000)}${perYear}</small></div>`).join('') : '');
    const g = e.large.slice(0, 7), mx = g[0]?.kwh || 1, L = this._lang;
    this._q('.runs').innerHTML = `<h2>${`Largest runs in the last ${nf(this._c.days)} days`}</h2>` + (g.map(x => { const v = new Date(x.from), m = Math.round((x.until - x.from) / 6e4) + 5; return z(`${v.toLocaleDateString(L, { weekday: 'short', day: 'numeric', month: 'numeric' })} ${v.toLocaleTimeString(L, { hour: '2-digit', minute: '2-digit' })}`, this._money(x.kwh * this._price(), 2), `${m} minutes, up to ${nf(x.max / 1000, 1)} kW` + (multi ? `, Phase ${x.p.slice(1)}` : ''), nf(x.kwh, 1) + ' kWh', x.kwh / mx * 100); }).join('') || `<p class="s">No larger runs.</p>`);
    const sm = Math.max(...e.hours, 1);
    this._q('.day').innerHTML = `<h2>A normal day</h2><p class="s">${`Average per hour, highest value ${nf(sm)} W. Blue is always on.`}</p><div class="st" role="img" aria-label="Average use per hour">${e.hours.map((v, i) => `<div title="${i}:00 – ${nf(v)} W"><u style="height:${v / sm * 100}%;--d:${Math.min(100, e.alwaysW / Math.max(v, 1) * 100)}%"></u><span>${i % 6 ? '' : i}</span></div>`).join('')}</div>`;
  }
}
customElements.get('power-hogs-card') || customElements.define('power-hogs-card', PowerHogsCard);
(window.customCards = window.customCards || []).push({ type: 'power-hogs-card', name: 'Power hogs', description: 'Shows where your power goes, using only your main meter' });

// Calculation: splits the meter readings (5-minute statistics per phase) into always-on, cycling, large appliances and the rest.
const MIN5 = 3e5;
const quantile = (a, q) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0; };
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
export function analyse(stat, carStat, days = 7, now = Date.now()) {
  const PH = Object.keys(stat);
  const since = now - days * 864e5, carAt = new Map((carStat || []).map(x => [+x.start, x.mean || 0]));
  const out = { ph: {}, large: [], days: 0 }, slots = new Map();
  PH.forEach(p => { for (const x of stat[p] || []) if (+x.start >= since && x.mean != null) { const s = slots.get(+x.start) || {}; s[p] = x; slots.set(+x.start, s); } });
  const full = [...slots].filter(([, s]) => PH.every(p => s[p])).sort((a, b) => a[0] - b[0]);
  if (full.length < 288) return null;
  out.days = full.length / 288;
  const perDay = wsum => wsum * 5 / 60 / 1000 / out.days; // sum of W per slot -> kWh per day
  // The wallbox sensor measures total charging power, not power on each phase.
  // Estimate the allocation across phases; subtract each watt only once.
  const bases = PH.map(p => quantile(full.map(([, s]) => s[p].min), .05));
  const w = full.map(([t, s]) => {
    const m = PH.map(p => s[p].mean), reported = carAt.get(t);
    const order = PH.map((_, i) => i).sort((i, j) => (m[j] - bases[j]) - (m[i] - bases[i]));
    let remaining = Number.isFinite(reported) ? Math.max(0, reported) : 0, car = 0;
    const subtract = (i, available) => {
      const amount = Math.min(remaining, Math.max(0, available));
      m[i] -= amount; remaining -= amount; car += amount;
    };
    // Prefer load above the normal baseload, then use any remaining measured load.
    for (const i of order) subtract(i, Math.min(m[i], m[i] - bases[i]));
    for (const i of order) subtract(i, m[i]);
    // Never attribute more charging power than was measured on the supply.
    return { t, m, mx: PH.map(p => s[p].max), car };
  });
  const night = w.filter(x => { const h = new Date(x.t).getHours(); return h >= 1 && h < 5; });
  let always = 0, cycling = 0, alwaysEnergy = 0, cyclingEnergy = 0, large = 0, rest = 0;
  PH.forEach((p, i) => {
    const base = Math.max(0, quantile(full.map(([, s], j) => s[p].min - (s[p].mean - w[j].m[i])), .05)), cyc = Math.max(0, mean(night.map(x => x.m[i]).filter(v => v < base + 250)) - base);
    let g = 0, r = 0, run = null;
    for (const x of w) {
      // Allocate only the non-car power actually available in this interval.
      const baseHere = Math.min(base, Math.max(0, x.m[i]));
      const cycHere = Math.min(cyc, Math.max(0, x.m[i] - baseHere));
      alwaysEnergy += baseHere; cyclingEnergy += cycHere;
      const above = Math.max(0, x.m[i] - baseHere - cycHere);
      if (x.mx[i] >= 800 && x.car <= 50) {
        g += above;
        if (run && x.t - run.until <= 3 * MIN5) { run.until = x.t; run.kwh += above / 12e3; run.max = Math.max(run.max, x.mx[i]); } else { run = { p, from: x.t, until: x.t, kwh: above / 12e3, max: x.mx[i] }; out.large.push(run); }
      } else r += x.m[i] - baseHere - cycHere;
    }
    out.ph[p] = { base, cycling: cyc }; always += base; cycling += cyc; large += g; rest += r;
  });
  out.car = perDay(w.reduce((a, x) => a + x.car, 0));
  out.alwaysW = always; out.cyclingW = cycling;
  out.parts = { always: perDay(alwaysEnergy), cycling: perDay(cyclingEnergy), large: perDay(large), rest: Math.max(0, perDay(rest)), car: out.car };
  out.total = Object.values(out.parts).reduce((a, b) => a + b, 0);
  out.large = out.large.filter(x => x.kwh >= .15).sort((a, b) => b.kwh - a.kwh);
  out.hours = Array.from({ length: 24 }, (_, h) => mean(w.filter(x => new Date(x.t).getHours() === h).map(x => x.m.reduce((a, b) => a + b, 0))));
  return out;
}

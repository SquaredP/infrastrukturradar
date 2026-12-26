/* Rechen- und Hilfsfunktionen ohne Abhängigkeit von Karte oder Seite (testbar mit node --test) */
export const RAD = Math.PI / 180;
const R = 6371008.8;

/* Entfernung in Metern (Großkreis) */
export function dist(a, b) {
  const dp = (b[0] - a[0]) * RAD, dl = (b[1] - a[1]) * RAD;
  const s = Math.sin(dp / 2) ** 2 + Math.cos(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}
/* Anfangskurs von a nach b in Grad */
export function bearing(a, b) {
  const y = Math.sin((b[1] - a[1]) * RAD) * Math.cos(b[0] * RAD);
  const x = Math.cos(a[0] * RAD) * Math.sin(b[0] * RAD) - Math.sin(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.cos((b[1] - a[1]) * RAD);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}
/* Punkt in d Metern Entfernung mit Kurs brg */
export function dest(a, brg, d) {
  const p1 = a[0] * RAD, l1 = a[1] * RAD, t = brg * RAD, q = d / R;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(q) + Math.cos(p1) * Math.sin(q) * Math.cos(t));
  const l2 = l1 + Math.atan2(Math.sin(t) * Math.sin(q) * Math.cos(p1), Math.cos(q) - Math.sin(p1) * Math.sin(p2));
  return [p2 / RAD, ((l2 / RAD + 540) % 360) - 180];
}
const WIND = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'];
const WINDLANG = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'];
export const compass = b => WIND[Math.round(((b % 360) + 360) % 360 / 45) % 8];
export const compassLong = b => WINDLANG[Math.round(((b % 360) + 360) % 360 / 45) % 8];

/* Google-Polyline mit einstellbarer Genauigkeit (Transitous liefert 3 bis 7 Nachkommastellen) */
export function decodePolyline(str, precision) {
  const f = 10 ** (precision == null ? 5 : precision), out = [];
  let i = 0, lat = 0, lon = 0;
  while (i < str.length) {
    for (const which of [0, 1]) {
      let r = 0, s = 0, b;
      do { b = str.charCodeAt(i++) - 63; r += (b & 31) * 2 ** s; s += 5; } while (b >= 32 && i < str.length);
      const d = r % 2 ? -(r + 1) / 2 : r / 2;
      if (which === 0) lat += d; else lon += d;
    }
    out.push([lat / f, lon / f]);
  }
  return out;
}
export function cumulative(c) { const o = [0]; for (let i = 1; i < c.length; i++) o.push(o[i - 1] + dist(c[i - 1], c[i])); return o; }
/* Punkt bei Anteil f (0..1) einer Linie */
export function along(coords, cum, f) {
  if (!coords.length) return null;
  const t = cum[cum.length - 1] * Math.max(0, Math.min(1, f));
  let j = 0; while (j < cum.length - 2 && cum[j + 1] < t) j++;
  if (coords.length < 2) return coords[0];
  const seg = cum[j + 1] - cum[j], k = seg > 0 ? (t - cum[j]) / seg : 0;
  return [coords[j][0] + (coords[j + 1][0] - coords[j][0]) * k, coords[j][1] + (coords[j + 1][1] - coords[j][1]) * k];
}
/* Überlappende Beschriftungen ausblenden: Reihenfolge = Vorrang */
export function declutter(items) {
  const boxes = [], out = [];
  for (const it of items) {
    const hit = boxes.some(b => Math.abs(b.x - it.x) * 2 < b.w + it.w && Math.abs(b.y - it.y) * 2 < b.h + it.h);
    out.push(!hit); if (!hit) boxes.push(it);
  }
  return out;
}
/* Liegt der Ausschnitt b ganz in a? */
export const covers = (a, b) => !!a && a.s <= b.s && a.w <= b.w && a.n >= b.n && a.e >= b.e;
export const inBox = (b, lat, lon) => lat >= b.s && lat <= b.n && lon >= b.w && lon <= b.e;
export function tileKeys(b, step) {
  const o = [];
  for (let la = Math.floor(b.s / step) * step; la <= b.n; la += step) for (let lo = Math.floor(b.w / step) * step; lo <= b.e; lo += step) o.push(la + '_' + lo);
  return o;
}
/* einfache CSV ohne Zeilenumbrüche in Feldern (CelesTrak) */
export function parseCsv(txt) {
  const l = txt.trim().split(/\r?\n/), h = l.shift().split(',');
  return l.map(r => { const c = r.split(','); return Object.fromEntries(h.map((k, i) => [k, c[i]])); });
}

/* ---- Text ---- */
export const nf = (v, d = 0) => Number(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
export const hhmm = t => t == null || isNaN(t) ? '–' : new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
export const km = m => m < 950 ? nf(Math.round(m / 50) * 50) + ' m' : nf(m / 1000, m < 9950 ? 1 : 0) + ' km';
export const kmh = ms => nf(ms * 3.6) + ' km/h';
export function ago(ts) { const s = Math.max(0, (Date.now() - ts) / 1000); return s < 60 ? 'gerade eben' : s < 5400 ? 'vor ' + Math.round(s / 60) + ' min' : s < 172800 ? 'vor ' + Math.round(s / 3600) + ' h' : 'vor ' + Math.round(s / 86400) + ' Tagen'; }
export const num = v => typeof v === 'number' && isFinite(v) ? v : null;
export const ms = s => { const t = Date.parse(s); return isNaN(t) ? null : t; };
/* „MANNHEIM“ -> „Mannheim“, „KÖLN-DEUTZ“ -> „Köln-Deutz“ */
export const title = s => String(s || '').toLowerCase().replace(/(^|[\s\-/(.])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());

/* ---- Abruf ---- */
export async function getJSON(url, { signal, timeout = 20000, text = false } = {}) {
  const ctl = new AbortController(); let late = false;
  const t = setTimeout(() => { late = true; ctl.abort(); }, timeout);
  const stop = () => ctl.abort();
  if (signal) { if (signal.aborted) ctl.abort(); signal.addEventListener('abort', stop); }
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) { const e = new Error(r.status === 429 ? 'zu viele Anfragen' : 'Fehler ' + r.status); e.status = r.status; throw e; }
    return text ? await r.text() : await r.json();
  } catch (e) {
    if (late) throw new Error('Zeitüberschreitung');
    if (e.name === 'TypeError') throw new Error('keine Verbindung');
    throw e;
  } finally { clearTimeout(t); if (signal) signal.removeEventListener('abort', stop); }
}
/* höchstens n Abrufe gleichzeitig; Fehler einzelner Abrufe ergeben null */
export async function pool(list, n, fn) {
  const out = new Array(list.length); let i = 0, fails = 0, err = null;
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => {
    while (i < list.length) { const k = i++; try { out[k] = await fn(list[k]); } catch (e) { if (e.name === 'AbortError') throw e; out[k] = null; fails++; err = e; } }
  }));
  if (list.length && fails === list.length) throw err;
  return out;
}

/* ---- Speicher im Browser (kann fehlen oder voll sein) ---- */
export const store = {
  get(k, d) { try { const v = localStorage.getItem('ir.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('ir.' + k, JSON.stringify(v)); } catch { /* voll oder gesperrt */ } }
};
/* DOM-Element; Text immer über textContent, fremde Daten werden nie als HTML gelesen */
export function el(tag, cls, ...kids) {
  const e = document.createElement(tag); if (cls) e.className = cls;
  for (const k of kids) if (k != null && k !== false) e.append(k);
  return e;
}
export function svg(path, box = 24, cls) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 ' + box + ' ' + box); s.setAttribute('aria-hidden', 'true'); if (cls) s.setAttribute('class', cls);
  p.setAttribute('d', path); p.setAttribute('fill-rule', 'evenodd'); s.append(p); return s;
}
export function link(text, href, cls) { const a = el('a', cls, text); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; }

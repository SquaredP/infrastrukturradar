/* Infrastrukturradar: Karte, Interessen, Blatt. Die Fachlogik je Interesse steht in js/interessen/, die Lizenzen in js/quellen.js. */
import { el, svg, link, store, getJSON, dist, bearing, compass, km, hhmm, nf, declutter, covers, inBox } from './util.js';
import { QUELLEN, AMPEL } from './quellen.js';
import luft from './interessen/luft.js';
import wasser from './interessen/wasser.js';
import bahn from './interessen/bahn.js';
import strasse from './interessen/strasse.js';
import energie from './interessen/energie.js';
import wetter from './interessen/wetter.js';
import weltraum from './interessen/weltraum.js';

const L = window.L, $ = id => document.getElementById(id);
const INTERESSEN = [luft, wasser, bahn, strasse, energie, wetter, weltraum];
const VERSION = document.querySelector('meta[name=app-version]').content;
const cfg = await getJSON('config.json');
const DUNKEL = matchMedia('(prefers-color-scheme:dark)');
const knopf = (txt, cls, fn) => { const b = el('button', cls, txt); b.type = 'button'; b.onclick = fn; return b; };

/* ---------- Zustand ---------- */
const Z = {
  gewaehlt: new Set(store.get('gewaehlt', [])),      // Interessen, die als Chip oben stehen
  aus: new Set(store.get('aus', [])),                // davon gerade ausgeblendet
  ebenen: store.get('ebenen', {}),                   // 'luft.metar' -> true/false, sonst Voreinstellung
  nurFrei: store.get('nurFrei', false), ort: store.get('ort', null), ich: null, bezug: null, radius: store.get('radius', 10),
  sel: null, blatt: null, offen: new Set()
};
/* Laufzeit je Ebene */
const E = new Map();
for (const i of INTERESSEN) for (const d of i.ebenen) E.set(i.id + '.' + d.id, { k: i.id + '.' + d.id, i, d, items: new Map(), marken: new Map(), box: null, z: 0, at: 0, err: null, laedt: false, pause: 0, folge: 0 });
const punkte = e => !!e.d.laden && !e.d.linien;
const erlaubt = e => !Z.nurFrei || e.d.src.every(s => QUELLEN[s].frei === 'ja');
const anWahl = e => Z.ebenen[e.k] ?? e.d.an;
const aktiv = e => Z.gewaehlt.has(e.i.id) && !Z.aus.has(e.i.id) && anWahl(e) && erlaubt(e);
const nah = e => map.getZoom() >= e.d.zoom - .01;

/* ---------- Karte ---------- */
const v = store.get('sicht', null) || { c: [cfg.start.lat, cfg.start.lon], z: cfg.start.zoom };
const map = L.map('map', { zoomControl: false, attributionControl: false, minZoom: 3, maxZoom: 18, zoomSnap: .5, worldCopyJump: true, tapHold: false }).setView(v.c, v.z);
const attr = L.control.attribution({ prefix: '<a href="#quellen">Alle Quellen</a>', position: 'bottomleft' }).addTo(map);
map.createPane('basis').style.zIndex = 150;
map.createPane('linien').style.zIndex = 380;
const leinwand = L.canvas({ pane: 'linien', padding: .3, tolerance: 8 });
const spurLayer = L.layerGroup().addTo(map);
let gl = null, glKaputt = null;
let ersatz = false;
/* Ohne WebGL: fertige Kartenbilder von basemap.de (nur Deutschland) */
function ersatzkarte() { ersatz = true; L.tileLayer(cfg.karteOhneWebGL, { pane: 'basis', maxZoom: 18, className: 'ersatz' }).on('load', () => { glKaputt = null; zeigeStatus(); }).on('tileerror', () => { glKaputt = 'Grundkarte nicht erreichbar'; zeigeStatus(); }).addTo(map); angaben(); }
async function grundkarte() {
  try {
    const m = await import('../vendor/maplibre/maplibre-gl.mjs'); window.maplibregl = m.default || m;
    await import('../vendor/maplibre/leaflet-maplibre-gl.js');
    const lay = L.maplibreGL({ style: DUNKEL.matches ? cfg.karteDunkel : cfg.karteHell, pane: 'basis', attributionControl: false, padding: .15 }).addTo(map);
    gl = lay.getMaplibreMap();
    gl.on('style.load', () => { /* deutsche Namen, wo es sie gibt */
      for (const l of gl.getStyle().layers) if (l.type === 'symbol' && l.layout && l.layout['text-field'] && /name/.test(JSON.stringify(l.layout['text-field'])))
        gl.setLayoutProperty(l.id, 'text-field', ['coalesce', ['get', 'name:de'], ['get', 'name:latin'], ['get', 'name']]);
    });
    gl.on('error', e => { if (e && e.error && !gl.isStyleLoaded() && !glKaputt) { glKaputt = 'Grundkarte nicht erreichbar'; zeigeStatus(); } });
    gl.on('load', () => { glKaputt = null; zeigeStatus(); });
    DUNKEL.addEventListener('change', () => gl.setStyle(DUNKEL.matches ? cfg.karteDunkel : cfg.karteHell));
  } catch (e) { ersatzkarte(); }
}
/* Autobahnen im Bild, die nächste zuerst: aus den Straßennummern der OpenFreeMap-Kacheln gelesen (unabhängig von der Darstellung) */
let kachelUrl = null; const refs = new Map();
async function autobahnen(b, signal) {
  if (!kachelUrl) kachelUrl = (await getJSON(cfg.kacheln, { signal })).tiles[0];
  const z = 9, n = 2 ** z, sx = lo => Math.floor((lo + 180) / 360 * n), sy = la => Math.floor((1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2 * n), l = [];
  for (let x = sx(b.w); x <= sx(b.e); x++) for (let y = sy(b.n); y <= sy(b.s); y++) l.push([x, y]);
  const { VectorTile, PbfReader } = await import('../vendor/vector-tile/vector-tile.mjs'), m = new Map(), c = map.getCenter();
  const lies = async ([x, y]) => {
    const k = x + '/' + y; if (refs.has(k)) return refs.get(k);
    const r = await fetch(kachelUrl.replace('{z}', z).replace('{x}', x).replace('{y}', y), { signal }); if (!r.ok) throw new Error('Straßennetz nicht erreichbar');
    const o = [], t = new VectorTile(new PbfReader(new Uint8Array(await r.arrayBuffer()))).layers.transportation_name;
    for (let i = 0; t && i < t.length; i++) { const f = t.feature(i), ns = String(f.properties.ref || '').split(/[;/]/).map(q => q.trim().match(/^A\s?(\d{1,3})$/)).filter(Boolean); if (ns.length) { const g = f.toGeoJSON(x, y, z).geometry, p = g.type === 'LineString' ? g.coordinates : g.type === 'MultiLineString' ? g.coordinates.flat() : []; for (const q of ns) o.push(['A' + q[1], p]); } }
    refs.set(k, o); return o;
  };
  for (const t of await Promise.all(l.slice(0, 12).map(lies))) for (const [k, p] of t) for (const [lo, la] of p) if (inBox(b, la, lo)) { const d = dist([c.lat, c.lng], [la, lo]); if (!(d >= m.get(k))) m.set(k, d); }
  return [...m].sort((p, q) => p[1] - q[1]).map(x => x[0]);
}

/* ---------- Laden ---------- */
const kasten = (pad = 0) => { const b = map.getBounds().pad(pad); return { s: Math.max(-85, b.getSouth()), w: b.getWest(), n: Math.min(85, b.getNorth()), e: b.getEast() }; };
async function lade(e, zwang) {
  if (!e.d.laden || document.hidden) return;
  if (!aktiv(e) || !nah(e)) { if (e.ctl) e.ctl.abort(); e.ctl = null; e.laedt = false; e.err = null; return; }
  const z = map.getZoom(), jetzt = Date.now(), sicht = e.d.welt ? { s: -90, w: -999, n: 90, e: 999 } : kasten();
  const frisch = e.d.takt ? jetzt - e.at < e.d.takt * 1000 : true;
  const passt = e.box && covers(e.box, sicht) && Math.abs(e.z - z) < 1.6 && !(e.z < e.d.zoom);
  if (!zwang && ((passt && frisch && !e.err) || jetzt < e.pause)) return;
  if (e.laedt && e.ziel && covers(e.ziel, sicht) && !zwang) return;
  if (e.ctl) e.ctl.abort();
  const ctl = e.ctl = new AbortController(), b = e.d.welt ? sicht : kasten(.2), c = map.getCenter(); e.laedt = true; e.ziel = b; zeigeStatus();
  try {
    const r = await e.d.laden({ b, c: [c.lat, c.lng], z, signal: ctl.signal, cfg, autobahnen });
    if (e.ctl !== ctl) return;
    e.items = new Map(r.map((x, i) => [x.id ?? i, x])); e.box = b; e.z = z; e.at = Date.now(); e.err = null; e.folge = 0; e.pause = 0;
    if (e.d.linien) maleLinien(e); else zeichne(e);
    if (Z.sel && Z.sel.e === e && Z.blatt === 'detail') { const n = e.items.get(Z.sel.id); if (n) { Z.sel.x = n; aktualisiereDetail(); } }
    if (Z.blatt === 'umkreis') umkreisSpaeter();
  } catch (x) {
    if (e.ctl !== ctl || x.name === 'AbortError' && ctl.signal.aborted) return;
    /* Bei Fehlern immer länger warten statt den Dienst zu bedrängen */
    e.err = x.message || 'Fehler'; e.folge++; e.pause = Date.now() + Math.min(300, (x.status === 429 ? 60 : 12) * 2 ** (e.folge - 1)) * 1000;
    if (Z.blatt === 'umkreis') umkreisSpaeter();
  } finally { if (e.ctl === ctl) { e.laedt = false; e.ctl = null; zeigeStatus(); malChips(); } }
}
function ladeAlle(zwang) { for (const e of E.values()) if (e.d.laden) lade(e, zwang); }

/* ---------- Kachel- und Linienebenen ---------- */
/* Wetterkarten des DWD: ein einziges Bild für den Ausschnitt statt vieler Kacheln, das schont den Dienst und lädt schneller */
function wetterbild(e, versuch = 0) {
  const g = map.getSize(), w = map.getBounds().pad(.25), crs = L.CRS.EPSG3857, a = crs.project(w.getSouthWest()), b = crs.project(w.getNorthEast()), k = 1024 / Math.max(g.x, g.y) / 1.5;
  const u = e.d.wms + '?' + new URLSearchParams({ service: 'WMS', version: '1.3.0', request: 'GetMap', layers: e.d.layers, styles: '', crs: 'EPSG:3857', bbox: [a.x, a.y, b.x, b.y].map(Math.round).join(','), width: Math.round(g.x * 1.5 * Math.min(1, k)), height: Math.round(g.y * 1.5 * Math.min(1, k)), format: 'image/png', transparent: true, _t: Math.floor(Date.now() / 300000) });
  const n = e.nr = (e.nr || 0) + 1, neu = L.imageOverlay(u, w, { ...e.d.opt, zIndex: 1, interactive: false }); e.sicht = w; e.neu = Date.now();
  neu.on('load', () => { if (e.nr !== n) return neu.remove(); if (e.lay && e.lay !== neu) e.lay.remove(); e.lay = neu; e.at = Date.now(); e.err = null; malChips(); zeigeStatus(); });
  neu.on('error', () => { neu.remove(); if (e.nr !== n) return; if (versuch < 2) setTimeout(() => { if (e.nr === n && aktiv(e)) wetterbild(e, versuch + 1); }, 4000 * (versuch + 1)); else { e.err = 'gerade nicht erreichbar'; malChips(); zeigeStatus(); } });
  neu.addTo(map);
}
function flaechen() {
  for (const e of E.values()) {
    if (e.d.laden) continue;
    const an = aktiv(e) && nah(e);
    if (!an) { e.nr = (e.nr || 0) + 1; if (e.lay) e.lay.remove(); e.lay = e.sicht = null; e.err = null; continue; }
    if (e.d.wms) { if (!e.sicht || !e.sicht.contains(map.getBounds()) || e.zoom !== map.getZoom() || Date.now() - e.neu > e.d.neu * 1000) { e.zoom = map.getZoom(); wetterbild(e); } continue; }
    if (!e.lay) {
      let gut = 0, schlecht = 0;
      e.lay = L.tileLayer(e.d.kacheln, { pane: 'overlayPane', zIndex: 1, ...e.d.opt }).on('tileload', () => { gut++; }).on('tileerror', () => { schlecht++; })
        .on('load', () => { e.at = Date.now(); e.err = schlecht > gut ? 'gerade nicht erreichbar' : null; gut = schlecht = 0; malChips(); zeigeStatus(); }).addTo(map);
    }
  }
}
function maleLinien(e) {
  if (e.lay) map.removeLayer(e.lay); e.lay = null;
  if (!aktiv(e) || !nah(e)) return;
  const g = L.layerGroup(), dick = Math.max(.5, Math.min(1.3, (map.getZoom() - 3) / 7));
  for (const x of e.items.values()) L.polyline(x.c, { renderer: leinwand, color: x.farbe, weight: x.breite * dick, opacity: .85, dashArray: x.dash, lineCap: 'round' })
    .on('click', ev => { L.DomEvent.stop(ev); waehle(e, { id: 'linie', title: x.title, sub: x.sub, lat: ev.latlng.lat, lon: ev.latlng.lng, rows: () => [['Art', x.title.replace('Stromleitung ', '')], ['Bauweise', x.sub]] }, true); }).addTo(g);
  e.lay = g.addTo(map);
}

/* ---------- Marken ---------- */
const wo = (x, t) => x.pos ? x.pos(t) : [x.lat, x.lon];
function bild(e, x) {
  const w = el('div', 'm i-' + e.i.id + (x.alt ? ' alt' : '') + (x.warn ? ' warn' : ''));
  if (x.look === 'form') { const s = svg(x.form, 32), g = x.groesse || 28; s.style.width = s.style.height = g + 'px'; s.style.transform = 'rotate(' + Math.round(x.hdg || 0) + 'deg)'; w.append(s); }
  else if (x.look === 'pille') { const p = el('span', 'p-pille' + (x.voll ? ' voll' : '') + (x.plan ? ' plan' : ''), x.label); if (x.farbe) p.style.setProperty('--f', x.farbe); if (x.neben) p.append(el('em', null, x.neben)); w.append(p); }
  else if (x.look === 'kreis') { const p = el('span', 'p-kreis'); p.style.width = p.style.height = x.groesse + 'px'; if (x.farbe) p.style.setProperty('--f', x.farbe); w.append(p); }
  else if (x.look === 'klein') w.append(el('span', 'p-klein'));
  else { const p = el('span', 'p-punkt' + (x.look === 'achtung' ? ' p-achtung' : '')); p.append(svg(e.i.icon, e.i.box || 24)); w.append(p); }
  if (x.look !== 'pille' && x.label) w.append(el('span', 'et', x.label));
  return w;
}
function zeichne(e) {
  const zeigen = aktiv(e) && nah(e), t = Date.now(), b = kasten(.1), c = map.getCenter(), soll = new Map();
  if (zeigen) {
    let l = []; for (const x of e.items.values()) { const p = wo(x, t); if (p && inBox(b, p[0], p[1])) l.push([x, p]); }
    if (l.length > (e.d.max || 200)) { for (const a of l) a[2] = (a[0].rang || 0) * 1e7 - dist([c.lat, c.lng], a[1]); l = l.sort((p, q) => q[2] - p[2]).slice(0, e.d.max || 200); }
    for (const [x, p] of l) soll.set(x.id, [x, p]);
  }
  for (const [id, m] of e.marken) if (!soll.has(id)) { m.remove(); e.marken.delete(id); }
  for (const [id, [x, p]] of soll) {
    let m = e.marken.get(id);
    if (!m) {
      m = L.marker(p, { icon: L.divIcon({ className: '', html: bild(e, x), iconSize: [0, 0] }), keyboard: false, zIndexOffset: (e.d.vorrang || 0) * 1000 }).addTo(map);
      m.on('click', () => { const y = e.items.get(id) || m.x; waehle(e, y); }); e.marken.set(id, m);
    } else if (m.x !== x) { const alt = m.getElement() && m.getElement().firstElementChild, neu = bild(e, x); if (alt) { if (alt.classList.contains('stumm')) neu.classList.add('stumm'); alt.replaceWith(neu); } m.setLatLng(p); }
    m.x = x;
  }
  entwirre();
}
let wirr = 0;
function entwirre() { cancelAnimationFrame(wirr); wirr = requestAnimationFrame(() => {
  const l = [], z = map.getZoom();
  for (const e of E.values()) for (const [id, m] of e.marken) {
    const w = m.getElement() && m.getElement().firstElementChild; if (!w) continue;
    const sel = Z.sel && Z.sel.e === e && Z.sel.id === id; w.classList.toggle('sel', !!sel);
    const p = map.latLngToContainerPoint(m.getLatLng()), n = String(m.x.label || '').length, pille = m.x.look === 'pille', b = pille ? 18 + 7.2 * n + (m.x.neben ? 22 : 0) : Math.min(170, 12 + 6.6 * n);
    l.push({ w, m, v: (e.d.vorrang || 0) * 1000, x: pille ? p.x : p.x + 16 + b / 2, y: p.y, w0: b, h: pille ? 25 : 20, r: (sel ? 1e6 : 0) + (e.d.vorrang || 0) * 1000 + Math.min(999, m.x.rang || 0), an: sel || z >= (m.x.etikettAb ?? e.d.etikettAb ?? 10) });
  }
  l.sort((a, b) => b.r - a.r);
  const an = l.filter(x => x.an), ok = declutter(an.map(x => ({ x: x.x, y: x.y, w: x.w0, h: x.h })));
  for (const x of l) if (!x.an) x.w.classList.add('stumm');
  an.forEach((x, i) => x.w.classList.toggle('stumm', !ok[i]));
  /* Lesbare Beschriftungen liegen über den Punkten */
  for (const x of l) { const o = x.v + (x.w.classList.contains('stumm') ? 0 : 20000); if (x.m.options.zIndexOffset !== o) x.m.setZIndexOffset(o); }
}); }
/* Sekundentakt: bewegliche Objekte fortschreiben */
function takt() {
  if (document.hidden) return; const t = Date.now();
  for (const e of E.values()) for (const m of e.marken.values()) if (m.x.beweglich) { const p = m.x.pos(t); if (p) m.setLatLng(p); }
  if (Z.sel && Z.sel.folgt) { const p = wo(Z.sel.x, t), a = map.latLngToContainerPoint(p), s = map.getSize(); if (Math.hypot(a.x - s.x / 2, a.y - s.y / 2) > 24) map.panTo(p, { animate: true, duration: .6 }); }
  if (t % 5000 < 1000) { if (Z.sel) malSpur(); if (Z.blatt === 'detail') aktualisiereDetail(); }
}

/* ---------- Auswahl und Detailblatt ---------- */
function waehle(e, x, linie) {
  Z.sel = { e, id: x.id, x, folgt: false, linie }; oeffne('detail'); malSpur(); entwirre();
  const p = wo(x, Date.now()), z = x.folgeZoom ? Math.min(map.getZoom(), x.folgeZoom) : map.getZoom();
  setTimeout(() => { const a = map.latLngToContainerPoint(p), s = map.getSize(); if (z !== map.getZoom() || a.x < 40 || a.y < 90 || a.x > s.x - 60 || a.y > s.y - 40) map.setView(p, z); }, 280);
}
function abwahl() { Z.sel = null; spurLayer.clearLayers(); entwirre(); malVerfolgt(); }
function malSpur() {
  spurLayer.clearLayers(); const s = Z.sel; if (!s || !s.x.spur) return;
  const f = getComputedStyle(document.documentElement);
  for (const l of s.x.spur()) if (l.c && l.c.length > 1) {
    L.polyline(l.c, { pane: 'linien', color: f.getPropertyValue('--surface').trim(), weight: 8, opacity: .8, interactive: false }).addTo(spurLayer);
    L.polyline(l.c, { pane: 'linien', color: f.getPropertyValue('--' + s.e.i.id).trim(), weight: 4, dashArray: l.dash ? '2 8' : null, interactive: false }).addTo(spurLayer);
  }
}
const zeilen = x => { const d = el('dl'); for (const [k, w] of x.rows ? x.rows() : []) if (w != null && w !== '') d.append(el('dt', null, k), el('dd', 'num', w)); return d; };
function lageZeile(x) { const b = bezug(); if (b.id === 'mitte') return ''; const p = wo(x, Date.now()), d = dist(b.ll, p); return [x.nah && x.nah(b.ll), d > 60 && d < 5e6 ? km(d) + ' ' + compass(bearing(b.ll, p)) + ' von ' + b.name : null].filter(Boolean).join(' · '); }
function detail(k) {
  const s = Z.sel, x = s.x; $('shTitle').textContent = x.title; marke(s.e.i);
  const sub = el('p', 'leise'), lage = el('p', 'num'), dl = el('div'), mehr = el('div', 'mehr i-' + s.e.i.id), akt = el('div', 'acts');
  s.fuelle = () => { sub.textContent = s.x.sub || ''; lage.textContent = lageZeile(s.x); lage.hidden = !lage.textContent; dl.replaceChildren(zeilen(s.x)); };
  s.fuelle();
  if (x.beweglich) { const b = knopf('Verfolgen', 'btn pri', () => { s.folgt = !s.folgt; b.setAttribute('aria-pressed', s.folgt); b.textContent = s.folgt ? 'Verfolgung beenden' : 'Verfolgen'; if (s.folgt) { map.setView(wo(s.x, Date.now()), s.x.folgeZoom || Math.max(map.getZoom(), 11)); setzeStufe('peek'); } }); akt.append(b); s.knopf = b; }
  for (const [t, u] of x.links || []) akt.append(link(t + ' ↗', u, 'btn'));
  k.append(sub, x.warn ? el('p', 'warnung', x.warn) : '', lage, akt.children.length ? akt : '', dl);
  if (x.mehr) { mehr.append(el('p', 'leise', 'Lade …')); k.append(mehr); Promise.resolve().then(() => x.mehr(mehr, malSpur)).catch(e => mehr.replaceChildren(el('p', 'leise', 'Keine weiteren Angaben (' + e.message + ').'))); }
  k.append(quellZeile(s.e.d.src));
}
function aktualisiereDetail() { if (Z.sel && Z.sel.fuelle) Z.sel.fuelle(); }
function quellZeile(src) { const p = el('p', 'quelle', 'Quelle: '); src.forEach((s, i) => { const q = QUELLEN[s]; if (i) p.append(', '); p.append(link(q.n, q.url), ' (', link(q.lic, q.licUrl), ')'); }); return p; }
function malVerfolgt() { const s = Z.sel, an = !!s && Z.blatt !== 'detail'; $('track').hidden = !an; if (an) $('trackAuf').textContent = s.x.title + (s.folgt ? ' wird verfolgt' : ''); }
$('trackAuf').onclick = () => oeffne('detail');
$('trackStop').onclick = abwahl;

/* ---------- Blatt ---------- */
const STUFEN = ['peek', 'half', 'full'], BLATT = { detail, umkreis, interessen, quellen, ort: ortWahl, info };
function setzeStufe(s) { $('sheet').dataset.snap = s; setTimeout(() => map.invalidateSize({ pan: false }), 260); }
function marke(i) { const m = $('shMark'); m.hidden = !i; if (i) { m.className = 'mark i-' + i.id; m.replaceChildren(svg(i.icon, i.box || 24)); } }
function oeffne(art, stufe) {
  const neu = Z.blatt !== art; Z.blatt = art; $('sheet').hidden = false; if (neu) $('sheet').dataset.snap = stufe || (art === 'detail' || art === 'umkreis' ? 'half' : 'full');
  const k = $('shBody'); k.replaceChildren(); k.scrollTop = 0; marke(null); BLATT[art](k); reiter(); malVerfolgt(); kreis();
  if (neu) setTimeout(() => map.invalidateSize({ pan: false }), 260);
}
function schliesse() { if (Z.blatt === 'detail' && Z.sel && !Z.sel.folgt) abwahl(); Z.blatt = null; $('sheet').hidden = true; map.invalidateSize({ pan: false }); reiter(); malVerfolgt(); kreis(); }
function reiter() { const t = Z.blatt === 'umkreis' ? 'umkreis' : ['interessen', 'quellen', 'info'].includes(Z.blatt) ? 'interessen' : 'karte'; for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-current', String(b.dataset.tab === t)); }
$('shClose').onclick = () => ['quellen', 'info'].includes(Z.blatt) ? oeffne('interessen') : schliesse();
for (const b of document.querySelectorAll('nav button')) b.onclick = () => b.dataset.tab === 'karte' ? schliesse() : b.dataset.tab === 'umkreis' ? umkreisAuf() : oeffne('interessen');
{ const g = $('shGrab'); let y0 = null, zog = false;
  g.onpointerdown = e => { y0 = e.clientY; zog = false; g.setPointerCapture(e.pointerId); };
  g.onpointerup = e => { if (y0 == null) return; const d = e.clientY - y0, i = STUFEN.indexOf($('sheet').dataset.snap); y0 = null; if (Math.abs(d) < 18) return; zog = true; if (d > 0 && i === 0) schliesse(); else setzeStufe(STUFEN[Math.max(0, Math.min(2, i + (d > 0 ? -1 : 1)))]); };
  g.onclick = () => { if (zog) { zog = false; return; } setzeStufe(STUFEN[(STUFEN.indexOf($('sheet').dataset.snap) + 1) % 3]); }; }

/* ---------- Um mich herum ---------- */
function bezuege() { const c = map.getCenter(), o = []; if (Z.ich) o.push({ id: 'ich', name: 'meinem Standort', kurz: 'Mein Standort', ll: Z.ich }); if (Z.ort) o.push({ id: 'ort', name: Z.ort.name, kurz: Z.ort.name, ll: [Z.ort.lat, Z.ort.lon] }); o.push({ id: 'mitte', name: 'der Kartenmitte', kurz: 'Kartenmitte', ll: Z.mitte || [c.lat, c.lng] }); return o; }
const bezug = () => { const l = bezuege(); return l.find(b => b.id === Z.bezug) || l[0]; };
let kreisLay = null;
function kreis() { if (kreisLay) { kreisLay.remove(); kreisLay = null; } if (Z.blatt !== 'umkreis') return; kreisLay = L.circle(bezug().ll, { radius: Z.radius * 1000, pane: 'linien', className: 'kreis-ref', interactive: false, weight: 2 }).addTo(map); }
function einpassen() { const [la, lo] = bezug().ll, d = Z.radius / 111.32, w = d / Math.cos(la * Math.PI / 180); map.invalidateSize({ pan: false }); map.fitBounds([[la - d, lo - w], [la + d, lo + w]], { padding: [4, 4], animate: false }); }
function umkreisAuf() { const c = map.getCenter(); Z.mitte = [c.lat, c.lng]; oeffne('umkreis'); setTimeout(einpassen, 300); }
let uTimer = null; const umkreisSpaeter = () => { clearTimeout(uTimer); uTimer = setTimeout(() => { if (Z.blatt === 'umkreis') { const k = $('shBody'), y = k.scrollTop; k.replaceChildren(); umkreis(k); k.scrollTop = y; } }, 350); };
const extras = new Map();
function extra(i, ref) {
  const k = i.id + ref.map(x => x.toFixed(2)); let x = extras.get(k);
  if (!x || Date.now() - x.at > 120000) { x = { at: Date.now(), l: x ? x.l : null, err: null }; extras.set(k, x); i.extra(ref, { cfg }).then(l => { x.l = l; }, e => { x.err = e.message; }).finally(umkreisSpaeter); }
  return x;
}
function eintrag(o) {
  const li = el('li'), r = el('span', 'r num', o.rechts || ''), txt = el('span', null, el('b', null, o.title), el('small', null, o.sub || ''));
  if (o.rechts2) r.append(el('small', null, o.rechts2));
  if (o.text) { const d = el('details'), s = el('summary', 'zeile' + (o.warn ? ' warn' : ''), txt, r); d.append(s, el('div', 'lang', o.text)); d.open = Z.offen.has(o.title); d.ontoggle = () => { Z.offen[d.open ? 'add' : 'delete'](o.title); }; li.append(d); }
  else if (o.tun) { const b = knopf('', 'zeile' + (o.warn ? ' warn' : ''), o.tun); b.append(txt, r); li.append(b); }
  else li.append(el('div', 'zeile' + (o.warn ? ' warn' : ''), txt, r));
  return li;
}
function umkreis(k) {
  const ref = bezug(), t = Date.now(); $('shTitle').textContent = 'Um mich herum';
  const bz = bezuege();
  if (bz.length > 1) { const s = el('div', 'seg'); for (const b of bz) { const q = knopf(b.kurz, null, () => { Z.bezug = b.id; oeffne('umkreis'); einpassen(); }); q.setAttribute('aria-pressed', b.id === ref.id); s.append(q); } k.append(s); }
  const rs = el('div', 'seg num'); for (const r of [5, 10, 25]) { const b = knopf(r + ' km', null, () => { Z.radius = r; store.set('radius', r); oeffne('umkreis'); einpassen(); }); b.setAttribute('aria-pressed', r === Z.radius); rs.append(b); } k.append(rs);
  const satz = [], gruppen = [];
  for (const i of INTERESSEN) {
    if (!Z.gewaehlt.has(i.id) || Z.aus.has(i.id)) continue;
    const l = [], hin = []; let laedt = false;
    for (const e of E.values()) {
      if (e.i !== i || !punkte(e) || !aktiv(e) || e.d.ohneListe) continue;
      if (e.err) hin.push(e.d.name + ': ' + e.err); if (!e.at && !e.err) laedt = true; if (!nah(e)) continue;
      const n = []; for (const x of e.items.values()) { const p = wo(x, t), d = p && dist(ref.ll, p); if (d <= Z.radius * 1000) n.push({ e, x, p, d }); }
      const z = n.filter(a => !a.x.ruht).length;
      if (z && !e.d.fest) satz.push([nf(z) + ' ' + (z === 1 ? e.d.eins : e.d.viele) + (z < n.length ? ' in Fahrt' : ''), e.d.vorrang || 0]); else if (n.length && /baustellen|meldungen/.test(e.d.id)) satz.push([nf(n.length) + ' ' + (n.length === 1 ? e.d.eins : e.d.viele), 0]);
      l.push(...n);
    }
    /* Warnungen und Bewegtes zuerst, dann nach Entfernung */
    l.sort((a, b) => (b.x.warn ? 1 : 0) - (a.x.warn ? 1 : 0) || (a.x.ruht ? 2 : 0) - (b.x.ruht ? 2 : 0) || (a.e.d.fest ? 1 : 0) - (b.e.d.fest ? 1 : 0) || (a.e.d.nachGroesse && a.e === b.e ? b.x.rang - a.x.rang : 0) || a.d - b.d);
    let ex = [], vor = i.ebenen.every(d => Z.nurFrei && d.src.some(s => QUELLEN[s].frei !== 'ja'));
    if (i.extra && !vor) { const x = extra(i, ref.ll); ex = (x.l || []).filter(o => !Z.nurFrei || QUELLEN[o.src].frei === 'ja'); if (!x.l && !x.err) laedt = true; if (x.err && !x.l) hin.push(x.err); }
    const g = el('section', 'gr i-' + i.id), h = el('h3', null, svg(i.icon, i.box || 24), i.name, el('span', 'num', l.length ? nf(l.length) : '')), ul = el('ul', 'liste'); g.append(h, ul);
    for (const o of ex) ul.append(eintrag({ ...o, tun: o.auf ? () => { const e = E.get(o.auf[0]), x = e.items.get(o.auf[1]); if (x) waehle(e, x); } : null }));
    const alle = Z.offen.has(i.id), max = alle ? 60 : 4;
    for (const { e, x, p, d } of l.slice(0, max)) ul.append(eintrag({ title: x.title, sub: (x.nah && x.nah(ref.ll)) ? x.sub + ' · ' + x.nah(ref.ll) : x.sub, warn: !!x.warn, rechts: km(d), rechts2: compass(bearing(ref.ll, p)), tun: () => waehle(e, x) }));
    if (l.length > 4) g.append(knopf(alle ? 'Weniger zeigen' : 'Alle ' + nf(l.length) + ' zeigen', 'lnk', () => { Z.offen[alle ? 'delete' : 'add'](i.id); umkreisSpaeter(); }));
    if (!ul.children.length) g.append(el('p', 'leise', laedt ? 'Lade …' : hin.length ? '' : vor ? 'In der Ansicht „Nur frei nutzbare Quellen“ ausgeblendet.' : 'Gerade nichts im Umkreis von ' + Z.radius + ' km.'));
    for (const x of hin) g.append(el('p', 'leise', x));
    gruppen.push(g);
  }
  satz.sort((a, b) => b[1] - a[1]); const w = satz.map(x => x[0]);
  k.append(el('p', 'lead', w.length ? 'Gerade im Umkreis: ' + (w.length > 1 ? w.slice(0, -1).join(', ') + ' und ' + w.at(-1) : w[0]) + '.' : 'Ich schaue nach, was rund um ' + (ref.id === 'ich' ? 'dich' : ref.name) + ' los ist.'));
  if (!gruppen.length) k.append(el('p', 'leise', 'Noch kein Interesse eingeschaltet.'), knopf('Interessen wählen', 'btn pri', () => oeffne('interessen')));
  k.append(...gruppen);
}

/* ---------- Interessen ---------- */
function merke() { store.set('gewaehlt', [...Z.gewaehlt]); store.set('aus', [...Z.aus]); store.set('ebenen', Z.ebenen); }
function anwenden() { merke(); flaechen(); for (const e of E.values()) { if (punkte(e)) zeichne(e); else if (e.d.linien) maleLinien(e); } if (Z.sel && !Z.sel.linie && !aktiv(Z.sel.e)) abwahl(); malChips(); angaben(); zeigeStatus(); ladeAlle(); }
function interessen(k) {
  $('shTitle').textContent = 'Was interessiert dich?';
  const box = el('div');
  for (const i of INTERESSEN) {
    const an = Z.gewaehlt.has(i.id), d = el('section', 'int i-' + i.id), m = el('span', 'mark', svg(i.icon, i.box || 24)), s = el('input', 'sw'); s.type = 'checkbox'; s.checked = an; s.setAttribute('role', 'switch');
    s.onchange = () => { if (s.checked) { Z.gewaehlt.add(i.id); Z.aus.delete(i.id); } else Z.gewaehlt.delete(i.id); anwenden(); const y = k.scrollTop; k.replaceChildren(); interessen(k); k.scrollTop = y; };
    d.append(el('label', 'kopf', m, el('span', null, el('b', null, i.name), el('small', null, i.was)), s));
    if (an) { const eb = el('div', 'ebenen'); for (const e of E.values()) { if (e.i !== i) continue; const c = el('input'); c.type = 'checkbox'; c.checked = anWahl(e) && erlaubt(e); c.disabled = !erlaubt(e); c.onchange = () => { Z.ebenen[e.k] = c.checked; anwenden(); }; eb.append(el('label', null, c, e.d.name, el('small', null, !erlaubt(e) ? 'nicht frei nutzbar' : e.err ? 'gestört' : ''))); } d.append(eb); }
    box.append(d);
  }
  k.append(box, el('div', 'acts', knopf('Quellen und Lizenzen', 'btn', () => oeffne('quellen')), knopf('Über diese App', 'btn', () => oeffne('info'))));
}
function malChips() {
  const c = $('chips'), x0 = c.scrollLeft; c.replaceChildren();
  for (const i of INTERESSEN) {
    if (!Z.gewaehlt.has(i.id)) continue;
    const an = !Z.aus.has(i.id), l = [...E.values()].filter(e => e.i === i && aktiv(e)), haupt = l.find(e => punkte(e) && !e.d.ohneListe), fern = an && l.length && l.every(e => !nah(e));
    const b = knopf('', 'chip i-' + i.id + (fern ? ' fern' : '') + (an && l.some(e => e.err) ? ' fehler' : ''), () => { Z.aus[an ? 'add' : 'delete'](i.id); anwenden(); }); b.setAttribute('aria-pressed', an);
    b.append(svg(i.icon, i.box || 24), i.kurz); if (an && haupt && !haupt.d.ohneZahl && nah(haupt) && haupt.at) { const s = kasten(), t = Date.now(); let n = 0; for (const x of haupt.items.values()) { const p = !x.ruht && wo(x, t); if (p && inBox(s, p[0], p[1])) n++; } b.append(el('b', 'num', nf(n))); b.title = nf(n) + ' ' + (n === 1 ? haupt.d.eins : haupt.d.viele) + ' im Bild'; }
    c.append(b);
  }
  c.append(knopf(Z.gewaehlt.size ? '＋' : 'Interessen wählen', 'chip', () => oeffne('interessen'))); c.lastChild.setAttribute('aria-label', 'Interessen wählen'); c.scrollLeft = x0;
}
function zeigeStatus() {
  const s = $('status'), l = [...E.values()].filter(aktiv), f = l.filter(e => e.err && nah(e)), w = l.filter(e => e.laedt && !e.at), fern = l.filter(e => !nah(e) && e.d.laden && !e.d.fest);
  const und = a => a.length > 2 ? a.slice(0, 2).join(', ') + ' und mehr' : a.join(' und ');
  s.classList.toggle('err', !!(glKaputt || f.length)); s.hidden = false; s.replaceChildren();
  if (glKaputt) s.append(glKaputt);
  else if (f.length) s.append(f.length === 1 ? f[0].d.name + ': ' + f[0].err : und(f.map(e => e.d.name)) + ' nicht erreichbar', knopf('Erneut', null, () => { for (const e of f) { e.pause = 0; if (e.d.laden) lade(e, true); else { e.sicht = null; e.err = null; } } flaechen(); zeigeStatus(); }));
  else if (w.length) s.append('Lade ' + und(w.map(e => e.d.name)) + ' …');
  else if (fern.length) { const z = Math.min(...fern.map(e => e.d.zoom)); s.append(und(fern.map(e => e.d.viele)) + ' erst näher dran', knopf('Heranzoomen', null, () => map.setZoom(z))); }
  else { const a = l.filter(e => e.d.takt && e.d.takt < 60 && e.at).map(e => e.at); if (a.length) s.append('Live · Stand ' + hhmm(Math.max(...a))); else s.hidden = true; }
}
/* Pflichtangaben: immer nur für das, was gerade zu sehen ist */
function angaben() {
  const s = new Set([ersatz ? 'basemapde' : 'karte']); for (const e of E.values()) if (aktiv(e) && nah(e)) e.d.src.forEach(x => s.add(x));
  for (const k of Object.keys(attr._attributions)) attr.removeAttribution(k);
  for (const k of s) { const q = QUELLEN[k]; if (!q.kurz) continue; const a = document.createElement('a'); a.href = q.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = q.kurz; attr.addAttribution(a.outerHTML); }
}

map.getContainer().addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href="#quellen"]'); if (a) { e.preventDefault(); oeffne('quellen'); } });

/* ---------- Quellen und Info ---------- */
function quellen(k) {
  $('shTitle').textContent = 'Quellen und Lizenzen';
  const sw = el('input', 'sw'); sw.type = 'checkbox'; sw.checked = Z.nurFrei; sw.onchange = () => { Z.nurFrei = sw.checked; store.set('nurFrei', Z.nurFrei); anwenden(); };
  k.append(el('p', null, 'Diese App ist kostenlos, werbefrei und quelloffen. So dürfen alle Quellen unten genutzt werden, solange ihre Bedingungen gelten. Die Ampel zeigt, was sich ändern würde, wenn die App Geld einnähme.'),
    el('label', 'schalter', el('span', null, el('b', null, 'Nur frei nutzbare Quellen'), el('small', null, 'Blendet alles aus, was gelb oder rot ist')), sw));
  const nutzer = {}; for (const e of E.values()) for (const s of e.d.src) (nutzer[s] = nutzer[s] || []).push(e);
  const box = el('div');
  for (const f of ['ja', 'nc', 'offen']) for (const [id, q] of Object.entries(QUELLEN)) {
    if (q.frei !== f) continue; const n = (nutzer[id] || []).filter(aktiv), st = n.some(e => e.err) ? 'Gerade gestört: ' + n.find(e => e.err).err : n.some(e => e.at) ? 'Zuletzt geladen ' + hhmm(Math.max(...n.map(e => e.at))) : '';
    box.append(el('section', 'q', el('h3', null, link(q.n, q.url)), el('p', null, q.was + ' · ', link(q.lic, q.licUrl)), el('p', 'leise', q.pflicht), el('span', 'amp ' + AMPEL[f][1], AMPEL[f][0]), q.note ? el('p', 'leise', q.note) : '', st ? el('p', 'leise num', st) : ''));
  }
  k.append(box, el('p', 'quelle', 'Geprüft am 26.12.2026, ohne Rechtsberatung. Software: Leaflet (BSD-2), MapLibre GL JS (BSD-3), satellite.js (MIT), Schrift Barlow (OFL).'));
}
function info(k) {
  $('shTitle').textContent = 'Über diese App'; const p = t => el('p', null, t);
  k.append(p('Der Infrastrukturradar zeigt, was gerade um dich herum passiert: in der Luft, auf dem Wasser, auf Schienen und Straßen, im Stromnetz, am Himmel. Er führt die Einzelradare für Züge, Schiffe, Flüge und Strom zusammen.'),
    el('h3', null, 'Wie genau ist das?'), p('Flugzeuge und Schiffe senden ihre Position selbst; ohne Empfänger in der Nähe fehlen sie. Züge haben hier kein GPS: Ihre Position ist aus Fahrplan und Echtzeitprognose berechnet. Satelliten sind aus Bahndaten berechnet. Nicht für Navigation, Flug- oder Törnplanung verwenden.'),
    el('h3', null, 'Datenschutz'), p('Kein Konto, keine Cookies, kein Tracking. Deine Auswahl und Mein Ort bleiben in diesem Browser. Deinen Standort fragt die App nur auf Knopfdruck ab. Die Datendienste und GitHub Pages sehen beim Abruf deine IP-Adresse und den Kartenausschnitt, die Wetterabfrage den Bezugspunkt auf etwa 100 Meter gerundet.'),
    el('div', 'acts', link('Quelltext und Kontakt ↗', cfg.repo, 'btn'), knopf('Was ist neu?', 'btn', async e => { const t = await getJSON('RELEASE_NOTES.md', { text: true }).catch(() => ''); const b = el('div'); for (const z of t.split('\n')) if (/^## /.test(z)) b.append(el('h3', null, z.slice(3))); else if (/^- /.test(z)) b.append(el('p', null, '• ' + z.slice(2))); e.target.parentNode.after(b); e.target.remove(); }), knopf('Startauswahl zeigen', 'btn', () => { schliesse(); start(); })),
    el('p', 'quelle', 'Version ' + VERSION + ' · MIT-Lizenz'));
}

/* ---------- Mein Ort und Standort ---------- */
let ichMarke = null;
function setzeOrt(o) { Z.ort = o; store.set('ort', o); malOrt(); }
function malOrt() { $('ortName').textContent = Z.ort ? Z.ort.name : 'wählen'; $('ortWeg').hidden = !Z.ort; }
$('ortBtn').onclick = () => { if (Z.ort) { Z.bezug = 'ort'; umkreisAuf(); } else oeffne('ort', 'full'); };
$('ortWeg').onclick = () => { setzeOrt(null); if (Z.blatt === 'umkreis') oeffne('umkreis'); };
function ortWahl(k) {
  $('shTitle').textContent = 'Mein Ort'; const f = el('form'), i = el('input', 'feld'), ul = el('ul', 'liste'); i.type = 'search'; i.placeholder = 'Ort oder Adresse'; i.enterKeyHint = 'search'; i.setAttribute('aria-label', 'Ort oder Adresse');
  const b = el('button', 'btn pri', 'Suchen'); f.append(i, b);
  f.onsubmit = async e => { e.preventDefault(); const q = i.value.trim(); if (q.length < 2) return; i.blur(); ul.replaceChildren(el('li', 'leise', 'Suche …'));
    try { const r = await getJSON('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=de&q=' + encodeURIComponent(q)); ul.replaceChildren(...r.map(m => eintrag({ title: m.name || m.display_name.split(',')[0], sub: m.display_name, tun: () => { setzeOrt({ name: m.name || m.display_name.split(',')[0], lat: +(+m.lat).toFixed(4), lon: +(+m.lon).toFixed(4) }); Z.bezug = 'ort'; umkreisAuf(); } }))); if (!r.length) ul.append(el('li', 'leise', 'Nichts gefunden. Versuche einen anderen Namen.')); }
    catch (x) { ul.replaceChildren(el('li', 'leise', 'Ortssuche gerade nicht erreichbar (' + x.message + ').')); } };
  k.append(el('p', 'leise', 'Zum Beispiel dein Zuhause, der Bootssteg oder dein Bahnhof. „Um mich herum“ zeigt dann, was dort los ist.'), f, ul, el('div', 'acts', knopf('Mein Standort', 'btn', () => standort(ll => { setzeOrt({ name: 'Mein Standort', lat: +ll[0].toFixed(3), lon: +ll[1].toFixed(3) }); Z.bezug = 'ich'; umkreisAuf(); })), knopf('Kartenmitte übernehmen', 'btn', () => { const c = map.getCenter(); setzeOrt({ name: 'Mein Ort', lat: +c.lat.toFixed(4), lon: +c.lng.toFixed(4) }); Z.bezug = 'ort'; umkreisAuf(); })), quellZeile(['nominatim']));
}
function meldung(t) { const s = $('status'); s.hidden = false; s.classList.add('err'); s.replaceChildren(t); }
function standort(fertig) {
  if (!navigator.geolocation) return meldung('Dieser Browser gibt keinen Standort frei.');
  navigator.geolocation.getCurrentPosition(p => { const ll = Z.ich = [p.coords.latitude, p.coords.longitude]; Z.bezug = 'ich'; if (ichMarke) ichMarke.setLatLng(ll); else ichMarke = L.marker(ll, { icon: L.divIcon({ className: '', html: '<span class="ich"></span>', iconSize: [0, 0] }), interactive: false, keyboard: false }).addTo(map); fertig(ll); },
    () => meldung('Standort nicht verfügbar. Prüfe die Freigabe im Browser.'), { enableHighAccuracy: true, timeout: 12000 });
}
$('locBtn').onclick = () => standort(ll => { if (Z.sel) Z.sel.folgt = false; if (Z.blatt === 'umkreis') { oeffne('umkreis'); einpassen(); } else map.setView(ll, Math.max(map.getZoom(), 12)); });

/* ---------- Erster Start ---------- */
function start() {
  const s = $('start'), w = new Set(Z.gewaehlt), g = el('div', 'kacheln'), mit = knopf('Mit meinem Standort starten', 'btn pri', () => los(true)), ohne = knopf('Ohne Standort starten', 'btn', () => los(false));
  const pruefe = () => { mit.disabled = ohne.disabled = !w.size; mit.style.opacity = ohne.style.opacity = w.size ? 1 : .45; };
  const los = ort => { Z.gewaehlt = w; Z.aus.clear(); s.hidden = true; s.replaceChildren(); anwenden(); if (ort) standort(() => umkreisAuf()); };
  for (const i of INTERESSEN) { const b = knopf('', 'kachel i-' + i.id, () => { const an = !w.has(i.id); w[an ? 'add' : 'delete'](i.id); b.setAttribute('aria-pressed', an); pruefe(); }); b.setAttribute('aria-pressed', w.has(i.id)); b.append(svg(i.icon, i.box || 24), el('b', null, i.name), el('small', null, i.was)); g.append(b); }
  s.replaceChildren(el('div', 'in', el('h1', null, 'Was passiert gerade um dich herum?'), el('p', null, 'Tippe an, was dich interessiert. Das lässt sich jederzeit ändern.'), g, el('div', 'los', mit, ohne))); pruefe(); s.hidden = false;
}

/* ---------- Takt und Start ---------- */
let zug = null;
map.on('moveend zoomend', () => { clearTimeout(zug); zug = setTimeout(() => { const c = map.getCenter(); if (Z.blatt !== 'umkreis') store.set('sicht', { c: [+c.lat.toFixed(5), +c.lng.toFixed(5)], z: map.getZoom() }); flaechen(); for (const e of E.values()) { if (punkte(e)) zeichne(e); else if (e.d.linien && !nah(e)) maleLinien(e); } ladeAlle(); malChips(); angaben(); zeigeStatus(); }, 350); });
map.on('zoomend', entwirre);
map.on('dragstart', () => { if (Z.sel && Z.sel.folgt) { Z.sel.folgt = false; if (Z.sel.knopf) { Z.sel.knopf.setAttribute('aria-pressed', 'false'); Z.sel.knopf.textContent = 'Verfolgen'; } malVerfolgt(); } });
map.on('click', () => { if (Z.blatt === 'detail') schliesse(); });
setInterval(takt, 1000);
setInterval(() => { ladeAlle(); flaechen(); if (Z.blatt === 'umkreis' && Date.now() % 15000 < 5000) umkreisSpaeter(); }, 5000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) ladeAlle(); });
malOrt(); malChips(); angaben(); grundkarte();
if (Z.gewaehlt.size) anwenden(); else start();
window.__radar = { map, Z, E, get gl() { return gl; } };   // zum Testen in der Konsole

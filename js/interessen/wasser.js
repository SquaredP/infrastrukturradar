import { getJSON, nf, num, kmh, compassLong, dest, ago, title, dist } from '../util.js';

const ICON = 'M3 14.5l1.9 5.700C6 20.200 6.800 19.600 8 19.600s2 .9 4 .9 2.800-.9 4-.9 2 .6 3.100.6L21 14.500l-3-1V8.500h-3.500V4h-5v4.500H6v5zM8 10.500h8v2.300l-4-1.300-4 1.300z';
const PFEIL = 'M16 2.500L24 26.500 16 22 8 26.500Z', PUNKT = 'M16 9A7 7 0 1 1 16 23A7 7 0 1 1 16 9Z';
const NAV = { 0: 'fährt', 1: 'vor Anker', 2: 'manövrierunfähig', 3: 'eingeschränkt manövrierfähig', 4: 'durch Tiefgang behindert', 5: 'festgemacht', 6: 'auf Grund', 7: 'fischt', 8: 'segelt' };
function art(t) {
  const s = String(t ?? '').toLowerCase(), n = num(t) ?? (/passenger/.test(s) ? 60 : /cargo/.test(s) ? 70 : /tanker/.test(s) ? 80 : /tug|tow/.test(s) ? 52 : /sail/.test(s) ? 36 : /pleasure/.test(s) ? 37 : /fishing/.test(s) ? 30 : 0);
  return n >= 60 && n < 70 ? 'Fahrgastschiff' : n >= 70 && n < 80 ? 'Frachtschiff' : n >= 80 && n < 90 ? 'Tankschiff' : n === 30 ? 'Fischereifahrzeug' : n === 36 ? 'Segelboot' : n === 37 ? 'Sportboot'
    : n === 55 ? 'Polizei' : n === 51 ? 'Rettungsfahrzeug' : (n >= 31 && n <= 35) || (n >= 50 && n < 60) ? 'Schlepper, Dienstfahrzeug' : 'Schiff';
}
/* AIS-Namen kommen in Großbuchstaben; Kürzel ohne Vokal wie MS, TMS oder WSP bleiben groß */
export const schiffsname = n => title(String(n).trim()).replace(/^[^aeiouyäöü\s]{2,4}(?= )/i, x => x.toUpperCase());
const seit = v => typeof v === 'number' ? (v > 1e12 ? v : v * 1000) : Date.parse(v);

export default {
  id: 'wasser', name: 'Schifffahrt', kurz: 'Wasser', was: 'Schiffe, Pegel, Seezeichen', icon: ICON,
  ebenen: [
    { id: 'schiffe', name: 'Schiffe', eins: 'Schiff', viele: 'Schiffe', an: true, zoom: 9, takt: 20, src: ['openwaters'], max: 200, vorrang: 3, etikettAb: 12,
      async laden(c) {
        const b = [c.b.s, c.b.w, c.b.n, c.b.e].map(x => x.toFixed(4)).join(',');
        const j = await getJSON('https://ais.openwaters.io/v1/vessels?bbox=' + b + '&max_age=90m', { signal: c.signal }), now = Date.now();
        return (j.features || []).map(f => {
          const g = f.geometry && f.geometry.coordinates, p = f.properties || {}; if (!g || !p.mmsi) return null;
          const v = num(p.sog) != null && p.sog < 102 ? p.sog * 0.514444 : null, k = num(p.cog) != null && p.cog < 360 ? p.cog : num(p.heading) != null && p.heading < 360 ? p.heading : null;
          const ts = seit(p.seen) || now, faehrt = v != null && v > 0.4, p0 = [g[1], g[0]], name = p.name ? schiffsname(p.name) : 'Schiff ' + p.mmsi, a = art(p.type);
          return { id: String(p.mmsi), look: 'form', form: faehrt && k != null ? PFEIL : PUNKT, hdg: faehrt && k != null ? k : 0, groesse: faehrt ? 26 : 16, ruht: !faehrt, etikettAb: faehrt ? 11.5 : 14, alt: now - ts > 1200000, lat: g[1], lon: g[0], ts, label: name, title: name,
            pos: t => faehrt && k != null ? dest(p0, k, v * Math.min(60, Math.max(0, (t - ts) / 1000))) : p0,
            sub: a + ' · ' + (faehrt ? kmh(v) : 'liegt'), rang: faehrt ? 1 : 0,
            rows: () => [['Art', a], ['Tempo', v == null ? '–' : faehrt ? kmh(v) : 'liegt'], ['Kurs', faehrt && k != null ? compassLong(k) : null], ['Status', NAV[p.nav_status]], ['MMSI', String(p.mmsi)], ['Gemeldet', ago(ts)], ['Empfangen über', p.source]],
            links: [['Fotos bei VesselFinder', 'https://www.vesselfinder.com/?mmsi=' + p.mmsi]], beweglich: true };
        }).filter(Boolean);
      } },
    { id: 'pegel', name: 'Pegelstände', eins: 'Pegel', viele: 'Pegel', an: true, zoom: 8.5, takt: 600, src: ['pegel'], max: 120, fest: true,
      async laden(c) {
        const r = Math.min(150, Math.ceil(dist(c.c, [c.b.n, c.b.e]) / 1000));
        const l = await getJSON('https://www.pegelonline.wsv.de/webservices/rest-api/v2/stations.json?latitude=' + c.c[0].toFixed(4) + '&longitude=' + c.c[1].toFixed(4) + '&radius=' + r + '&includeTimeseries=true&includeCurrentMeasurement=true&timeseries=W', { signal: c.signal });
        return l.map(s => {
          const t = (s.timeseries || []).find(x => x.shortname === 'W' && x.currentMeasurement); if (!t || s.latitude == null) return null;
          const m = t.currentMeasurement, einheit = t.unit || 'cm', trend = { 1: 'steigt', 0: 'gleichbleibend', '-1': 'fällt' }[m.trend], wert = nf(m.value, einheit === 'cm' ? 0 : 2) + ' ' + einheit, w = title(s.water && s.water.longname);
          return { id: s.uuid, look: 'pille', lat: s.latitude, lon: s.longitude, label: wert + ({ 1: ' ↗', '-1': ' ↘' }[m.trend] || ''), title: 'Pegel ' + title(s.longname), sub: [w, wert, trend].filter(Boolean).join(' · '), warn: m.stateNswHsw === 'high' ? 'Über dem höchsten Schifffahrtswasserstand' : null,
            rows: () => [['Wasserstand', wert], ['Tendenz', trend], ['Gewässer', w], ['Flusskilometer', s.km == null ? null : nf(s.km, 1)], ['Gemessen', hh(m.timestamp)]], links: [['Verlauf bei PEGELONLINE', 'https://www.pegelonline.wsv.de/gast/stammdaten?pegelnr=' + encodeURIComponent(s.number)]] };
        }).filter(Boolean);
      } },
    { id: 'zeichen', name: 'Seezeichen, Schleusen, Häfen', an: true, zoom: 11, src: ['seamap'], kacheln: 'https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png', opt: { maxZoom: 18 } }
  ]
};
const hh = t => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr';

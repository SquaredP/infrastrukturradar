import { getJSON, pool, inBox, el } from '../util.js';

const API = 'https://verkehr.autobahn.de/o/autobahn/';
const ICON = 'M8.300 3H11v3.500h2V3h2.700L21 21h-8v-4.500h-2V21H3zM11 9v4.500h2V9z';
const cache = new Map();
/* Welche Autobahnen liegen im Bild? Das steht in den Kacheln der Grundkarte, deshalb braucht es dafür keinen eigenen Dienst. */
async function strassen(c) {
  const alle = await c.autobahnen(c.b, c.signal);
  return alle.slice(0, 8);
}
async function dienst(c, art) {
  const l = await strassen(c), haltbar = art === 'electric_charging_station' ? 864e5 : 300000;
  const r = await pool(l, 4, async a => {
    const k = a + '/' + art, x = cache.get(k); if (x && Date.now() - x.at < haltbar) return x.d;
    const j = await getJSON(API + a + '/services/' + art, { signal: c.signal }), d = j[art] || []; cache.set(k, { at: Date.now(), d }); return d;
  });
  const m = new Map();
  for (const x of r.flat()) {
    if (!x || !x.coordinate) continue; const lat = +x.coordinate.lat, lon = +(x.coordinate.long ?? x.coordinate.lon);
    if (isFinite(lat) && isFinite(lon) && inBox(c.b, lat, lon) && x.future !== true) m.set(x.identifier, { x, lat, lon });
  }
  return [...m.values()];
}
const sauber = s => String(s || '').replace(/\s*->\s*/g, ' → ').replace(/\s+/g, ' ').trim();
function eintrag({ x, lat, lon }, art) {
  const t = sauber(x.title).split('|').map(s => s.trim()), text = (x.description || []).map(sauber).filter(Boolean), g = x.geometry;
  return { id: x.identifier, look: 'punkt', lat, lon, label: t[0], title: (t[0] ? t[0] + ' ' : '') + (t[1] || ''), sub: [art, sauber(x.subtitle)].filter(Boolean).join(' · '), warn: x.isBlocked === 'true' ? 'Gesperrt' : null, rang: x.isBlocked === 'true' ? 2 : 1,
    rows: () => [['Art', art], ['Richtung', sauber(x.subtitle)]],
    spur: () => g && g.type === 'LineString' ? [{ c: g.coordinates.map(p => [p[1], p[0]]) }] : [],
    mehr: box => { box.replaceChildren(...text.map(p => el('p', null, p))); } };
}
export default {
  id: 'strasse', name: 'Straße', kurz: 'Straße', was: 'Baustellen und Sperrungen auf der Autobahn', icon: ICON,
  ebenen: [
    { id: 'baustellen', name: 'Baustellen und Sperrungen', eins: 'Baustelle', viele: 'Baustellen', an: true, zoom: 9, takt: 300, src: ['autobahn'], max: 120, fest: true, etikettAb: 11,
      async laden(c) { const [a, b] = await Promise.all([dienst(c, 'roadworks'), dienst(c, 'closure')]); return [...b.map(x => eintrag(x, 'Sperrung')), ...a.map(x => eintrag(x, 'Baustelle'))]; } },
    { id: 'meldungen', name: 'Verkehrsmeldungen', eins: 'Verkehrsmeldung', viele: 'Verkehrsmeldungen', an: true, zoom: 9, takt: 120, src: ['autobahn'], max: 80, fest: true, etikettAb: 11,
      laden: async c => (await dienst(c, 'warning')).map(x => ({ ...eintrag(x, 'Meldung'), look: 'achtung' })) },
    { id: 'laden', name: 'Ladesäulen an der Autobahn', eins: 'Ladestation', viele: 'Ladestationen', an: false, zoom: 9, takt: 0, src: ['autobahn'], max: 80, fest: true,
      laden: async c => (await dienst(c, 'electric_charging_station')).map(x => ({ ...eintrag(x, 'Ladestation'), look: 'klein' })) }
  ]
};

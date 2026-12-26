import { getJSON, decodePolyline, cumulative, along, dist, hhmm, ms, el, nf } from '../util.js';

const API = 'https://api.transitous.org';
const ICON = 'M7.500 2.500h9a3.500 3.500 0 0 1 3.500 3.500v9a3.500 3.500 0 0 1-3.100 3.500l1.900 3h-2.400l-1.600-2.500H9.200l-1.600 2.500H5.200l1.900-3A3.500 3.500 0 0 1 4 15V6a3.500 3.500 0 0 1 3.500-3.500zM6.500 6v5h11V6zM8.300 13.300a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zm7.400 0a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3z';
const FERN = ['HIGHSPEED_RAIL', 'LONG_DISTANCE', 'NIGHT_RAIL'], REGIO = ['REGIONAL_RAIL', 'REGIONAL_FAST_RAIL', 'SUBURBAN', 'METRO'];
const NAME = { HIGHSPEED_RAIL: 'Fernzug', LONG_DISTANCE: 'Fernzug', NIGHT_RAIL: 'Nachtzug', REGIONAL_RAIL: 'Regionalzug', REGIONAL_FAST_RAIL: 'Regionalexpress', SUBURBAN: 'S-Bahn', METRO: 'S-Bahn', TRAM: 'Straßenbahn', SUBWAY: 'U-Bahn', BUS: 'Bus', COACH: 'Fernbus', FERRY: 'Fähre', FUNICULAR: 'Standseilbahn' };
/* „Mannheim, Hauptbahnhof“ -> „Mannheim Hbf“, „RB46 (13593)“ -> „RB46“ */
export const halt = n => String(n || '').replace(/,?\s*Hauptbahnhof\b/, ' Hbf').trim();
export const linie = n => String(n || '').replace(/\s*\(\d+\)$/, '');
const spaet = (ist, soll) => ist == null || soll == null ? null : Math.round((ist - soll) / 60000);
const spaetText = d => d == null ? '' : d >= 1 ? '+' + d + ' min' : 'pünktlich';

/* „Züge“ und „Tram, U-Bahn, Bus“ teilen sich einen Abruf: Transitous liefert alles für den Ausschnitt auf einmal */
let letzter = null;
function fahrten(c) {
  const key = [c.b.s, c.b.w, c.b.n, c.b.e].map(x => x.toFixed(3)).join() + '|' + Math.floor(c.z);
  if (letzter && letzter.key === key && Date.now() - letzter.at < 15000) return letzter.p;
  const now = Date.now(), prec = c.z >= 11 ? 5 : c.z >= 8 ? 4 : 3;
  const q = new URLSearchParams({ min: c.b.s.toFixed(5) + ',' + c.b.e.toFixed(5), max: c.b.n.toFixed(5) + ',' + c.b.w.toFixed(5), startTime: new Date(now - 30000).toISOString(), endTime: new Date(now + 150000).toISOString(), zoom: Math.floor(c.z), precision: prec });
  const p = getJSON(API + '/api/v6/map/trips?' + q, { timeout: 40000 }).then(d => lesen(d, prec));
  letzter = { key, at: now, p }; p.catch(() => { if (letzter && letzter.p === p) letzter = null; });
  return p;
}
export function lesen(d, prec) {
  const m = new Map();
  for (const s of Array.isArray(d) ? d : []) {
    const t = (s.trips || [])[0], dep = ms(s.departure), arr = ms(s.arrival); if (!t || !s.polyline || dep == null || arr == null) continue;
    const coords = decodePolyline(s.polyline, prec); if (!coords.length) continue;
    let z = m.get(t.tripId);
    if (!z) m.set(t.tripId, z = { id: t.tripId, name: [...new Set(s.trips.map(x => x.displayName || x.routeShortName).filter(Boolean))].join(' / ') || 'Zug', mode: s.mode, segs: [] });
    z.segs.push({ dep, arr, sarr: ms(s.scheduledArrival), rt: !!s.realTime, from: halt(s.from && s.from.name), to: halt(s.to && s.to.name), coords, cum: cumulative(coords) });
  }
  for (const z of m.values()) z.segs.sort((a, b) => a.dep - b.dep);
  return [...m.values()];
}
export function ort(segs, t) {
  let s = null; for (const x of segs) if (x.dep <= t) s = x;
  if (!s) return { p: segs[0].coords[0], s: segs[0], steht: true, in: segs[0].from };
  const f = s.arr > s.dep ? (t - s.dep) / (s.arr - s.dep) : 1;
  return { p: along(s.coords, s.cum, f), s, steht: f >= 1, in: f >= 1 ? s.to : null };
}
function zug(z) {
  const o = ort(z.segs, Date.now()), v = Math.round(o.s.cum.at(-1) / Math.max(1, o.s.arr - o.s.dep) * 3600), d = o.s.rt ? spaet(o.s.arr, o.s.sarr) : null, art = NAME[z.mode] || 'Fahrt';
  let halte = null;
  return {
    id: z.id, look: 'pille', voll: true, plan: !o.s.rt, lat: o.p[0], lon: o.p[1], pos: t => ort(z.segs, t).p, rang: FERN.includes(z.mode) ? 3 : REGIO.includes(z.mode) ? 2 : 1, neben: d >= 3 ? '+' + d : null,
    label: linie(z.name), title: linie(z.name), sub: [art, o.steht ? 'hält in ' + o.in : 'nach ' + o.s.to, d == null ? null : spaetText(d)].filter(Boolean).join(' · '),
    rows: () => { const n = ort(z.segs, Date.now()); return [['Steht in', n.steht ? n.in : null], ['Nächster Halt', n.s.to && n.in !== n.s.to ? n.s.to + ', ' + hhmm(n.s.arr) : null], ['Zugnummer', (z.name.match(/\((\d+)\)$/) || [])[1]], ['Pünktlichkeit', n.s.rt ? spaetText(spaet(n.s.arr, n.s.sarr)) || 'Echtzeit' : 'nur Fahrplan, keine Echtzeit'], ['Tempo', !n.steht && v > 4 && v < 380 ? 'etwa ' + nf(v) + ' km/h' : null]]; },
    spur: () => halte ? [{ c: halte.linie }] : z.segs.map(s => ({ c: s.coords })),
    async mehr(box, neu) {
      if (!halte) {
        const j = await getJSON(API + '/api/v6/trip?' + new URLSearchParams({ tripId: z.id, language: 'de' })), l = [], linie = [];
        for (const g of (j.legs || []).filter(x => x.from && x.to)) {
          for (const p of [g.from, ...(g.intermediateStops || []), g.to]) if (!l.length || l.at(-1).name !== p.name) l.push({ name: p.name, t: ms(p.departure) ?? ms(p.arrival), an: ms(p.arrival) ?? ms(p.departure), soll: ms(p.scheduledDeparture) ?? ms(p.scheduledArrival), gl: p.track || p.scheduledTrack });
          if (g.legGeometry && g.legGeometry.points) linie.push(...decodePolyline(g.legGeometry.points, g.legGeometry.precision));
        }
        halte = { l, linie }; if (neu) neu();
      }
      const jetzt = Date.now(), ul = el('ul', 'tafel');
      const offen = halte.l.filter(h => h.t >= jetzt), li = h => { const x = spaet(h.t, h.soll); return el('li', null, el('b', 'num', hhmm(h.soll ?? h.t)), el('span', 'w', halt(h.name)), el('small', x >= 3 ? 'spaet' : 'ok', x >= 1 ? '+' + x : ''), el('small', null, h.gl ? 'Gl. ' + h.gl : '')); };
      for (const h of offen.slice(0, 8)) ul.append(li(h));
      if (offen.length > 8) ul.append(el('li', 'mehr', 'dann noch ' + (offen.length - 8) + ' Halte bis ' + halt(halte.l.at(-1).name)));
      box.replaceChildren(el('h3', null, 'Nächste Halte'), offen.length ? ul : el('p', 'leise', 'Endstation erreicht.'));
    },
    beweglich: true
  };
}
async function tafel(id, ll, box) {
  const j = await getJSON(API + '/api/v6/stoptimes?' + new URLSearchParams({ stopId: id, center: ll.join(','), radius: 300, n: 10, language: 'de' })), ul = el('ul', 'tafel vier');
  for (const s of j.stopTimes || []) {
    const p = s.place || {}, ist = ms(p.departure) ?? ms(p.arrival), soll = ms(p.scheduledDeparture) ?? ms(p.scheduledArrival), x = s.realTime ? spaet(ist, soll) : null, aus = s.cancelled || s.tripCancelled;
    ul.append(el('li', aus ? 'aus' : null, el('b', 'num', hhmm(soll ?? ist)), el('i', 'linie', linie(s.displayName || s.routeShortName) || '?'), el('span', 'w', halt(s.headsign || (s.tripTo && s.tripTo.name)) + (aus ? ' (fällt aus)' : '')), el('small', x >= 3 ? 'spaet' : 'ok', x == null ? '' : x >= 1 ? '+' + x : 'pünktl.'), el('small', null, p.track || p.scheduledTrack ? 'Gl. ' + (p.track || p.scheduledTrack) : '')));
  }
  box.replaceChildren(el('h3', null, 'Nächste Abfahrten'), ul.children.length ? ul : el('p', 'leise', 'Keine Abfahrten gefunden.'));
}

export default {
  id: 'bahn', name: 'Bahn und Nahverkehr', kurz: 'Bahn', was: 'Züge, Bahnhöfe, Gleisnetz', icon: ICON,
  ebenen: [
    { id: 'zuege', name: 'Züge und S-Bahnen', eins: 'Zug', viele: 'Züge', an: true, zoom: 7, takt: 30, src: ['transitous'], max: 200, vorrang: 2, etikettAb: 0,
      laden: async c => (await fahrten(c)).filter(z => FERN.includes(z.mode) || REGIO.includes(z.mode)).map(zug) },
    { id: 'stadt', name: 'Tram, U-Bahn, Bus', eins: 'Bahn oder Bus', viele: 'Bahnen und Busse', an: false, zoom: 12, takt: 30, src: ['transitous'], max: 150, vorrang: 1, etikettAb: 0,
      laden: async c => (await fahrten(c)).filter(z => !FERN.includes(z.mode) && !REGIO.includes(z.mode)).map(zug) },
    { id: 'halte', name: 'Bahnhöfe', eins: 'Bahnhof', viele: 'Bahnhöfe', an: true, zoom: 10, takt: 0, src: ['transitous'], max: 60, fest: true, etikettAb: 12.5,
      async laden(c) {
        const l = await getJSON(API + '/api/v6/map/stops?' + new URLSearchParams({ min: c.b.s + ',' + c.b.w, max: c.b.n + ',' + c.b.e, modes: [...FERN, ...REGIO].join(','), grouped: 'true', language: 'de' }), { signal: c.signal });
        return (Array.isArray(l) ? l : []).filter(s => s.stopId && s.lat != null).map(s => ({ id: s.stopId, look: 'klein', lat: s.lat, lon: s.lon, label: halt(s.name), title: halt(s.name), sub: 'Bahnhof', rang: s.importance || 0, rows: () => [], mehr: box => tafel(s.stopId, [s.lat, s.lon], box) }));
      } },
    { id: 'gleise', name: 'Gleisnetz', an: false, zoom: 8, src: ['orm'], kacheln: 'https://tiles.openrailwaymap.org/standard/{z}/{x}/{y}.png', opt: { maxZoom: 19, opacity: .75 } }
  ]
};

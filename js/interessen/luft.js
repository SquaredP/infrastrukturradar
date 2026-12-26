import { getJSON, dist, bearing, compass, compassLong, dest, nf, num, kmh, km, RAD, inBox } from '../util.js';

const FORM = {
  jet: 'M16 2C17.1 2 17.8 3.2 17.8 4.6V12L28.8 18.4V21L17.8 17.6V24.2L21.2 26.8V28.8L16 27.4L10.8 28.8V26.8L14.2 24.2V17.6L3.2 21V18.4L14.2 12V4.6C14.2 3.2 14.9 2 16 2Z',
  prop: 'M16 3C16.9 3 17.4 4 17.4 5.2V11H29V14L17.4 15V22.5L21 23.6V26H11V23.6L14.6 22.5V15L3 14V11H14.6V5.2C14.6 4 15.1 3 16 3Z',
  heli: 'M16 8A5 5 0 1 1 16 18A5 5 0 1 1 16 8ZM15.2 17.5H16.8V28H15.2ZM12.5 26.6H19.5V28.4H12.5ZM4.6 6.2L5.8 4.8L27.4 19.8L26.2 21.2ZM26.2 4.8L27.4 6.2L5.8 21.2L4.6 19.8Z',
  segel: 'M16 4C16.7 4 17 5 17 6V13L30.5 14.4V16L17 15.6V25L19.8 26V27.6H12.2V26L15 25V15.6L1.5 16V14.4L15 13V6C15 5 15.3 4 16 4Z'
};
const ART = { A1: 'Leichtflugzeug', A2: 'Kleines Flugzeug', A3: 'Verkehrsflugzeug', A4: 'Verkehrsflugzeug', A5: 'Großraumflugzeug', A6: 'Hochleistungsflugzeug', A7: 'Hubschrauber', B1: 'Segelflugzeug', B2: 'Ballon', B4: 'Ultraleicht', B6: 'Drohne' };
const NOTFALL = { 7500: 'Entführung (7500)', 7600: 'Funkausfall (7600)', 7700: 'Notfall (7700)' };
const FT = 0.3048, KN = 0.514444;

function flugzeug(a, now) {
  if (num(a.lat) == null || num(a.lon) == null || !a.hex) return null;
  const boden = a.alt_baro === 'ground', ts = now - (num(a.seen_pos) ?? num(a.seen) ?? 0) * 1000;
  const alt = boden ? 0 : (num(a.alt_baro) ?? num(a.alt_geom)), gs = num(a.gs), trk = num(a.track) ?? num(a.true_heading), vr = num(a.baro_rate) ?? num(a.geom_rate) ?? 0;
  const cs = String(a.flight || '').trim(), name = cs || a.r || a.hex.toUpperCase(), ec = a.category || '';
  const form = ec === 'A7' ? 'heli' : ec === 'B1' || ec === 'B4' ? 'segel' : ec === 'A1' ? 'prop' : 'jet';
  const p0 = [a.lat, a.lon], v = gs != null ? gs * KN : 0;
  const pos = t => boden || trk == null || v < 15 ? p0 : dest(p0, trk, v * Math.min(60, Math.max(0, (t - ts) / 1000)));
  const hoch = alt == null ? '' : boden ? 'am Boden' : nf(Math.round(alt * FT / 50) * 50) + ' m';
  return {
    id: a.hex.toLowerCase(), look: 'form', form: FORM[form], hdg: trk ?? 0, alt: now - ts > 60000,
    lat: a.lat, lon: a.lon, ts, pos, label: name, title: name, warn: NOTFALL[a.squawk],
    sub: [a.desc || a.t || ART[ec], hoch].filter(Boolean).join(' · '),
    /* Blickrichtung: unter welchem Winkel steht das Flugzeug am Himmel? */
    nah(ref) {
      if (boden || alt == null) return null;
      const q = pos(Date.now()), d = dist(ref, q), w = Math.atan2(alt * FT, d) / RAD;
      return d < 40000 && w > 5 ? 'Blick nach ' + compass(bearing(ref, q)) + ', ' + nf(w) + '° hoch' : null;
    },
    rows: () => [['Höhe', alt == null ? '–' : boden ? 'am Boden' : nf(alt * FT) + ' m (' + nf(alt) + ' ft)' + (vr > 250 ? ', steigt' : vr < -250 ? ', sinkt' : '')],
      ['Tempo', gs == null ? '–' : kmh(v)], ['Kurs', trk == null ? '–' : compassLong(trk) + ' (' + nf(trk) + '°)'],
      ['Typ', a.desc || a.t], ['Kennzeichen', a.r], ['Halter', a.ownOp], ['Art', ART[ec]]],
    spur: () => boden || trk == null || v < 15 ? [] : [{ c: [pos(Date.now()), dest(p0, trk, v * 300)], dash: true }],
    links: [['Verlauf bei adsb.lol', 'https://adsb.lol/?icao=' + encodeURIComponent(a.hex)], ...(a.r ? [['Fotos', 'https://www.planespotters.net/search?q=' + encodeURIComponent(a.r)]] : [])],
    beweglich: true
  };
}
let plaetze = null;
const metarFarbe = { VFR: '#1f8a4c', MVFR: '#1f66b8', IFR: '#c8202f', LIFR: '#93358d' };
const metarText = { VFR: 'gute Sicht (VFR)', MVFR: 'eingeschränkte Sicht (MVFR)', IFR: 'schlechte Sicht (IFR)', LIFR: 'sehr schlechte Sicht (LIFR)' };

export default {
  id: 'luft', name: 'Luftfahrt', kurz: 'Luft', was: 'Flugzeuge, Flughäfen, Flugwetter', icon: FORM.jet, box: 32,
  ebenen: [
    { id: 'flugzeuge', name: 'Flugzeuge', eins: 'Flugzeug', viele: 'Flugzeuge', an: true, zoom: 7, takt: 10, src: ['adsb'], max: 250, vorrang: 3, etikettAb: 8.5,
      async laden(c) {
        const r = Math.min(250, Math.max(10, Math.ceil(dist(c.c, [c.b.n, c.b.e]) / 1852)));
        const j = await getJSON(c.cfg.flugProxy.replace(/\/+$/, '') + '/v2/point/' + c.c[0].toFixed(3) + '/' + c.c[1].toFixed(3) + '/' + r, { signal: c.signal });
        const now = Date.now(); return (j.ac || j.aircraft || []).map(a => flugzeug(a, now)).filter(Boolean);
      } },
    { id: 'flughaefen', name: 'Flughäfen und Flugplätze', eins: 'Flugplatz', viele: 'Flugplätze', an: true, zoom: 6, takt: 0, src: ['ourairports'], max: 80, fest: true, etikettAb: 9,
      async laden(c) {
        if (!plaetze) plaetze = (await getJSON('data/flughaefen.json', { signal: c.signal })).p;
        return plaetze.filter(p => inBox(c.b, p[3], p[4]) && c.z >= [6, 8, 11][p[2]]).map(p => ({
          id: p[0], look: p[2] === 2 ? 'klein' : 'punkt', lat: p[3], lon: p[4], label: p[2] === 2 ? p[1] : p[6] || p[0], etikettAb: p[2] === 2 ? 12.5 : 8, title: p[1], rang: 2 - p[2],
          sub: ['Internationaler Flughafen', 'Regionalflughafen', 'Kleiner Flugplatz'][p[2]], rows: () => [['ICAO', p[0]], ['IATA', p[6]], ['Höhe', p[5] == null ? null : nf(p[5] * FT) + ' m ü. NN']]
        }));
      } },
    { id: 'metar', name: 'Flugwetter', eins: 'Flugwettermeldung', viele: 'Flugwettermeldungen', an: false, zoom: 7, takt: 300, src: ['awc'], max: 80, fest: true,
      async laden(c) {
        const b = [c.b.s, c.b.w, c.b.n, c.b.e].map(x => x.toFixed(2)).join(',');
        const j = await getJSON(c.cfg.flugProxy.replace(/\/+$/, '') + '/metar?bbox=' + b, { signal: c.signal });
        return (Array.isArray(j) ? j : []).filter(m => num(m.lat) != null).map(m => ({
          id: m.icaoId, look: 'pille', farbe: metarFarbe[m.fltCat], lat: m.lat, lon: m.lon, label: num(m.temp) != null ? nf(m.temp) + '°' : m.icaoId, title: 'Flugwetter ' + (m.name ? String(m.name).split(',')[0] : m.icaoId),
          sub: metarText[m.fltCat] || 'Wettermeldung', rows: () => [['Sicht', metarText[m.fltCat]], ['Wind', num(m.wspd) == null ? null : (num(m.wdir) != null ? 'aus ' + compassLong(m.wdir) + ', ' : '') + kmh(m.wspd * KN)],
            ['Temperatur', num(m.temp) == null ? null : nf(m.temp) + ' °C'], ['Luftdruck', num(m.altim) == null ? null : nf(m.altim) + ' hPa'], ['Original', m.rawOb]]
        }));
      } }
  ]
};

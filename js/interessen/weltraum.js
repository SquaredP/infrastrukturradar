import { getJSON, store, parseCsv, nf, hhmm, compassLong, km, RAD, kmh } from '../util.js';

const ICON = 'M9.800 8.400l5.800 5.800-1.400 1.400-5.800-5.800zM2.500 7.500l5-5 4 4-5 5zm10 10l5-5 4 4-5 5zM4 15.500a5 5 0 0 0 4.500 4.500v2A7 7 0 0 1 2 15.500zm3.500 0a1.500 1.500 0 0 0 1 1v2a3.500 3.500 0 0 1-3-3z';
let S = null, sats = null, laeuft = null;
/* Bahndaten höchstens alle 6 Stunden holen (CelesTrak bittet um maximal eine Abfrage je 2 Stunden) */
async function bahnen() {
  if (sats) return sats; if (laeuft) return laeuft;
  laeuft = (async () => {
    S = S || await import('../../vendor/satellite/satellite.mjs');
    let c = store.get('sat', null);
    if (!c || Date.now() - c.at > 216e5) {
      try {
        const t = []; for (const g of ['stations', 'visual']) t.push(await getJSON('https://celestrak.org/NORAD/elements/gp.php?GROUP=' + g + '&FORMAT=csv', { text: true }));
        const m = new Map(); for (const r of t.flatMap(parseCsv)) if (r.NORAD_CAT_ID) m.set(r.NORAD_CAT_ID, r);
        c = { at: Date.now(), r: [...m.values()] }; store.set('sat', c);
      } catch (e) { if (!c) throw e; }
    }
    sats = c.r.map(r => { try { const o = {}; for (const [k, v] of Object.entries(r)) o[k] = v !== '' && !isNaN(v) && !/^OBJECT|^EPOCH$|^CLASS/.test(k) ? +v : v; return { id: r.NORAD_CAT_ID, name: r.OBJECT_NAME, rec: S.json2satrec(o) }; } catch { return null; } }).filter(Boolean);
    return sats;
  })();
  try { return await laeuft; } finally { laeuft = null; }
}
function ort(s, t) {
  const d = new Date(t), p = S.propagate(s.rec, d); if (!p || !p.position) return null;
  const g = S.gstime(d), q = S.eciToGeodetic(p.position, g);
  return { lat: S.degreesLat(q.latitude), lon: S.degreesLong(q.longitude), h: q.height, v: Math.hypot(p.velocity.x, p.velocity.y, p.velocity.z), eci: p.position, g };
}
function blick(ref, o) { const l = S.ecfToLookAngles({ latitude: ref[0] * RAD, longitude: ref[1] * RAD, height: .1 }, S.eciToEcf(o.eci, o.g)); return { el: l.elevation / RAD, az: (l.azimuth / RAD + 360) % 360 }; }
/* Mit bloßem Auge sichtbar: Satellit in der Sonne, am Boden dunkel (Sonne tiefer als 6 Grad unter dem Horizont) */
function sichtbar(ref, o, t) {
  const d = new Date(t), sun = S.sunPos(S.jday(d)).rsun, r = [sun.x, sun.y, sun.z], n = Math.hypot(...r), lst = o.g + ref[1] * RAD, z = [Math.cos(ref[0] * RAD) * Math.cos(lst), Math.cos(ref[0] * RAD) * Math.sin(lst), Math.sin(ref[0] * RAD)];
  const hoehe = Math.asin((r[0] * z[0] + r[1] * z[1] + r[2] * z[2]) / n) / RAD;
  return hoehe < -6 && S.shadowFraction(sun, o.eci) < .5;
}
const NAMEN = { 25544: 'ISS', 48274: 'Tiangong (China)', 20580: 'Hubble-Teleskop' };
const name = s => NAMEN[s.id] || s.name.replace(/\s+/g, ' ');
const crew = s => s.id === '25544' || s.id === '48274';
/* Nächster Überflug: erster Bogen über 10 Grad in den nächsten 48 Stunden, sichtbare bevorzugt */
export function ueberflug(ref, s, von = Date.now()) {
  let akt = null, erster = null;
  for (let t = von; t < von + 1728e5; t += 30000) {
    const o = ort(s, t); if (!o) return null; const b = blick(ref, o);
    if (b.el > 10) { if (!akt) akt = { ab: t, azAb: b.az, el: 0, sicht: false }; if (b.el > akt.el) { akt.el = b.el; akt.az = b.az; akt.hoch = t; } akt.bis = t; akt.azBis = b.az; akt.sicht = akt.sicht || sichtbar(ref, o, t); }
    else if (akt) { if (akt.sicht) return akt; erster = erster || akt; akt = null; }
  }
  return erster;
}
const wann = t => { const d = new Date(t), h = new Date(), m = new Date(h.getTime() + 864e5); return (d.toDateString() === h.toDateString() ? 'heute ' : d.toDateString() === m.toDateString() ? 'morgen ' : d.toLocaleDateString('de-DE', { weekday: 'short' }) + ' ') + hhmm(t); };

export default {
  id: 'weltraum', name: 'Weltraum', kurz: 'Weltraum', was: 'ISS, Satelliten, Überflüge', icon: ICON,
  ebenen: [
    { id: 'satelliten', name: 'ISS und helle Satelliten', eins: 'Satellit', viele: 'Satelliten', an: true, zoom: 0, takt: 0, src: ['celestrak'], max: 60, vorrang: 1, etikettAb: 0, welt: true, ohneListe: true,
      async laden() {
        return (await bahnen()).map(s => { const o = ort(s, Date.now()); if (!o) return null; let letzt = o;
          return { id: s.id, look: 'pille', voll: crew(s), lat: o.lat, lon: o.lon, rang: crew(s) ? 9 : 0, label: name(s), title: name(s), sub: 'Höhe ' + nf(o.h) + ' km', pos: t => { const n = ort(s, t); if (n) letzt = n; return [letzt.lat, letzt.lon]; },
            rows: () => [['Flughöhe', nf(letzt.h) + ' km'], ['Tempo', kmh(letzt.v * 1000)]], spur: () => bahn(s), links: [], beweglich: true, folgeZoom: 4 }; }).filter(Boolean);
      } }
  ],
  async extra(ref) {
    const l = await bahnen(), t = Date.now(), o = [], iss = l.find(s => s.id === '25544');
    if (iss) { const u = ueberflug(ref, iss, t); if (u) o.push({ title: 'Nächster ISS-Überflug', sub: 'Steigt im ' + compassLong(u.azAb) + ' auf, höchster Punkt ' + nf(u.el) + '° im ' + compassLong(u.az) + (u.sicht ? '. Mit bloßem Auge sichtbar, wenn es klar ist' : '. Nicht sichtbar: zu hell oder im Erdschatten'), rechts: wann(u.ab), src: 'celestrak', auf: ['weltraum.satelliten', '25544'] }); }
    const da = l.map(s => { const x = ort(s, t); return x && { s, x, b: blick(ref, x) }; }).filter(x => x && x.b.el > 20).sort((a, b) => b.b.el - a.b.el);
    for (const { s, x, b } of da.slice(0, 5)) o.push({ title: name(s), sub: 'jetzt über dir: ' + nf(b.el) + '° hoch im ' + compassLong(b.az) + ' · ' + nf(x.h) + ' km', rechts: sichtbar(ref, x, t) ? 'sichtbar' : '', src: 'celestrak', auf: ['weltraum.satelliten', s.id] });
    return o;
  }
};
/* Bodenspur: 10 Minuten zurück, 90 Minuten voraus, an der Datumsgrenze geteilt */
function bahn(s) {
  const t = Date.now(), out = []; let c = [];
  for (let m = -10; m <= 90; m++) { const o = ort(s, t + m * 60000); if (!o) break; if (c.length && Math.abs(c.at(-1)[1] - o.lon) > 180) { out.push({ c, dash: true }); c = []; } c.push([o.lat, o.lon]); }
  if (c.length) out.push({ c, dash: true }); return out;
}

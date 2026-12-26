import { getJSON, tileKeys, inBox, nf, hhmm } from '../util.js';

const ICON = 'M13.500 1.500L4.500 13.500H10.500L9 22.500 19.500 9.500H12.800z';
const TYP = { windon: 'Windpark', windoff: 'Windpark auf See', solar: 'Solarpark', wasser: 'Wasserkraftwerk', pump: 'Pumpspeicher', bio: 'Biomasse, Biogas', gas: 'Gaskraftwerk', kern: 'Kernkraftwerk', stein: 'Steinkohlekraftwerk', braun: 'Braunkohlekraftwerk', oel: 'Ölkraftwerk', muell: 'Müllheizkraftwerk', batt: 'Batteriespeicher', sonst: 'Kraftwerk' };
const FARBE = { windon: '#3f8fd6', windoff: '#2b66b1', solar: '#c98f00', wasser: '#0f8d7c', pump: '#0f8d7c', bio: '#5a8a2e', gas: '#cf6a2a', kern: '#7a4fc9', stein: '#5a5f66', braun: '#7d5a3c', batt: '#b0417f' };
const volt = { 380: ['380/400 kV', '#c8362f', 3], 220: ['220–275 kV', '#2f8a4a', 2.4], 110: ['110–150 kV', '#8a9290', 1.5], dc: ['Gleichstrom (HGÜ)', '#7a4fc9', 3] };
const cache = new Map();
const hol = (c, p, ttl = 6 * 36e5) => { const x = cache.get(p); if (x && Date.now() - x.at < ttl) return x.d; const d = getJSON(c.cfg.strom + p, { timeout: 30000 }); cache.set(p, { at: Date.now(), d }); d.catch(() => cache.delete(p)); return d; };
const mw = v => v >= 1000 ? nf(v / 1000, 1) + ' GW' : nf(v, v < 10 ? 1 : 0) + ' MW';
const ERN = /wind|solar|hydro run|hydro water reservoir|biomass|geothermal|renewable waste|^others? renew/i, KEIN = /load|residual|renewable share|cross.?border|pumped storage consumption/i;

export default {
  id: 'energie', name: 'Energie', kurz: 'Energie', was: 'Kraftwerke, Stromnetz, Strommix', icon: ICON,
  ebenen: [
    { id: 'kraftwerke', name: 'Kraftwerke', eins: 'Kraftwerk', viele: 'Kraftwerke', an: true, zoom: 5, takt: 0, src: ['ppm'], max: 150, fest: true, nachGroesse: true,
      async laden(c) {
        const g = await hol(c, 'plants/big.json'), m = g.meta || {}, l = [...(g.p || [])], k = [];
        if (c.z >= 7) k.push(...tileKeys(c.b, 5).filter(x => (m.mid || []).includes(x)).map(x => 'm/' + x));
        if (c.z >= 12.5) k.push(...tileKeys(c.b, 1).filter(x => (m.tiles || []).includes(x)).map(x => 't/' + x));
        for (const t of await Promise.all(k.map(x => hol(c, 'plants/' + x + '.json').catch(() => [])))) l.push(...t);
        return l.filter(r => inBox(c.b, r[4], r[5])).map(r => ({ id: String(r[0]), look: 'kreis', farbe: FARBE[r[2]], groesse: Math.round(Math.min(30, 10 + Math.sqrt(r[3]) / 2.6)), lat: r[4], lon: r[5], rang: r[3], etikettAb: r[3] >= 300 ? 8 : r[3] >= 50 ? 10.5 : 13, label: r[1], title: r[1], sub: (TYP[r[2]] || 'Kraftwerk') + ' · ' + mw(r[3]),
          rows: () => [['Art', TYP[r[2]] || 'Kraftwerk'], ['Leistung', mw(r[3])], ['In Betrieb seit', r[6] ? String(r[6]) : null], ['Stilllegung geplant', r[7] ? String(r[7]) : null], ['Technik', r[9]]], links: [['Im Stromradar ansehen', c.cfg.strom.replace(/data\/?$/, '')]] }));
      } },
    { id: 'netz', name: 'Stromnetz', an: true, zoom: 6, src: ['osmstrom'], linien: true,
      async laden(c) {
        const m = await hol(c, 'grid/meta.json'), k = tileKeys(c.b, 5).filter(x => (m.e || []).includes(x)).map(x => 'e/' + x);
        if (c.z >= 9) k.push(...tileKeys(c.b, 1).filter(x => (m.h || []).includes(x)).map(x => 'h/' + x));
        const o = [];
        for (const t of await Promise.all(k.map(x => hol(c, 'grid/' + x + '.json').catch(() => ({}))))) for (const l of t.l || []) {
          const v = volt[l[0]] || volt[110], p = []; let drin = false; for (let i = 0; i < l[2].length; i += 2) { p.push([l[2][i], l[2][i + 1]]); if (!drin && inBox(c.b, l[2][i], l[2][i + 1])) drin = true; }
          if (drin) o.push({ c: p, farbe: v[1], breite: v[2], dash: l[1] ? '5 5' : null, title: 'Stromleitung ' + v[0], sub: l[1] ? 'Erdkabel' : 'Freileitung' });
        }
        return o;
      } }
  ],
  async extra(ref, c) {
    const j = await hol(c, 'live.json', 300000), m = j.mix || j.de || j, s = m.s; if (!s || !m.t) return [];
    let i = m.t.length - 1; const arten = Object.entries(s).filter(([k]) => !KEIN.test(k));
    while (i > 0 && arten.filter(([, v]) => v[i] != null).length < arten.length * .6) i--;
    let sum = 0, ern = 0, top = ['', 0]; for (const [k, v] of arten) { const x = Math.max(0, v[i] || 0); sum += x; if (ERN.test(k)) ern += x; if (x > top[1]) top = [k, x]; }
    if (!sum) return [];
    const de = { 'Wind onshore': 'Wind an Land', 'Wind offshore': 'Wind auf See', Solar: 'Sonne', Biomass: 'Biomasse', 'Fossil gas': 'Erdgas', 'Fossil hard coal': 'Steinkohle', 'Fossil brown coal / lignite': 'Braunkohle', 'Hydro Run-of-River': 'Laufwasser' };
    return [{ title: 'Strommix Deutschland', sub: 'Meiste Erzeugung: ' + (de[top[0]] || top[0]) + ' · Stand ' + hhmm(m.t[i] * 1000) + (Date.now() / 1000 - m.t[i] > 10800 ? ' (veraltet, Quelle gerade gestört)' : ''), rechts: nf(ern / sum * 100) + ' % erneuerbar', src: 'echarts' }];
  }
};

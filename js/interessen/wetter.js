import { getJSON, nf, compass, inBox, hhmm, ago } from '../util.js';

const ICON = 'M7 15.500A4.700 4.700 0 0 1 6.600 6.200a6 6 0 0 1 11.500 1.300 4.100 4.100 0 0 1-.4 8zM8.200 17.500h2l-1.300 4h-2zm4.200 0h2l-1.300 4h-2zm4.200 0h2l-1.300 4h-2z';
const LAGE = { 'clear-day': 'sonnig', 'clear-night': 'klar', 'partly-cloudy-day': 'leicht bewölkt', 'partly-cloudy-night': 'leicht bewölkt', cloudy: 'bewölkt', fog: 'Nebel', wind: 'windig', rain: 'Regen', sleet: 'Schneeregen', snow: 'Schnee', hail: 'Hagel', thunderstorm: 'Gewitter' };
const WMS = 'https://maps.dwd.de/geoserver/dwd/wms';
const BS = 'https://api.brightsky.dev/';

export default {
  id: 'wetter', name: 'Wetter und Natur', kurz: 'Wetter', was: 'Regenradar, Warnungen, Erdbeben', icon: ICON,
  ebenen: [
    { id: 'regen', name: 'Regenradar', an: true, zoom: 0, src: ['dwd'], wms: WMS, layers: 'dwd:Niederschlagsradar', opt: { opacity: .6 }, neu: 300 },
    { id: 'warnungen', name: 'Unwetterwarnungen', an: true, zoom: 0, src: ['dwd'], wms: WMS, layers: 'dwd:Warnungen_Gemeinden_vereinigt', opt: { opacity: .45 }, neu: 300 },
    { id: 'beben', name: 'Erdbeben (letzte 7 Tage)', eins: 'Erdbeben', viele: 'Erdbeben', an: true, zoom: 0, takt: 600, src: ['usgs'], max: 150, fest: true, etikettAb: 0, ohneZahl: true,
      async laden(c) {
        const j = await getJSON('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson', { signal: c.signal });
        return (j.features || []).filter(f => inBox(c.b, f.geometry.coordinates[1], f.geometry.coordinates[0])).map(f => { const p = f.properties, g = f.geometry.coordinates;
          return { id: f.id, look: 'pille', lat: g[1], lon: g[0], rang: p.mag, label: 'M ' + nf(p.mag, 1), title: 'Erdbeben, Stärke ' + nf(p.mag, 1), sub: ago(p.time), rows: () => [['Stärke', nf(p.mag, 1)], ['Ort', p.place], ['Zeit', new Date(p.time).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })], ['Tiefe', nf(g[2]) + ' km']], links: [['Details beim USGS', p.url]] }; });
      } }
  ],
  async extra(ref) {
    const q = '?lat=' + ref[0].toFixed(3) + '&lon=' + ref[1].toFixed(3), o = [];
    const [w, a] = await Promise.allSettled([getJSON(BS + 'current_weather' + q), getJSON(BS + 'alerts' + q)]);
    if (a.status === 'fulfilled') for (const x of (a.value.alerts || []).slice(0, 4)) o.push({ title: x.headline_de || x.event_de, sub: (x.expires ? 'bis ' + new Date(x.expires).toLocaleString('de-DE', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) + ' Uhr' : ''), warn: true, text: [x.description_de, x.instruction_de].filter(Boolean).join('\n\n'), src: 'brightsky' });
    if (w.status === 'fulfilled' && w.value.weather) { const x = w.value.weather, s = (w.value.sources || [])[0];
      o.push({ title: (x.temperature == null ? '' : nf(x.temperature) + ' °C, ') + (LAGE[x.icon] || 'Wetter'), sub: 'Wind ' + (x.wind_speed_10 == null ? '–' : nf(x.wind_speed_10) + ' km/h aus ' + compass(x.wind_direction_10 || 0)) + (x.wind_gust_speed_10 >= 35 ? ', Böen ' + nf(x.wind_gust_speed_10) : '') + (s ? ' · Station ' + s.station_name : ''), rechts: hhmm(Date.parse(x.timestamp)), src: 'brightsky' }); }
    if (!o.length) throw new Error('Wetter nicht erreichbar');
    return o;
  }
};

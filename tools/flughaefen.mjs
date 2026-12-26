// Baut data/flughaefen.json aus OurAirports (gemeinfrei): Flughäfen und Flugplätze in Europa.
//   node tools/flughaefen.mjs [airports.csv]
import { readFile, writeFile } from 'node:fs/promises';
const SRC = 'https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/airports.csv';
const txt = process.argv[2] ? await readFile(process.argv[2], 'utf8') : await (await fetch(SRC)).text();
const rows = []; let row = [], f = '', q = false;
for (let i = 0; i < txt.length; i++) {
  const c = txt[i];
  if (q) { if (c === '"') { if (txt[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
  else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
  else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; } else if (c !== '\r') f += c;
}
const h = rows.shift(), k = n => h.indexOf(n), T = { large_airport: 0, medium_airport: 1, small_airport: 2 };
const p = rows.filter(r => r[k('type')] in T && r[k('continent')] === 'EU' && r[k('iso_country')] !== 'RU').map(r => [r[k('ident')], r[k('name')], T[r[k('type')]], +(+r[k('latitude_deg')]).toFixed(4), +(+r[k('longitude_deg')]).toFixed(4), r[k('elevation_ft')] === '' ? null : +r[k('elevation_ft')], r[k('iata_code')] || '']);
await writeFile('data/flughaefen.json', JSON.stringify({ quelle: 'OurAirports (gemeinfrei)', stand: new Date().toISOString().slice(0, 10), felder: ['icao', 'name', 'groesse', 'lat', 'lon', 'hoehe_ft', 'iata'], p }));
console.log(p.length, 'Plätze');

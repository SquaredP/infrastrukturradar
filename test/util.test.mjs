import test from 'node:test'; import assert from 'node:assert/strict';
import { dist, bearing, dest, compass, decodePolyline, declutter, covers, tileKeys, parseCsv, title, km } from '../js/util.js';
import { lesen, ort, halt, linie } from '../js/interessen/bahn.js';
import { schiffsname } from '../js/interessen/wasser.js';
const nah = (a, b, e) => assert.ok(Math.abs(a - b) <= e, a + ' statt ' + b);
test('Entfernung und Kurs Mannheim–Heidelberg', () => { const a = [49.4793, 8.4699], b = [49.4036, 8.6756]; nah(dist(a, b), 17120, 150); nah(bearing(a, b), 119.4, 1); assert.equal(compass(119), 'SO'); });
test('Zielpunkt ist Umkehrung der Entfernung', () => { const a = [49.5, 8.5], b = dest(a, 77, 12345); nah(dist(a, b), 12345, .5); nah(bearing(a, b), 77, .01); });
test('Polyline mit 5 Nachkommastellen', () => assert.deepEqual(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@', 5), [[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]]));
test('Beschriftungen: Vorrang gewinnt', () => assert.deepEqual(declutter([{ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 0, w: 10, h: 10 }, { x: 30, y: 0, w: 10, h: 10 }]), [true, false, true]));
test('Ausschnitt und Kacheln', () => { assert.ok(covers({ s: 0, w: 0, n: 9, e: 9 }, { s: 1, w: 1, n: 8, e: 8 })); assert.ok(!covers(null, {})); assert.deepEqual(tileKeys({ s: 49.2, w: 8.1, n: 49.8, e: 9.1 }, 1), ['49_8', '49_9']); });
test('CSV, Schreibweise, Entfernungstext', () => { assert.equal(parseCsv('A,B\r\n1,x\n')[0].B, 'x'); assert.equal(title('KÖLN-DEUTZ (RHEIN)'), 'Köln-Deutz (Rhein)'); assert.equal(km(430), '450 m'); assert.equal(km(8300), '8,3 km'); });
test('Zug steht vor Abfahrt am Start, fährt danach und steht am Ziel', () => {
  const s = lesen([{ trips: [{ tripId: 'x', displayName: 'S3' }], mode: 'SUBURBAN', polyline: '_ibE_ibE_ibE?', departure: '2026-12-26T10:00:00Z', arrival: '2026-12-26T10:10:00Z', from: { name: 'A' }, to: { name: 'B' } }], 5)[0].segs;
  const t = Date.parse('2026-12-26T10:00:00Z'); assert.equal(ort(s, t - 1000).steht, true); nah(ort(s, t + 300000).p[0], (s[0].coords[0][0] + s[0].coords[1][0]) / 2, .001); assert.equal(ort(s, t + 700000).steht, true); assert.equal(ort(s, t - 1000).in, 'A'); assert.equal(ort(s, t + 700000).in, 'B'); });
test('Namen kürzen', () => { assert.equal(halt('Mannheim, Hauptbahnhof'), 'Mannheim Hbf'); assert.equal(linie('RB46 (13593)'), 'RB46'); assert.equal(schiffsname('MZF BIBER'), 'MZF Biber'); assert.equal(schiffsname('REPLAY'), 'Replay'); });

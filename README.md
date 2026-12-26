# Infrastrukturradar

Was passiert gerade um dich herum? Eine mobile Webseite, die Flugzeuge, Schiffe, Züge, Straßen, Stromnetz, Wetter und Satelliten auf einer Karte zeigt. Du wählst, was dich interessiert, und die passenden Ebenen kommen dazu.

Führt die Einzelradare zusammen: [Zugradar](https://github.com/SquaredP/zugradar), [Schiffsradar](https://github.com/SquaredP/schiffsradar), [Flugradar](https://github.com/SquaredP/flugradar), [Stromradar](https://github.com/SquaredP/stromradar). Stand: Machbarkeitsstudie (POC).

**Live:** https://squaredp.github.io/infrastrukturradar/ · [Produktkonzept](PRODUKT.md) · [Lizenzprüfung](LIZENZEN.md)

## Funktionen

- **Interessen wählen** beim ersten Start, später jederzeit unter „Interessen“. Oben auf der Karte schaltet ein Tipp ein Thema ein oder aus.
- **Um mich herum:** ein Satz und eine Liste zu allem im Umkreis von 5, 10 oder 25 km, bezogen auf Standort, Mein Ort oder Kartenmitte. Bei Flugzeugen mit Blickrichtung und Höhenwinkel.
- **Antippen** öffnet ein einheitliches Blatt mit Fakten und Quelle. Züge zeigen die nächsten Halte, Bahnhöfe die Abfahrten. Flugzeuge, Schiffe, Züge und Satelliten lassen sich verfolgen.
- **Quellen und Lizenzen** mit Ampel und Zustand jeder Quelle, dazu der Schalter „Nur frei nutzbare Quellen“.

| Interesse | Ebenen (ab Zoomstufe) |
|---|---|
| Luftfahrt | Flugzeuge (7), Flughäfen und Flugplätze (6), Flugwetter (7, aus) |
| Schifffahrt | Schiffe (9), Pegelstände (8,5), Seezeichen (11) |
| Bahn und Nahverkehr | Züge und S-Bahnen (7), Tram, U-Bahn, Bus (12, aus), Bahnhöfe (10), Gleisnetz (8, aus) |
| Straße | Baustellen und Sperrungen (9), Verkehrsmeldungen (9), Ladesäulen (9, aus) |
| Energie | Kraftwerke (5), Stromnetz (6), Strommix in der Liste |
| Wetter und Natur | Regenradar, Unwetterwarnungen, Erdbeben, Wetter am Ort in der Liste |
| Weltraum | ISS und helle Satelliten, nächster ISS-Überflug in der Liste |

„aus“ heißt: in der Voreinstellung ausgeschaltet.

## Genauigkeit

Flugzeuge und Schiffe senden ihre Position selbst (ADS-B, AIS); wo kein Empfänger steht, fehlen sie. Zwischen zwei Meldungen schreibt die Seite sie höchstens 60 Sekunden geradeaus fort. Zugpositionen sind **berechnet**, aus Fahrplan und Echtzeitprognose. Satelliten sind aus Bahndaten berechnet; ob die ISS sichtbar ist, ergibt sich aus Sonnenstand und Erdschatten, nicht aus der Bewölkung. **Nicht für Navigation, Flug- oder Törnplanung verwenden.**

## Technik

- Statische Seite aus JavaScript-Modulen, kein Build-Schritt, kein eigener Server.
- `js/app.js`: Karte, Laden, Marken, Blatt. `js/util.js`: Rechenfunktionen. `js/quellen.js`: Quellenverzeichnis; daraus entstehen Kartenangaben, Blatt und Lizenzseite.
- `js/interessen/*.js`: ein Modul je Interesse. **Neues Interesse:** Datei mit `id`, `name`, `icon` und `ebenen` anlegen, Quelle in `js/quellen.js` eintragen, in `js/app.js` importieren, Farbe in `app.css` ergänzen und die Adresse in der Content-Security-Policy in `index.html` freigeben. Eine Ebene liefert über `laden()` eine Liste einheitlicher Objekte oder nennt eine Kachel- oder WMS-Adresse.
- Karte: [Leaflet](https://leafletjs.com) für Ebenen und Bedienung, [MapLibre GL JS](https://maplibre.org) für die Vektor-Grundkarte. Browser ohne WebGL bekommen fertige Kartenbilder von basemap.de (nur Deutschland). Welche Autobahnen im Bild sind, liest die Seite aus den Straßennummern der OpenFreeMap-Kacheln.
- `config.json`: Adressen des Flugradar-Vermittlers und der Stromradar-Daten. Beide Projekte müssen dafür online bleiben; der Vermittler lässt nur Seiten unter `squaredp.github.io` zu.
- `data/flughaefen.json`: Flughäfen in Europa, neu erzeugen mit `node tools/flughaefen.mjs`.
- `vendor/`: Leaflet, MapLibre GL JS, vector-tile, satellite.js, Schrift Barlow, jeweils mit Lizenz. Keine Anfragen an fremde Skript- oder Schriftserver.

Es wird nur der sichtbare Ausschnitt geladen und nur, solange die Seite sichtbar ist. Bei Fehlern wartet die Seite von Mal zu Mal länger.

Lokal ausprobieren: `python3 -m http.server`, dann `http://localhost:8000`. Tests: `npm test`.

## Einrichtung

*Settings → Pages → Build and deployment → Source:* „GitHub Actions“ wählen, dann *Actions → „App bauen und veröffentlichen“ → Run workflow*. Ein Schlüssel ist nicht nötig.

## Datenschutz

Kein Konto, keine Cookies, kein Tracking. Auswahl und Mein Ort bleiben im Browser, den Standort fragt die Seite nur auf Knopfdruck ab. Die Datendienste, Cloudflare (Vermittler) und GitHub Pages sehen beim Abruf die IP-Adresse und den Kartenausschnitt.

## Neuerungen und Versionen

[RELEASE_NOTES.md](RELEASE_NOTES.md) in Alltagssprache (zeigt die App unter „Was ist neu?“), [CHANGELOG.md](CHANGELOG.md) technisch. Neue Version: beide ergänzen, `app-version` in `index.html` anheben, Tag `vx.y.z` setzen.

## Lizenz und Kontakt

Code: [MIT](LICENSE). Daten: siehe [LIZENZEN.md](LIZENZEN.md). Fragen und Hinweise bitte als [Issue](https://github.com/SquaredP/infrastrukturradar/issues).

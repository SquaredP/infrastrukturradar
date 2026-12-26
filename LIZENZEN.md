# Lizenzprüfung der Datenquellen

Stand: 26.12.2026. Grundlage sind die verlinkten Seiten der Anbieter. Das ist eine sorgfältige Einschätzung, keine Rechtsberatung.

## Ergebnis

**Als kostenlose, werbefreie Open-Source-App ist der Infrastrukturradar mit allen eingebauten Quellen machbar**, auch in den App Stores. Zwei Quellen (Autobahn GmbH, CelesTrak) nennen keine ausdrückliche Lizenz; dort vor dem Store-Start schriftlich nachfragen.

**Sobald die App Geld einnimmt** (Werbung, Kaufpreis, Bezahlfunktionen), fallen Transitous (Züge) und die OpenRailwayMap-Kacheln weg, und Schiffspositionen brauchen einen bezahlten Tarif. Der Schalter „Nur frei nutzbare Quellen“ unter *Interessen → Quellen und Lizenzen* zeigt, was dann übrig bliebe.

## Eingebaute Quellen

| Quelle | Wofür | Lizenz oder Bedingung | Kostenlos, werbefrei, Open Source | Mit Einnahmen |
|---|---|---|---|---|
| [OpenFreeMap](https://openfreemap.org/tos/) | Grundkarte | Daten ODbL, kein Schlüssel, kein Abruflimit | ja | ja |
| [basemap.de](https://sgx.geodatenzentrum.de/public/gdz/lizenz/deu/nutzungsbedingungen_basemapde.pdf) | Ersatzkarte ohne WebGL | CC BY 4.0, Quellenvermerk Pflicht | ja | ja |
| [adsb.lol](https://github.com/adsblol/api) | Flugzeuge | ODbL; Schlüssel künftig möglich | ja | ja, aber ohne den Ausweichweg airplanes.live im Vermittler |
| [airplanes.live](https://airplanes.live/api-guide) | Ausweichweg im Vermittler | nur nicht-kommerziell, 1 Abfrage pro Sekunde | ja | nein |
| [OurAirports](https://ourairports.com/data/) | Flughäfen | gemeinfrei | ja | ja |
| [NOAA AWC](https://aviationweather.gov/data/api/) | Flugwetter | gemeinfrei | ja | ja |
| [Open Waters AIS](https://openwaters.io/ais/pricing/) | Schiffe | kostenlos für werbefreie Open-Source-Apps, auch mit Spenden; Nennung [je Quelle](https://openwaters.io/ais/faq/license/) | ja | Tarif ab 14 US-Dollar im Monat |
| [PEGELONLINE](https://www.pegelonline.wsv.de) | Wasserstände | DL-DE Zero 2.0 | ja | ja |
| [OpenSeaMap](https://www.openseamap.org/index.php?L=1&id=faq) | Seezeichen | CC BY-SA 2.0 | ja | ja |
| [Transitous](https://transitous.org/api/) | Züge, Abfahrten | nur quelloffen und nicht-kommerziell; Link auf die Quellenliste und Kontaktangabe Pflicht; viele Nutzer vorher absprechen | ja | **nein** |
| [OpenRailwayMap](https://wiki.openstreetmap.org/wiki/OpenRailwayMap/API) | Gleisnetz | Kacheln CC BY-SA 2.0; App muss kostenlos und ohne Anmeldung sein | ja, bei kleiner Nutzung | nur mit eigenem Server |
| [Autobahn GmbH](https://autobahn.api.bund.dev) | Baustellen, Sperrungen, Ladesäulen | öffentliche Schnittstelle, **keine Lizenz gefunden** | anfragen | anfragen |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Stromnetz | ODbL | ja | ja |
| [powerplantmatching](https://github.com/PyPSA/powerplantmatching) | Kraftwerke | CC BY 4.0 | ja | ja |
| [Energy-Charts](https://api.energy-charts.info/llms.txt) | Strommix | CC BY 4.0 (Preise teils eingeschränkt, nicht verwendet) | ja | ja |
| [Deutscher Wetterdienst](https://www.dwd.de/copyright) | Regenradar, Warnungen | CC BY 4.0 | ja | ja |
| [Bright Sky](https://brightsky.dev) | Wetter am Ort | frei für alle Zwecke, Daten DWD | ja | ja |
| [USGS](https://earthquake.usgs.gov) | Erdbeben | gemeinfrei | ja | ja |
| [CelesTrak](https://celestrak.org/usage-policy.php) | Satellitenbahnen | Nutzungsregeln statt Lizenz: höchstens eine Abfrage je 2 Stunden | ja, bei vielen Nutzern zentral holen | anfragen |
| [Nominatim](https://operations.osmfoundation.org/policies/nominatim/) | Ortssuche | Daten ODbL, öffentlicher Server nur für geringe Nutzung | ja | besser eigener oder bezahlter Dienst |

## Bewusst nicht übernommen

- **Esri-Grundkarte** (in Zug-, Schiffs-, Flug- und Stromradar): setzt laut Esri ein [ArcGIS-Konto](https://www.esri.com/content/dam/arcgisonline/docs/tou_summary.pdf) voraus, und der verwendete graue Kartendienst wird [nicht mehr aktualisiert](https://elevation3dqa.arcgis.com/arcgis/rest/services/Canvas/World_Light_Gray_Base/MapServer). Ersatz: OpenFreeMap.
- **aisstream.io** (Rückfall im Schiffs- und Ruderradar): keine veröffentlichten Nutzungsbedingungen; [laut Open Waters](https://openwaters.io/ais/faq/license/) Abschaltung zum 31.12.2026.
- **AirLabs** (Flugpläne im Flugradar): Gratis-Tarif nur für persönliche Nutzung.
- **openAIP** (Luftraum): CC BY-NC, braucht einen eigenen Schlüssel.

## Änderung ab 1. Januar 2027

AISHub, eine der Quellen hinter Open Waters, erlaubt dann nur noch die Anzeige mit Quellenangabe. Schiffspositionen dürfen nicht als Datei oder Schnittstelle weitergegeben werden. Der Infrastrukturradar zeigt sie nur an und speichert oder verteilt nichts.

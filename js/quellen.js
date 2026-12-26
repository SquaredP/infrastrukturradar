/* Quellenverzeichnis: einzige Stelle für Lizenz, Pflichtangabe und Einschätzung.
   Aus dieser Liste entstehen die Angaben auf der Karte, im Detailblatt und auf der Seite „Quellen und Lizenzen“.
   frei: 'ja'     auch in einer kommerziellen App nutzbar (Pflichtangabe beachten)
         'nc'     nur nicht-kommerziell; für eine kostenlose, werbefreie Open-Source-App in Ordnung
         'offen'  keine ausdrückliche Lizenz gefunden, vor einem App-Store-Start beim Anbieter klären
   Stand der Prüfung: 26.12.2026. Keine Rechtsberatung. */
export const QUELLEN = {
  karte: { n: 'OpenFreeMap', kurz: 'OpenFreeMap © OpenMapTiles © OpenStreetMap', url: 'https://openfreemap.org', was: 'Grundkarte', lic: 'ODbL (Daten)', licUrl: 'https://www.openstreetmap.org/copyright', frei: 'ja',
    pflicht: 'OpenFreeMap © OpenMapTiles, © OpenStreetMap-Mitwirkende', note: 'Ohne Schlüssel und ohne Abruflimit. Dienst ohne Verfügbarkeitszusage.' },
  basemapde: { n: 'basemap.de (BKG)', kurz: '© GeoBasis-DE / BKG 2026 CC BY 4.0', url: 'https://basemap.de', was: 'Ersatzkarte ohne WebGL', lic: 'CC BY 4.0', licUrl: 'https://creativecommons.org/licenses/by/4.0/', frei: 'ja', pflicht: '© GeoBasis-DE / BKG (2026) CC BY 4.0', note: 'Nur in Browsern ohne WebGL, nur Deutschland.' },
  adsb: { n: 'adsb.lol', kurz: 'adsb.lol', url: 'https://adsb.lol', was: 'Flugzeugpositionen', lic: 'ODbL 1.0', licUrl: 'https://opendatacommons.org/licenses/odbl/1-0/', frei: 'ja',
    pflicht: 'Flugdaten: adsb.lol (ODbL), bei Ausfall airplanes.live', note: 'Künftig eventuell mit Schlüssel. Der Vermittler weicht bei Ausfall auf airplanes.live aus; das ist nur nicht-kommerziell erlaubt und müsste für eine kommerzielle App raus.' },
  ourairports: { n: 'OurAirports', kurz: 'OurAirports', url: 'https://ourairports.com/data/', was: 'Flughäfen', lic: 'gemeinfrei', licUrl: 'https://ourairports.com/data/', frei: 'ja', pflicht: 'Flughäfen: OurAirports' },
  awc: { n: 'NOAA Aviation Weather Center', kurz: 'NOAA', url: 'https://aviationweather.gov/data/api/', was: 'Flugwetter (METAR)', lic: 'gemeinfrei (US-Behörde)', licUrl: 'https://aviationweather.gov/data/api/', frei: 'ja', pflicht: 'Flugwetter: NOAA AWC' },
  openwaters: { n: 'Open Waters AIS', kurz: 'Open Waters AIS', url: 'https://openwaters.io/ais/', was: 'Schiffspositionen', lic: 'je Quelle (ODbL, NLOD, CC BY, AISHub)', licUrl: 'https://openwaters.io/ais/faq/license/', frei: 'nc',
    pflicht: 'Schiffe: Open Waters AIS, AISHub contributors, Kystverket (NLOD), Digitraffic (CC BY 4.0)', note: 'Kostenlos für werbefreie Open-Source-Apps, auch mit Spenden. Werbung, Verkauf oder Bezahlfunktionen brauchen einen Tarif ab 14 US-Dollar im Monat.' },
  pegel: { n: 'PEGELONLINE', kurz: 'WSV', url: 'https://www.pegelonline.wsv.de', was: 'Wasserstände', lic: 'DL-DE Zero 2.0', licUrl: 'https://www.govdata.de/dl-de/zero-2-0', frei: 'ja', pflicht: 'Pegel: WSV, PEGELONLINE' },
  seamap: { n: 'OpenSeaMap', kurz: '© OpenSeaMap', url: 'https://www.openseamap.org', was: 'Seezeichen', lic: 'CC BY-SA 2.0', licUrl: 'https://creativecommons.org/licenses/by-sa/2.0/', frei: 'ja', pflicht: 'Seezeichen: © OpenSeaMap (CC BY-SA)' },
  transitous: { n: 'Transitous', kurz: 'Transitous', url: 'https://transitous.org/sources/', was: 'Züge, Nahverkehr, Abfahrten', lic: 'je Quelle', licUrl: 'https://transitous.org/api/', frei: 'nc',
    pflicht: 'Bahn: Transitous und Quellen', note: 'Nur für quelloffene, nicht-kommerzielle Projekte. Bei vielen Nutzern vorher absprechen.' },
  orm: { n: 'OpenRailwayMap', kurz: '© OpenRailwayMap', url: 'https://www.openrailwaymap.org', was: 'Gleisnetz', lic: 'CC BY-SA 2.0', licUrl: 'https://wiki.openstreetmap.org/wiki/OpenRailwayMap/API', frei: 'nc',
    pflicht: 'Gleise: © OpenRailwayMap (CC BY-SA)', note: 'Kacheln frei für kleine, öffentlich zugängliche, kostenlose Apps. Kommerziell nur mit eigenem Server.' },
  autobahn: { n: 'Autobahn GmbH des Bundes', kurz: 'Autobahn GmbH', url: 'https://autobahn.api.bund.dev', was: 'Baustellen, Sperrungen, Meldungen, Ladesäulen', lic: 'keine Angabe gefunden', licUrl: 'https://autobahn.api.bund.dev', frei: 'offen',
    pflicht: 'Straße: Autobahn GmbH des Bundes', note: 'Öffentliche Schnittstelle der Autobahn App, aber ohne ausdrückliche Lizenz. Vor einem App-Store-Start schriftlich anfragen.' },
  osmstrom: { n: 'OpenStreetMap', kurz: null, url: 'https://www.openstreetmap.org/copyright', was: 'Stromleitungen, Umspannwerke', lic: 'ODbL 1.0', licUrl: 'https://www.openstreetmap.org/copyright', frei: 'ja', pflicht: 'Stromnetz: © OpenStreetMap-Mitwirkende' },
  ppm: { n: 'powerplantmatching', kurz: 'powerplantmatching', url: 'https://github.com/PyPSA/powerplantmatching', was: 'Kraftwerke', lic: 'CC BY 4.0', licUrl: 'https://creativecommons.org/licenses/by/4.0/', frei: 'ja', pflicht: 'Kraftwerke: powerplantmatching (CC BY 4.0)' },
  echarts: { n: 'Energy-Charts, Fraunhofer ISE', kurz: 'Energy-Charts', url: 'https://www.energy-charts.info', was: 'Strommix Deutschland', lic: 'CC BY 4.0', licUrl: 'https://api.energy-charts.info', frei: 'ja', pflicht: 'Strommix: Energy-Charts / Fraunhofer ISE (CC BY 4.0)' },
  dwd: { n: 'Deutscher Wetterdienst', kurz: 'DWD', url: 'https://www.dwd.de', was: 'Regenradar, Unwetterwarnungen', lic: 'CC BY 4.0', licUrl: 'https://www.dwd.de/copyright', frei: 'ja', pflicht: 'Wetter: Deutscher Wetterdienst (CC BY 4.0)' },
  brightsky: { n: 'Bright Sky', kurz: 'Bright Sky', url: 'https://brightsky.dev', was: 'Wetter und Warnungen am Ort (DWD-Daten)', lic: 'CC BY 4.0 (DWD)', licUrl: 'https://brightsky.dev', frei: 'ja', pflicht: 'Wetter: Deutscher Wetterdienst über Bright Sky' },
  usgs: { n: 'U.S. Geological Survey', kurz: 'USGS', url: 'https://earthquake.usgs.gov', was: 'Erdbeben', lic: 'gemeinfrei (US-Behörde)', licUrl: 'https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits', frei: 'ja', pflicht: 'Erdbeben: USGS' },
  celestrak: { n: 'CelesTrak', kurz: 'CelesTrak', url: 'https://celestrak.org', was: 'Satellitenbahnen', lic: 'Nutzungsregeln, keine Lizenz', licUrl: 'https://celestrak.org/usage-policy.php', frei: 'offen',
    pflicht: 'Satelliten: CelesTrak', note: 'Frei abrufbar, höchstens einmal alle 2 Stunden. Für viele Nutzer die Daten einmal zentral holen und selbst ausliefern.' },
  nominatim: { n: 'Nominatim', kurz: 'Nominatim', url: 'https://nominatim.org', was: 'Ortssuche', lic: 'ODbL 1.0', licUrl: 'https://operations.osmfoundation.org/policies/nominatim/', frei: 'ja',
    pflicht: 'Ortssuche: © OpenStreetMap-Mitwirkende', note: 'Daten frei, der öffentliche Server ist aber nur für geringe Nutzung gedacht (1 Abfrage pro Sekunde für die ganze App).' }
};
export const AMPEL = { ja: ['Auch kommerziell nutzbar', 'g'], nc: ['Nur kostenlos und werbefrei', 'y'], offen: ['Lizenz klären', 'r'] };

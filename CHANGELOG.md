# Changelog

## [Unreleased]

### Geändert

- Autobahnen werden direkt aus den Vektorkacheln gelesen, unabhängig von der Darstellung
- Ersatzkarte von basemap.de für Browser ohne WebGL
- Regenradar und Warnungen als ein Bild je Ausschnitt statt vieler Kacheln, mit zwei weiteren Versuchen bei Fehlern
- Liegende Schiffe kleiner, in der Liste hinten und nicht mehr in der Zusammenfassung mitgezählt
- Kürzere Zug-, Halte- und Schiffsnamen
- Veröffentlichung hängt eine Versionskennung an alle Module

### Behoben

- Punkte verdeckten Beschriftungen
- Wartende Züge nannten als Standort den nächsten statt den aktuellen Halt

## [0.1.0] - 2026-12-26

### Hinzugefügt

- Karte aus Leaflet und MapLibre GL JS mit OpenFreeMap statt Esri
- Interessen-Module Luftfahrt, Schifffahrt, Bahn und Nahverkehr, Straße, Energie, Wetter und Natur, Weltraum
- Quellenverzeichnis mit Lizenzeinschätzung als einzige Grundlage für alle Quellenangaben
- „Um mich herum“, Mein Ort, Detailblatt, Verfolgen, Startauswahl
- Tests der Rechenfunktionen, Veröffentlichung über GitHub Actions

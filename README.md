# LEO – Strategy-Builder Preview

Eigenständiger Browser-Prototyp des LEO-v2-Strategie-Builders (Konzept 0.4.0).

## Vorschau

https://peterbarlok-netizen.github.io/Leo-Strategy-Builder-Preview/

## Konzept 0.4.0

- Der Builder startet ohne Demo-Strategie, vorgefertigte Bedingungen oder Beispielindikatoren.
- Die vier Regelbereiche BUY, SELL, STOP-LOSS und TAKE-PROFIT bleiben erhalten.
- Bedingungen können Indikatoren oder allgemeine Marktmerkmale (z. B. Kursänderung, Kurssprung, Volumenänderung) ausdrücken.
- Indikatoren besitzen individuelle Länge, Intervall und Quelle. Quellen: Open, High, Low, Close, HL2, HLC3, OHLC4, HLCC4 und Volume.
- Vergleiche nutzen `>`, `>=`, `<`, `<=` und `=`. Die spätere Core-Signal-Engine soll den Wechsel von FALSCH auf WAHR als Ereignis erkennen.
- AND-/OR-Gruppen sind verschachtelbar, benennbar, speicherbar, importierbar und auflösbar.
- Die Logik-Vorschau zeigt einen anklickbaren Bedingungsbaum. Bedingungen öffnen den Editor; Gruppen zeigen ihre Details.
- Eigene Strategien und Gruppen werden in zwei lokalen Bibliotheken im Browser gespeichert.
- Indikator-Konfigurationen können als JSON aus dem Indikator-Labor importiert werden.
- Die Live-Abtastrate gehört in die allgemeinen App-Einstellungen (globaler Standard 60 Sekunden), nicht in den Strategie-Builder. Der Builder verweist nur auf diese globale Einstellung.
- Live- und historische Auswertung sollen später dieselbe Condition-Logik verwenden. Historische Daten werden chronologisch verarbeitet.

## Importformat aus dem Indikator-Labor

Der Prototyp akzeptiert eine JSON-Konfiguration mit mindestens einem Indikatornamen/-typ. Beispiel:

```json
{
  "name": "RSI",
  "length": 14,
  "interval": "15m",
  "source": "close"
}
```

Alternativ werden gebräuchliche Felder wie `indicator`, `type`, `period`, `timeframe` und `parameters` erkannt.

## Speicherung und Grenzen

Strategien, Gruppen, Entwürfe und importierte Indikatoren werden im Local Storage des verwendeten Browsers gespeichert. Das ist eine Vorschau-Funktion und noch keine serverseitig gemeinsame Bibliothek. Beim Import einer Gruppe wird eine eigenständige Kopie mit neuen IDs erstellt.

Der Prototyp ist nicht mit der LEO-Core-Engine oder dem echten Indikator-Labor verbunden, erzeugt keine echten Handelssignale und führt keine Trades aus. Für eine echte modulübergreifende Bibliothek ist später die zentrale Core-/Backend-Anbindung erforderlich.

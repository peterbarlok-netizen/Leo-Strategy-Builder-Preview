# LEO – Strategy-Builder Preview

Eigenständiger Browser-Prototyp des LEO-v2-Strategie-Builders (Konzept 0.3).

## Vorschau

Nach erfolgreicher GitHub-Pages-Bereitstellung erreichbar unter:

https://peterbarlok-netizen.github.io/Leo-Strategy-Builder-Preview/

## Konzept 0.3

- Indikatoren werden ohne fest verdrahtete Zeitintervalle ausgewählt; jede linke und rechte Indikator-Referenz besitzt ihr eigenes Intervall.
- Bedingungen verwenden ausschließlich `>`, `>=`, `<`, `<=` und `=`. Die Signal-Engine soll den Wechsel von FALSCH zu WAHR als Ereignis erkennen.
- Live-Auswertung besitzt eine einstellbare Abtastrate (Standard 60 Sekunden); historische Daten werden chronologisch mit derselben Bedingungslogik ausgewertet.
- Der Bedingungseditor erlaubt feste Basiswerte oder den Vergleich mit einem zweiten Indikator.

## Dateien

- `index.html` – Oberfläche
- `styles.css` – Gestaltung
- `app.js` – Prototyp-Interaktionen

## Hinweis

Dies ist ein visueller UX-Prototyp. Er ist nicht mit der LEO-Core-Engine verbunden, erzeugt keine echten Handelssignale und führt keine Trades aus. Entwürfe werden lokal im Browser gespeichert.

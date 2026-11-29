# Mitmachen

English: [CONTRIBUTING.md](CONTRIBUTING.md)

Fehlermeldungen, Ideen und Pull Requests sind willkommen.

## Ein Problem melden

Legen Sie einen [Eintrag in der Fehlerliste](https://github.com/QCG5OLF5ZU9L2W/visitplan/issues)
an und nennen Sie die Nextcloud-Version, die VisitPlan-Version, was Sie getan haben, was Sie
erwartet haben und Meldungen aus der Browser-Konsole (F12) oder dem Nextcloud-Log. Entfernen
Sie vorher bitte Namen und Kontaktdaten echter Personen aus Bildschirmfotos und Kalendereinträgen.

## Code ändern

- Bearbeiten Sie die Dateien in `src/`, nie direkt `js/visitplan.js`. Führen Sie danach `node tools/build.js` aus.
- Texte der Oberfläche stehen im Code auf Englisch. Den deutschen Text tragen Sie in
  `tools/de.json` ein; der Build bricht ab, wenn ein Text fehlt oder nicht mehr verwendet wird.
- Lassen Sie vor einem Pull Request beide Testdateien laufen. Ergänzen Sie einen Test für Ihre Änderung.
- Die App hat keine Abhängigkeiten und keinen Bundler. Das soll so bleiben, solange kein gewichtiger Grund dagegen spricht.
- Kalenderzugriffe laufen über CalDAV mit der Sitzung des Benutzers. Bitte keinen serverseitigen
  Kalenderzugriff ergänzen, der die Rechte von Nextcloud umgeht.
- Vergangene Einträge werden nie entfernt oder ersetzt. Neue Funktionen, die Einträge löschen oder ersetzen, müssen diese Regel einhalten.

## Arbeiten mit KI-Agenten

[AGENTS.md](AGENTS.md) enthält die Regeln für KI-Agenten, die am Code arbeiten. Sie gelten ebenso für Menschen. Die Datei ist englisch, weil Agenten sie so am zuverlässigsten lesen.

## Übersetzungen

Kopieren Sie `tools/de.json`, übersetzen Sie die Werte und erweitern Sie `tools/build.js` so, dass die neue Sprache geschrieben wird.

## Lizenz

Mit einem Beitrag erklären Sie sich einverstanden, dass er unter AGPL-3.0-or-later steht.

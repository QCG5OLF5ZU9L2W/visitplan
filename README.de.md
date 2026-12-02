# VisitPlan

Sprechzeiten für persönliche Dienstleistungen in Nextcloud planen. English: [README.md](README.md)

VisitPlan ist eine Nextcloud-App für Arztpraxen, Friseure, Physiotherapie und andere
Dienstleistungen, die mit Terminen arbeiten. Sie legen ein Wochenmuster einmal an, rollen es
über einen Zeitraum aus, und jeder Termin wird ein normaler Eintrag im Nextcloud-Kalender.

Die App hat keine eigene Rechteverwaltung und keine eigene Schnittstelle. Jeder Kalenderzugriff
läuft über CalDAV mit den Rechten des angemeldeten Benutzers. Damit entscheidet allein
Nextcloud, wer einen Kalender sehen oder ändern darf.

## Stand

Version 0.5.31 ist eine Testversion. Die Planungslogik und der komplette Ablauf der Oberfläche
sind durch automatische Tests gegen einen Kalender im Speicher abgedeckt. In einer echten
Nextcloud wurde die App bisher nur kurz ausprobiert. Bitte melden Sie Auffälligkeiten in der
[Fehlerliste](https://github.com/QCG5OLF5ZU9L2W/visitplan/issues).

## Funktionen

- **Wochenmuster** je Behandler: Blöcke mit der Maus aufziehen, verschieben, in der Länge ziehen
- **Wechselwochen**: Ein Muster kann über einen Zyklus von bis zu vier verschiedenen Wochen laufen
- **Behandler nebeneinander**: mehrere Behandler in der Planungssicht anzeigen und parallel planen
- **Kalenderwochen-Ansicht**: die echten Termine einer beliebigen Woche im Planungsfeld sehen und dort bearbeiten
- **Änderungen für die Zukunft übernehmen**: nach einer Musteränderung die freien zukünftigen Termine in einem Schritt ersetzen
- **Import**: die Einträge eines alten Kalenders nach Regeln für den Titel als Termine übernehmen
- **Reduzierte Besetzung**: für einen Zeitraum jeden n-ten Termin entfallen lassen, wenn Unterstützungspersonal fehlt
- **Ausrollen** über einen Zeitraum mit Vorschau: neue Termine, ausgesparte Tage, Überschneidungen, schon belegte Termine
- **Feiertage und Brückentage** für Deutschland, Österreich und die Schweiz, je Bundesland oder Kanton
- **Terminarten** mit Kürzel, Pastellfarbe oder eigener Farbe, Dauer und Kostenkennzeichen; je Behandler sind eigene Farben möglich, die Vorrang haben
- **Belegen** in der App oder direkt in der Kalender-App, über eine Vorlage in der Beschreibung des Eintrags
- **Urlaub und Betriebsferien**, ganztägig oder mit Uhrzeit: freie Termine bleiben als „entfällt“ im Kalender, belegte lassen sich zur Absage markieren; entfällt, abzusagen und abgesagt haben je einen eigenen Vorsatz und eine eigene Farbe
- **Sammeländerungen** freier Termine, auch auf eine Terminart anderer Dauer
- **Protokoll** mit Rückgängig für Massenaktionen
- **Automatisches Weiterrollen** eines Musters um eine Anzahl Wochen im Voraus
- **Schutz der Vergangenheit**: entfernt oder ersetzt werden nur zukünftige Einträge
- Deutsch und Englisch

## Installation

VisitPlan ist noch nicht im Nextcloud-App-Store. Die Installation geht von Hand. Am sichersten
probieren Sie die App in einer eigenen Testinstanz aus.

```bash
# im Nextcloud-Verzeichnis, als Webserver-Benutzer
cd custom_apps
git clone https://github.com/QCG5OLF5ZU9L2W/visitplan.git
php ../occ app:enable visitplan
```

Mit dem offiziellen Docker-Image:

```bash
docker exec -u www-data nc git clone https://github.com/QCG5OLF5ZU9L2W/visitplan.git /var/www/html/custom_apps/visitplan
docker exec -u www-data nc php occ app:enable visitplan
```

Der Ordner muss `visitplan` heißen. Die App ist für Nextcloud 30 bis 36 eingetragen; bei einer
neueren Version hilft `occ app:enable --force visitplan`. Zum Ansehen der Termine brauchen Sie
die Kalender-App.

Ein Build-Schritt ist nicht nötig: `js/visitplan.js` und `l10n/` liegen im Repository.

Aktualisieren, eine feste Version, Entfernen und häufige Fehler: [INSTALL.de.md](INSTALL.de.md)

## Erste Schritte

1. **Behandler**: Behandler anlegen. Neuen Kalender pro Jahr oder einen vorhandenen Kalender wählen.
2. **Einstellungen**: Land und Bundesland oder Kanton wählen, Feiertage prüfen, Brückentage schließen.
3. **Terminarten**: Kürzel, Farben und Dauern festlegen.
4. **Wochenmuster**: Muster anlegen und die Blöcke aufziehen.
5. **Ausrollen**: Zeitraum wählen, Vorschau ansehen, ausrollen.
6. **Termine**: belegen, freigeben, zur Absage markieren, freie Termine gesammelt ändern.
7. **Urlaub**: Zeitraum eintragen, betroffene Termine prüfen, speichern.
8. **Protokoll**: nachsehen, wer was geändert hat, und Massenaktionen rückgängig machen.

Ausführlicher: [docs/benutzerhandbuch.md](docs/benutzerhandbuch.md)

## Für andere Dienste

Buchungsagenten, Absagedienste und HR-Systeme arbeiten über die CalDAV-Schnittstelle von
Nextcloud direkt auf den Kalendereinträgen. Den Aufbau eines Eintrags beschreibt
[docs/kalendereintrag.md](docs/kalendereintrag.md).

Wird ein Termin gespeichert, in der Kalender-App oder von einem Dienst, übernimmt der Server
die Angaben aus der Vorlage in der Beschreibung sofort. Ein von Hand ausgefüllter Termin
erscheint damit nicht mehr als frei. Das lässt sich in den Einstellungen abschalten.

Wer auf einen früheren Termin wartet, steht als Aufgabe (VTODO) in einer Nachrückliste je
Behandler und Jahr, ebenfalls über CalDAV erreichbar; siehe dasselbe Dokument.

Die Planungsdaten, die ein Dienst dafür braucht (Behandler mit ihren Kalendern, Terminarten,
Standort-Einstellungen, Abwesenheiten), lassen sich über einen nur lesenden Endpunkt mit
App-Passwort abrufen: [docs/planungsdaten.md](docs/planungsdaten.md).

## Bekannte Grenzen

- Das Weiterrollen läuft, sobald jemand mit Schreibrecht die App öffnet, nicht als Hintergrunddienst auf dem Server.
- Die Kollisionsprüfung greift beim Ausrollen. Ganztägige und als „frei“ markierte Einträge zählen nicht.
- Rückgängig gibt es für die letzten zehn Massenaktionen. Einzelne Belegungen stehen im Protokoll und werden von Hand zurückgenommen.
- Überlappende Blöcke in einem Muster werden noch nicht verhindert.
- Reduzierte Besetzung dünnt Termine aus; andere Termindauern für einen Zeitraum werden nicht unterstützt.
- Ortszeit mit Zeitzone wird für Zonen mit der europäischen Sommerzeitregel geschrieben; andere Zonen bleiben bei UTC.
- Schweizer Feiertage sind eine Auswahlliste und müssen je Kanton geprüft werden. Deutsche
  Feiertage, die nur in einzelnen Gemeinden gelten, lassen sich zu- oder abschalten.
- Feiertagsnamen im Kalender stehen in der Sprache des Benutzers, der ausrollt.
- Kalender gibt man in der Kalender-App frei; VisitPlan setzt keine Freigaben.
- Französisch, Spanisch und Polnisch sind geplant, fehlen aber noch.

## Entwicklung

```bash
node tests/core.test.js   # Planungslogik
node tests/ui.smoke.js    # ganze Oberfläche gegen einen Kalender im Speicher
php tests/slot_sync.php   # Abgleich beim Speichern, dieselben Fälle wie tests/core.test.js
node tools/build.js       # js/visitplan.js und l10n/ aus src/ neu erzeugen
```

| Pfad | Inhalt |
| --- | --- |
| `appinfo/`, `lib/`, `templates/` | Nextcloud-Gerüst: Seite, Speicher für Planungsdaten und Protokoll, Abgleich beim Speichern (`lib/Dav/`, `lib/Service/SlotSync.php`) |
| `src/core.js` | Feiertage, Zeitzonen, Terminerzeugung, Kalendereintrag |
| `src/dav.js` | CalDAV-Zugriff |
| `src/ui.js` | Oberfläche |
| `js/visitplan.js`, `l10n/` | erzeugt von `tools/build.js` |
| `tools/de.json` | deutsche Übersetzung, die Quelle für `l10n/` |

Siehe [CONTRIBUTING.de.md](CONTRIBUTING.de.md).

## Lizenz

AGPL-3.0-or-later, siehe [LICENSE](LICENSE).

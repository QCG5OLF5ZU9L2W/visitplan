# Übergabe

Stand: 29.11.2026, Version 0.5.16, Zweig `main`.

Dieses Dokument ist für die nächste Arbeitssitzung gedacht, ob mit einem Menschen oder einem
KI-Agenten. Es sagt, wo das Projekt steht, was entschieden ist und was als Nächstes ansteht.
Die Arbeitsregeln stehen in [AGENTS.md](AGENTS.md), die Bedienung in
[docs/benutzerhandbuch.md](docs/benutzerhandbuch.md).

## Zuerst lesen

1. [AGENTS.md](AGENTS.md): Regeln, Befehle, was die Tests nicht beweisen.
2. [CHANGELOG.md](CHANGELOG.md): was jede Version gebracht hat.
3. [docs/kalendereintrag.md](docs/kalendereintrag.md) und
   [docs/planungsdaten.md](docs/planungsdaten.md): die beiden Verträge mit anderen Diensten.
4. Das Pflichtenheft. Es liegt nicht in diesem Repository, sondern als Dokument beim
   Auftraggeber: <https://claude.ai/artifact/Crz4xZHjmv8b6Bi66M4cTC>. Der letzte Abschnitt
   „Stand 29.11.2026, Version 0.5.11“ gilt vor allen früheren.

## Worum es geht

VisitPlan ist eine Nextcloud-App für die Planung von Sprechzeiten. Der erste Anwender ist eine
Arztpraxis. Ein Wochenplan wird in den Nextcloud-Kalender ausgerollt; die Termine dort werden
belegt, geändert oder fallen aus. Ein zweiter Dienst der Praxis, „johm“, bucht über CalDAV in
dieselben Kalender. johm ist ein interner KI-Agent und liest zusätzlich die Planungsdaten.

## Wie der Auftraggeber arbeitet

- Er schreibt deutsch, kurz, oft vom Telefon, und schickt Screenshots statt Beschreibungen.
- Antworten deutsch, das Ergebnis zuerst, kurze Listen.
- Er wechselt zwischen „nur dokumentieren“ und „bauen“. Im Zweifel fragen, was gemeint ist.
  Fehlermeldungen („da ist ein Fehler drin“) sind ein Auftrag zum Beheben.
- Er testet in einer eigenen Nextcloud-Testinstanz und aktualisiert dort mit `git pull` und
  `occ upgrade`. Siehe [INSTALL.de.md](INSTALL.de.md).
- Seine Oberfläche ist englisch, weil das Nextcloud-Konto so eingestellt ist.
- Immer ehrlich sagen, was nur gegen den nachgebauten Kalender geprüft ist.

## Was gilt

Diese Punkte hat der Auftraggeber entschieden. Sie sehen im Code wie Absicht aus und sind es.

- **Nichts wird einfach gelöscht.** Urlaub und reduzierte Besetzung lassen Termine stehen:
  freie als „entfällt“ (`off`), belegte als „abzusagen“ (`cancel`), nach der Absage „abgesagt“
  (`cancelled`). Jeder Zustand hat eigenen Vorsatz und eigene Farbe. Der Grund steht im Termin.
- **Der Kalender ist maßgeblich.** Die App führt außer den Planungsdaten nichts Eigenes über
  Termine mit. Ein leerer Wochenplan wird aus dem Kalender gefüllt.
- **Erst nach Bestätigung.** In der Kalenderwoche wird alles nur vorgemerkt. In den Kalender
  kommt es mit „Änderungen ausrollen“.
- **Einfache Sprache.** Die Oberfläche muss für Tresenkräfte ohne Fachwissen verständlich sein.
  Kurze Sätze, keine Entwicklerwörter.
- **Nur Farben, die die Kalender-App darstellen kann.**
- **Die Vergangenheit bleibt unberührt.**
- **Keine eigenen Rollen, kein eigener Kalenderzugriff auf dem Server.** Rechte regelt Nextcloud.
- **Versionen bleiben vorerst bei 0.5.x.**
- **Lizenz AGPL, Ziel ist der Nextcloud App Store.**

## Dokumentation für den Alltag

`docs/wiki/de/` enthält eine kurze Anleitung in einfacher Sprache für die Menschen am Tresen,
eine Seite je Aufgabe. Sie ist für das Wiki in der Nextcloud (Collectives) gemacht. Wer Texte
in der Oberfläche ändert, passt die Knopfnamen dort mit an. Ob Collectives die Tabellen und
die Verweise zwischen den Seiten richtig zeigt, ist nicht geprüft.

## Import (0.5.12)

Der Auftraggeber hat alte Praxiskalender mit sehr vielen Einträgen, Titel in der Form „Kürzel
Name“. VisitPlan zeigt fremde Einträge nicht als Termine. Der Reiter „Import“ kopiert sie nach
Regeln in den Kalender des Behandlers. Entschieden: kopieren statt umwandeln, der alte Kalender
bleibt unverändert; nur künftige Einträge; Einträge ohne passende Regel bekommen eine
Standard-Terminart. In der echten Nextcloud noch nicht ausprobiert. Unsicher ist dort vor
allem, wie der Server Serientermine auflöst (`expand`).

Der Auftraggeber arbeitet mit zwei Nextcloud-Instanzen. Die Planungsdaten (Terminarten,
Behandler, Wochenplan) sind je Instanz getrennt und müssen in jeder angelegt werden.

## Fehler 412 beim Massenlöschen (0.5.16)

In der echten Nextcloud meldete ein Massenschritt „3242 von 3244 Kalenderänderungen sind
fehlgeschlagen, Delete entry (HTTP 412)“. Welcher Schritt es war, ist nicht bekannt. Vermutung:
Der Schritt lief zweimal, oder die Vorschau war veraltet, und die Einträge waren schon gelöscht;
der Server antwortet dann auf ein Löschen mit `If-Match` mit 412 statt 404. Seit 0.5.16 gilt das
als erledigt, und ein zweiter Massenschritt kann nicht starten, solange der erste schreibt. Ob
das die Ursache war, ist nicht bestätigt. Kommt die Meldung wieder, nach dem Schritt fragen und
prüfen, ob die Einträge noch im Kalender stehen.

## Stand der Prüfung

| Was | Wie geprüft |
| --- | --- |
| Planungslogik, Kalendereintrag | `tests/core.test.js` |
| Ganze Oberfläche als ein Ablauf | `tests/ui.smoke.js`, nachgebauter Kalender und nachgebautes DOM |
| Lesezugang für Dienste | `tests/planning_view.php`, nur der Aufbau der Antwort |
| Ziehen mit echter Maus | `tests/browser/`, echtes Chrome gegen nachgebauten Server |
| Echte Nextcloud | nur durch Screenshots des Auftraggebers |

In der echten Nextcloud bestätigt: Ausrollen, die drei Darstellungen in der Kalender-App, der
ganztägige Urlaubseintrag, Verschieben durch Ziehen.

Dort nicht bestätigt: Lesezugang mit App-Passwort, Adresse freigegebener Kalender, ob die
Kalender-App fremde Eigenschaften beim Bearbeiten behält, Umwidmen und Anlegen durch Ziehen,
Aufräumen, Wochenplan aus dem Kalender.

## Offene Punkte

Nach Dringlichkeit, das Wichtigste zuerst.

1. **Rückmeldung zu 0.5.10 und 0.5.11 abwarten.** Anlegen durch Ziehen ging beim Auftraggeber
   in 0.5.9 nicht. In Chrome ließ sich das nicht nachstellen. Browser und Fehlermeldung fehlen.
2. **Verschwundene Termine klären.** In der Woche vom 04.01.2027 fehlten am Dienstag zwei
   Termine (09:45 und 15:15). Ursache unbekannt. Im Reiter „Protokoll“ nachsehen lassen.
3. **johm umstellen.** Nach einer Absage `X-VISITPLAN-STATE:cancelled` setzen statt löschen.
   `off` ist kein freier Termin. Lesezugang und Adresse freigegebener Kalender gegen die
   Testinstanz prüfen. Das ist Arbeit am Dienst johm, nicht an VisitPlan.
4. **Einfache Sprache in den übrigen Reitern.** Bisher nur die Kalenderwoche und die
   Einstellungen. Der Auftraggeber wurde gefragt, ob die ganze App so durchgegangen werden soll.
5. **Nur darstellbare Farben für Terminarten und Behandler-Farben.** Für die drei Zustände
   umgesetzt. Ein angefangener Stand liegt im Zweig `wip/named-colours` (Tests dort rot, nicht
   zusammenführen, nur als Vorlage).
6. **Einmalige Ressourcen.** Ressourcen, die es nur einmal gibt, hängen an Terminarten und
   dürfen nicht doppelt belegt werden. Offen: sperren oder nur warnen.
7. **App Store.** Schlüssel und Zertifikatsanfrage hat der Auftraggeber erzeugt. Es fehlen: der
   Antrag bei `nextcloud/app-certificate-requests`, Autor und Mailadresse in
   `appinfo/info.xml`, ein Screenshot, ein Befehl zum Bauen des `.tar.gz`.
8. **Aufräumen in der Vergangenheit.** Bisher bleiben vergangene Termine unberührt. Der
   Auftraggeber wurde gefragt, ob er hier eine Ausnahme will.
9. **Kleinere Fragen ohne Antwort:** überlappende Blöcke im Wochenplan sperren oder warnen;
   ist mit „john“ ein zweiter Dienst gemeint; sollen vergangene Termine auch für das Belegen
   gesperrt sein.

## Bekannte Schwächen

- `src/ui.js` ist eine Datei mit über 1300 Zeilen und sehr langen Zeilen. Änderungen gelingen
  am sichersten mit genauem Suchen und Ersetzen und einem Lauf der Tests danach.
- `tests/ui.smoke.js` ist ein einziger langer Ablauf. Neue Schritte gehören ans Ende. Wer das
  Verhalten früherer Schritte ändert, muss deren Erwartungen bewusst anpassen.
- Die Wörter „pattern“ und „weekly plan“ stehen in der Oberfläche nebeneinander. Bei der
  Überarbeitung der Sprache vereinheitlichen.
- Die Werkzeugwahl „Move and add“ und „Change type“ in der Kalenderwoche ist für Tresenkräfte
  vermutlich zu viel. Seit eine Terminart direkt auf Termine gezogen werden kann, ließe sie
  sich vielleicht streichen. Erst mit dem Auftraggeber klären.
- Farben und Vorsätze der drei Zustände gelten für Termine, die ab der Änderung geschrieben
  werden. Ältere Einträge behalten ihr Aussehen, bis sie neu geschrieben werden.
- Beim Löschen abgesagter Termine im Aufräumen gibt es kein Rückgängig, weil keine Namen ins
  Protokoll kopiert werden.

## Arbeitsablauf

```bash
git checkout -b <kurzer-name>
# in src/, tools/de.json, lib/, docs/ ändern
node tools/build.js
node tests/core.test.js && node tests/ui.smoke.js
php -d zend.assertions=1 tests/planning_view.php
php -l lib/Controller/*.php lib/Service/*.php && xmllint --noout appinfo/info.xml
# Version in appinfo/info.xml und beiden READMEs, Abschnitt in CHANGELOG.md
git commit, dann main vorspulen und pushen
```

Wer an der Maussteuerung arbeitet, lässt zusätzlich die Skripte in `tests/browser/` laufen.

Tags setzt der Auftraggeber selbst. Der letzte Tag ist `v0.5.3`; die Versionen danach haben
noch keinen.

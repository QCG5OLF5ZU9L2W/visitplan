# Übergabe

Stand: 06.12.2026, Version 0.5.41, Zweig `main`.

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
5. Das **Abstimmungspapier mit der John/johm-Seite** (Nachrückliste, Termin freigeben, Verträge,
   offene Fragen): <https://claude.ai/artifact/2YN8YW7k7VgrByfLvshcRg>. Was dort mit „Antwort von
   VisitPlan“ steht, ist mit dem Auftraggeber abgestimmt. Der Auftraggeber reicht Fragen der
   John/johm-Seite als Text weiter; Antworten von VisitPlan gehören ins Papier, nicht nur in
   den Chat.

## Hier weitermachen (Übergabe vom 01.12.2026)

Die vorige Sitzung endete, weil der Chat zu lang wurde. Stand zum Schluss:

- **Gebaut und auf `main`:** 0.5.26. Alle Tests grün. Der Auftraggeber installiert gerade in
  seiner Testinstanz (`git pull`, `occ upgrade`) und prüft die Nachrückliste. Die Meldung
  „The database schema does not match …“ beim `occ upgrade` betrifft den Nextcloud-Kern und
  andere Apps, nicht VisitPlan (VisitPlan hat keine Tabelle).
- **Was er dort tun soll:** Seite neu laden (Strg+Shift+R), „Nachrückliste“ → „Listen anlegen“,
  die neuen Aufgabenlisten (auch „Nachrückliste Praxis …“) dem Konto von John mit Bearbeiten
  freigeben, dann in johm „Auf die Nachrückliste“ probieren. Prüfen:
  `occ config:app:get visitplan planning_data | grep -o '"waitlists":{[^}]*}'` zeigt die Listen.
  Vorher meldete johm „VisitPlan liefert für keinen Behandler eine Nachrückliste“ – das war
  richtig, die Listen gab es bis 0.5.25 erst beim ersten Nachrücker.
- **Wartet auf Weisung, nicht bauen:** Anmerkung beim Festhalten und Buchen (Offener Punkt 22).
  Antwort steht im Abstimmungspapier.
- **Entschieden am 06.12.2026 (Auftraggeber, auf meine Liste von Fallen), nicht ändern:**
  „Freie Termine ersetzen“ räumt auch freie Termine anderer Muster desselben Behandlers weg –
  gewollt. Keine Warnung bei ungespeicherten Musteränderungen – gewollt. Das × am Block löscht
  sofort – gut so. „Muster speichern“ ändert den Kalender nicht und fragt auch nicht – gut so.
  Überlappende Blöcke im Muster: wird über den Zoom gelöst, keine Spuren nebeneinander.
- **Geplant, wartet auf „bau“:** Zoom der Zeitachse im Muster und in der Kalenderwoche, drei
  Stufen (Normal, Groß, Sehr groß), nur Darstellung, nichts in den Planungsdaten. Offen: ob der
  Browser die Stufe behalten soll, stufenlos oder Stufen, Einrasten auf 5 Minuten, Randstunden
  ausblenden.
- **Behoben in 0.5.41 (Auftraggeber 06.12.2026: beim Ändern eines Blocks bekommt der zuvor
  geänderte Block desselben Tages die neue Terminart mit):** „Terminart ändern“ im Muster traf
  jeden Block, den die Zeitspanne zwischen Drücken und Loslassen berührte – bei kleinen,
  aneinanderstoßenden oder überlappenden Blöcken also auch den Nachbarn. Jetzt: Klick (unter
  5 px Bewegung) = genau der angeklickte Block; Ziehen = Startblock und Blöcke, deren Mitte
  überstrichen wird. Ursache aus der Beschreibung erschlossen, nicht am Gerät des Auftraggebers
  nachgestellt; falls es bleibt, den Weg über „Block anklicken, Terminart wählen“ prüfen.
- **Gebaut in 0.5.40 (Auftraggeber 06.12.2026: Restzeit „sollten [wir] sichtbar machen“):**
  `blockFit` in `src/ui.js`; Block zeigt „· Rest 10“, Tabelle eine Spalte „Termine“.
- **Gebaut in 0.5.39 (Auftraggeber 06.12.2026: im Muster KV durch sKV tauschen, „drüber ziehen,
  nicht löschen und neu“, wie in der Kalenderwoche):** Werkzeug „Terminart ändern“ auch in der
  Musteransicht (`S.plan.tool`, gemeinsam mit der Kalenderwoche; `paintable` in `weekGrid`).
  Ziehen über Blöcke eines Tages oder Klick setzt `typeId`, Zeiten bleiben; Verschieben ist
  solange aus. Im Kalender wirkt es erst nach „Muster speichern“ und Ausrollen bzw. „Änderungen
  für die Zukunft übernehmen“. Mit echter Maus geprüft: `tests/browser/pattern.js`.
- **Gebaut in 0.5.38 (Auftraggeber 06.12.2026: Muster geändert und ausgerollt, „es wird ein
  zweites Muster drüber gelegt … nicht logisch und wohl auch falsch“):** Ursache war kein
  Schreibfehler, sondern die Voreinstellung: „Ausrollen“ ließ vorhandene freie Termine stehen und
  legte neue nur in die Lücken. Jetzt ist „Freie Termine ersetzen …“ von vornherein angehakt
  (`S.plan.replace`), und ohne Haken warnt die Vorschau (`pv.stale`, `#vp-stale`). Das
  automatische Weiterrollen ersetzt weiterhin nichts (es läuft nur über neue Wochen). Nicht
  gebaut: schon ausgerollte Wochen beim „Muster speichern“ von selbst anpassen – dafür bleibt
  „Änderungen für die Zukunft übernehmen“.
- **Gebaut in 0.5.37 (Auftraggeber 05.12.2026: „hier individuelle Dauern der Terminarten
  konfigurierbar sein“, im Reiter Behandler):** eigene Dauer je Behandler und Terminart
  (`p.durations`, leer = Dauer der Terminart). Hebt die Entscheidung vom 04.12.2026 „keine Dauer
  je Arzt“ auf. `durationFor` in `src/core.js` gilt beim Ausrollen, Aufziehen in der Woche,
  Überbuchen und Sammeländern; vorhandene Termine behalten ihre Länge. Planungsdaten:
  `practitioners[].durations` (wirksame Minuten je angebotener Terminart). johm muss die Länge
  daraus nehmen, nicht aus `types[].duration` – ins Abstimmungspapier aufgenommen.
- **Gebaut in 0.5.36 (Auftraggeber 05.12.2026: „hier müssen auch Kleinbuchstaben zulässig sein“):**
  Kürzel behalten Kleinbuchstaben; doppelt ist ohne Rücksicht auf Groß/klein (Titel werden so
  gelesen); `typeByCode` findet ein Kürzel auch in anderer Schreibung. Kürzel mit Doppelpunkt am
  Ende („KV:“) bekommen im Titel keinen zweiten (JS und `SlotSync.php`, Fall in `sync_cases.json`).
- **Entschieden am 04.12.2026 (Auftraggeber, auf meine Liste fachlicher Mängel), gebaut in 0.5.34:**
  1. „Behandler ändern“ bietet nur Ärzte an, die die Terminart des Nachrückers anbieten, dazu
     „Jeder Behandler“.
  2. Nachrücker, deren Arzt ihre Terminart nicht (mehr) anbietet, bekommen in der Liste einen
     Warnhinweis; beim Abschalten einer Terminart sagt VisitPlan, wie viele Nachrücker betroffen sind.
  3. Behandler entfernen: seine offenen Nachrücker gehen auf „Jeder Behandler“ (Hinweis vorher).
  4. Terminart löschen: verweigert, solange Muster oder offene Nachrücker sie nutzen; die Meldung
     sagt, wo.
  5. Abgelaufene Nachrücker („spätestens“ vorbei, Zustand wartet): Auftraggeber „löschen“. Gebaut
     wie „Entfernen“: Eintrag wird `CANCELLED` (verschwindet aus der Liste, bleibt als Geschichte),
     beim Öffnen der Nachrückliste, Protokoll `waitExpire`. Kein hartes Löschen (Grundsatz „nichts
     wird einfach gelöscht“); wenn der Auftraggeber wirklich Löschen will, eigener Schritt.
  6. Doubletten werden verhindert: Eintragen wird abgelehnt, wenn schon ein offener Eintrag (wartet
     oder Angebot läuft) mit gleichem Vor- und Nachnamen oder gleichem Vornamen und gleicher
     Telefonnummer (nur Ziffern, +49/0049 = 0) besteht. Regel `C.sameWaiter`. johm soll dieselbe
     Regel anwenden (Papier).
  7. Absagen durch die Praxis: In „Termine“ bei „abzusagen“/„abgesagt“ mit Person ein Knopf „Auf die
     Nachrückliste“, und bei Filter „abzusagen“ ein Knopf für alle gezeigten. Der Eintrag: dringend,
     gleicher Arzt, gleiche Terminart, von heute bis 4 Wochen nach dem alten Termin, Angebot per
     Anruf, Anmerkung „Termin am … von der Praxis abgesagt“. Doubletten werden übersprungen.
  - **Bestätigung nach „Belegen“ schickt johm** (Auftraggeber: „sonst weiß der Patient ja nichts“).
    Vorschlag im Papier: johm bestätigt jeden Eintrag `COMPLETED` mit `X-VISITPLAN-BOOKED`, den es
    noch nicht bestätigt hat, und merkt sich das in einer eigenen Zeile im Eintrag (VisitPlan
    behält fremde Zeilen).
  - ~~**Keine Dauer je Arzt:** Terminarten sind nur Schlagworte (Auftraggeber).~~ Am 05.12.2026
    aufgehoben, Dauer je Arzt gebaut in 0.5.37.
  - **Punkt 22** dem Auftraggeber erklärt, Entscheidung offen.
- **Gebaut in 0.5.33 (Auftraggeber, 04.12.2026: „jeder Behandler hat seine individuellen
  Terminarten … die angelegten Terminarten werden hier dem Behandler zugewiesen“):** Im Reiter
  „Behandler“ eine Zeile „Terminarten“ mit allen Kürzeln, ein Klick schaltet ein/aus (`p.types`,
  Liste von Typ-IDs; fehlt = alle, so bleiben alte Daten gültig). Wirkt im Wochenmuster (Zeichnen,
  Pinsel, Hinzufügen), bei „Terminart ändern“ eines Termins (aktuelle Art bleibt wählbar), bei der
  Massenänderung in „Termine“, im Formular der Nachrückliste („Jeder Behandler“: alle) und bei
  „Eigene Farben“. Abgewählte Musterblöcke: rot gestrichelt, bleiben. Neue Terminart: bei niemandem
  an. Planungsdaten: `practitioners[].types` immer ausgeschrieben; `VERSION` bleibt. johm soll nur
  diese Arten anbieten (Papier). Nebenbei: „Eigene Farben“ in Spalten statt Zickzack; Tabelle
  „Behandler“ als Karten am Telefon. Nicht in der echten Nextcloud geprüft.
- **Behoben in 0.5.32 (Fehlermeldung 04.12.2026):** Der Auftraggeber hat den Kalender „Dr. Anja
  Fünfstück 2027“ bewusst gelöscht, um neu auszurollen; VisitPlan meldete „nicht verfügbar“. Jetzt:
  Ein eigener Kalender (Schlüssel beginnt mit dem eigenen Nutzernamen), den Nextcloud nicht mehr
  zeigt, gilt als gelöscht. Ansichten zeigen für das Jahr nichts, Ausrollen legt einen neuen an und
  trägt ihn in die Planungsdaten ein. Fremde Kalender ohne Freigabe melden weiter „nicht verfügbar“.
  Gleiches für die Nachrückliste. Vor dem Schreiben liest VisitPlan die Kalender neu.
- **Behoben in 0.5.31 (Fehlermeldung 02.12.2026, „Change entry (HTTP 415)“):** Jede Änderung an
  einem Nachrücker schrieb `CREATED`, `DUE` und `PRIORITY` doppelt (seit 0.5.21: sie landeten beim
  Lesen in `extra`); Nextcloud lehnt das ab. Betraf Dringend, Entfernen, Anbieten, Zusage/Absage,
  Behandler ändern, Zusammenführen und das Umschreiben alter Titel. Der nachgebaute Kalender in
  `tests/ui.smoke.js` lehnt doppelte Eigenschaften jetzt ebenfalls ab. Möglicherweise hängt Offener
  Punkt 24 („Morgen fällig“) damit zusammen; nicht geprüft.
- **Gebaut in 0.5.30 (Auftraggeber, 02.12.2026: „können wir nicht nur eine führen und das
  Behandler-Kennzeichen als X-Header mitführen?“, „bau um“):** Eine Nachrückliste für die ganze
  Praxis, siehe Abschnitt „Nachrückliste“, Absatz „Eine Liste“. Dazu „Behandler ändern“ als
  Auswahlfeld in der Spalte „Behandler“, ohne Rückfrage, mit leisem „Rückgängig“ für 30 Sekunden
  (Auftraggeber: „viel zu viele Klicks“, „lieber eine Undo-Funktion“, „nur 30 Sekunden und nur ganz
  leicht sichtbar“). Knopftexte brechen nicht mehr im Knopf um. **johm muss mitziehen** (Papier).
- **Gebaut in 0.5.29 (Auftraggeber, 01./02.12.2026: „Jeder Behandler“ zeigte Herrn F. nicht, „unlogisch“):**
  Oben heißt die Auswahl „Anzeigen“: „Alle“ (Standard, alle Listen, Spalte „Behandler“, ohne
  Arztwunsch „jeder“), die Behandler, „Ohne Arztwunsch“ (Praxis-Liste). Das Formular hat ein eigenes
  Pflichtfeld „Behandler“ (Ärzte, „Jeder Behandler“); es übernimmt die Wahl oben, wenn dort ein
  Behandler gewählt wird, und behält sie für den nächsten Eintrag. Knöpfe in Listen brechen jetzt auch
  auf breiten Bildschirmen um („Entfernen“ lief aus der Karte). Keine Änderung am Kalendereintrag.
- **Gebaut in 0.5.28 (Auftraggeber, 01.12.2026: „sofort anzeigen, klicken ist Aufwand“):** Die
  Nachrückliste wird beim Öffnen des Reiters und beim Wechsel des Behandlers von selbst gelesen.
  „Nachrückliste anzeigen“ bleibt zum erneuten Lesen. Ein Fehler beim Lesen wird nicht von selbst
  wiederholt.
- **Gebaut in 0.5.27, auf `main`:** Vergeben aus der Nachrückliste, „Termin suchen“, „Anbieten“,
  „Belegen“ (Offener Punkt 23). Alle Tests grün; Ansicht in Chrome bei 390 px und breit geprüft.
  Der Auftraggeber testet mit `git pull`, `occ upgrade`. Im Abstimmungspapier für johm beschrieben;
  johm muss bestätigen, dass es die drei Regeln dort einhält.
- **Fehler bei einem Bot:** Eintrag mit „Morgen fällig“ in der Liste 2026 (Offener Punkt 24).
- **Geplant, Bau zurückgestellt:** `held`, `X-VISITPLAN-REFILL`, `HOLDS` (Offener Punkt 20).
- **Auf der John/johm-Seite in Arbeit** (laut Auftraggeber): johm-PR #42 mit J38 (bessere
  Meldung, wenn keine Nachrückliste da ist); johm entfernt künftig nur die eigene Zeile
  „Reserviert bis …“. John muss die Praxis-Liste (`waitlists` oben in den Planungsdaten) lesen
  und beschreiben und Einträge „Nachrücker …“ betiteln. Das ist nicht in diesem Repository.
- **Test von 0.5.26 (Screenshots 01.12.2026):** Die Liste eines Behandlers ist angelegt und zeigt
  einen Nachrücker; die App „Aufgaben“ zeigt die Liste. Offen: Praxis-Liste, Titel, wer eingetragen hat.
- **Erste Frage an den Auftraggeber in der neuen Sitzung:** Was hat der Test von 0.5.30 ergeben (Listen zusammenführen, Behandler ändern, Rückgängig)? Und von 0.5.27 bis 0.5.29
  („Termin suchen“, „Anbieten“, „Belegen“ in der Nachrückliste)? Und hat johm die drei Regeln aus dem
  Abstimmungspapier bestätigt?
- Alte Zweige (`docs/*`, `feature/*`, `feat/*`, `fix/*`) sind alle in `main` aufgegangen und
  können gelöscht werden; Ausnahme `wip/named-colours` (nur Vorlage, Tests rot).

## Worum es geht

VisitPlan ist eine Nextcloud-App für die Planung von Sprechzeiten. Der erste Anwender ist eine
Arztpraxis. Ein Wochenplan wird in den Nextcloud-Kalender ausgerollt; die Termine dort werden
belegt, geändert oder fallen aus. Zwei weitere Dienste der Praxis greifen über CalDAV auf
dieselben Kalender zu und lesen die Planungsdaten:

- **John**, ein interner KI-Agent (Qwen). Er sucht freie Termine und bucht.
- **johm**, die Mail-App für John.

Ein Dienst für Absagen (`cancel` → `cancelled`) und SMS-Erinnerungen ist noch zu bauen. Wo er
liegt, hat der Auftraggeber noch nicht entschieden (Stand 29.11.2026).

## Wie der Auftraggeber arbeitet

- Er schreibt deutsch, kurz, oft vom Telefon, und schickt Screenshots statt Beschreibungen.
- Antworten deutsch, das Ergebnis zuerst, kurze Listen.
- Er wechselt zwischen „nur dokumentieren“ und „bauen“. Im Zweifel fragen, was gemeint ist.
  Fehlermeldungen („da ist ein Fehler drin“) sind ein Auftrag zum Beheben.
- Er testet in einer eigenen Nextcloud-Testinstanz und aktualisiert dort mit `git pull` und
  `occ upgrade`. Siehe [INSTALL.de.md](INSTALL.de.md).
- Seine Oberfläche ist englisch, weil das Nextcloud-Konto so eingestellt ist.
- Immer ehrlich sagen, was nur gegen den nachgebauten Kalender geprüft ist.
- **Gebaut wird nur nach Weisung und vorheriger Dokumentation.** Erst in diesem Dokument (und
  bei Schnittstellen im Abstimmungspapier) beschreiben, dann bauen, wenn er „bau“ sagt.
- **Reine Diskussion kommt nicht ins Git** („Nicht hier. Das war nur Diskussion“). Ins Git gehen
  nur Entscheidungen und Gebautes. Beispiele für Diskussion ohne Eintrag: Kartenleser und M1 Pro
  fernsteuern, Umbau zu WordPress, eine öffentliche Buchungsseite.
- Bei Entscheidungen mit mehreren Wegen kurz die Wege nennen und eine Empfehlung geben; er
  entscheidet schnell.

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
  Einzige Ausnahme, entschieden am 29.11.2026, gebaut in 0.5.18: ein Abgleich beim Speichern,
  siehe „Abgleich beim Speichern“.
- **Planen dürfen alle, ausrollen nur mit TOTP-Code** (entschieden am 29.11.2026, noch nicht
  gebaut). Siehe „Ausrollen mit TOTP“.
- **Löschen nach Jahrgängen ist das Datenschutzkonzept.** Termine mit Personendaten liegen in
  Jahreskalendern („Neuer Kalender je Jahr“). Ein abgelaufener Jahrgang wird als Ganzes
  gelöscht. Deshalb löscht VisitPlan keine Personendaten aus einzelnen vergangenen Terminen.
  Das gilt nicht für Behandler mit „Vorhandenen Kalender verwenden“, und nicht für alte
  Kalender, aus denen importiert wurde; die bleiben unverändert.
- **Manuelle Einträge werden nicht abgelehnt.** Einzelne Einträge, die in der Kalender-App von
  Hand angelegt oder kopiert werden, nimmt VisitPlan hin, auch mit kopierten Bot-Feldern.
- **Versionen bleiben vorerst bei 0.5.x.**
- **Lizenz AGPL, Ziel ist der Nextcloud App Store.**

## Abgleich beim Speichern (entschieden am 29.11.2026, gebaut in 0.5.18)

Auf Weisung des Auftraggebers gebaut, vor der Nachrückliste. In der echten Nextcloud noch nicht
ausprobiert.

**Problem.** Die Beschreibung hat Vorrang vor den `X-VISITPLAN-…`-Feldern. Übertragen wird sie
aber nur im Browser (`eventToObj` in `src/core.js`), wenn jemand VisitPlan öffnet. Trägt der
Empfang in der Kalender-App einen Namen in die Beschreibung ein, steht bis dahin weiter
`X-VISITPLAN-STATE:free` im Kalender. John oder johm können den Termin dann ein zweites Mal vergeben.

**Lösung.** Ein Sabre-DAV-Plugin in VisitPlan selbst, keine eigene App: `lib/Dav/SlotSyncPlugin.php`
(angemeldet in `appinfo/info.xml` unter `<sabre>`, App-Typ `dav`), die Regeln in
`lib/Service/SlotSync.php`. Gründe: Oberfläche und
Plugin müssen dieselbe Beschreibung gleich lesen; zwei Apps in verschiedenen Versionen würden
sich gegenseitig umschreiben. Ein Update, gemeinsame Tests, ein Antrag im App Store.

- Das Plugin wirkt nur, wenn ein Nutzer einen Eintrag speichert (`PUT`), und nur auf Einträge mit
  `X-VISITPLAN-KIND:slot`. Es liest und schreibt keine Kalender von sich aus. Rechte regelt
  weiter Nextcloud.
- Es leitet im selben Speichervorgang aus der Beschreibung ab: `X-VISITPLAN-STATE`, die
  Personenfelder, Grund, `SUMMARY`, `COLOR`, `TRANSP` und die Vorlage selbst (ein Name aus dem
  Titel wird in die Vorlage geschrieben). Die Regeln sind dieselben wie in `eventToObj`: Vorlage vor
  Feldern, Name im Titel eines freien Termins, Name in `off` wird `cancel`, leere Vorlage in
  `booked` wird `free`.
- Fremde Zeilen bleiben unverändert (AGENTS.md, Regel 5).
- Vergangene Einträge fasst das Plugin nicht an.
- Manuell angelegte oder kopierte Einträge werden wie alle anderen abgeglichen, nicht
  abgelehnt. Ein kopierter freier Termin bleibt ein freier Termin.
- Es schreibt nur, wenn die Felder nicht zur Beschreibung passen. Einträge, die VisitPlan selbst
  oder ein Dienst vollständig geschrieben hat, bleiben unberührt.
- Ein Schalter in den Einstellungen schaltet den Abgleich ab (`settings.serverSync`, Standard
  an). VisitPlan arbeitet dann wie bisher.
- Hat das Plugin den Eintrag geändert, fehlt der ETag in der Antwort. Dienste lesen den Eintrag
  vor der nächsten Änderung neu.
- John und johm buchen weiter mit `If-Match` und dem gelesenen ETag. Das Plugin ersetzt das nicht: Es sorgt
  dafür, dass der Status stimmt; `If-Match` fängt eine Änderung zwischen Lesen und Buchen ab
  (dann HTTP 412, der Dienst sucht neu).

**Zu wissen.**
- Die Regeln gibt es in JS (`eventToObj`) und PHP (`SlotSync`). `tests/sync_cases.json` wird von
  `tests/core.test.js` und `tests/slot_sync.php` gelesen; weichen sie ab, schlägt ein Test fehl.
  Wer eine Regel ändert, ändert beide und ergänzt einen Fall.
- Eine Absage durch einen Dienst (`cancel` → `cancelled` ohne Änderung der Vorlage) ändert das
  Plugin nicht; Titel und Farbe zieht VisitPlan wie bisher beim nächsten Schreiben nach.
- Nach dem Update ist `occ upgrade` nötig, damit Nextcloud den neuen App-Typ `dav` liest.

**Nur in der echten Nextcloud zu klären.**
- Ob Nextcloud das Plugin lädt (`<sabre>` und App-Typ `dav` in `appinfo/info.xml`) und ob
  Nextcloud 30 bis 36 das gleich behandeln. Prüfen: in der Kalender-App einen Namen in die
  Vorlage eines freien Termins schreiben, speichern, Eintrag neu öffnen; der Titel muss
  „Kürzel: Vorname Name“ zeigen, ohne dass VisitPlan offen war.
- Wie die Kalender-App reagiert, wenn der Server den Eintrag beim Speichern ändert und deshalb
  keinen ETag zurückgibt: ob sie den Eintrag neu lädt oder beim nächsten Speichern 412 meldet.
- Ob CalDAV-Clients außer der Kalender-App (Handy, Thunderbird) damit zurechtkommen.

## Ausrollen mit TOTP (geplant, entschieden am 29.11.2026)

Noch nicht gebaut. Gebaut wird erst auf Weisung des Auftraggebers.

**Entscheidung.** Planen dürfen alle mit Zugang zur App: Terminarten, Behandler, Wochenmuster,
Urlaub und Besetzung bearbeiten und speichern. Den TOTP-Code braucht nur, wer ausrollt, also
Einträge aus der Planung in den Kalender schreibt. `ConfigController` bleibt, wie er ist.

**Geplanter Ablauf.**
- Die Verwaltung legt in den Admin-Einstellungen ein TOTP-Geheimnis an. Es wird als
  `otpauth://`-Adresse und als Base32-Text angezeigt, zum Eintragen in eine
  Authenticator-App. Einen QR-Code gibt es nur, wenn er ohne neue Abhängigkeit machbar ist
  (AGENTS.md, Regel 8).
- Das Geheimnis liegt in der App-Konfiguration als sensibler Wert und geht nie an den Browser.
- Vor dem Ausrollen fragt die App nach dem sechsstelligen Code. Der Server prüft ihn über einen
  eigenen Endpunkt. Erst danach beginnt das Schreiben.
- Ein Code gilt nur einmal: Der zuletzt verwendete Zeitschritt wird gespeichert. Falsche
  Eingaben bremst Nextclouds Schutz gegen Durchprobieren.
- Das Protokoll hält fest, welcher Nutzer ausgerollt hat.

**Was der Code absichert und was nicht.** Ausgerollt wird über CalDAV direkt aus dem Browser,
mit den Kalenderrechten des Nutzers. Der Server prüft den Code, aber er sieht die einzelnen
Kalenderänderungen nicht. Der Code verhindert versehentliches oder unbefugtes Ausrollen über
VisitPlan. Wer Schreibrechte am Kalender hat, kann Einträge weiter in der Kalender-App oder mit
einem anderen CalDAV-Programm ändern. Eine echte Sperre auf dem Server ginge nur über das
Sabre-Plugin (siehe „Abgleich beim Speichern“): Es müsste neue Termine nur mit einer
vorher per Code freigegebenen Batch-Kennung annehmen. Das widerspricht der Entscheidung, manuelle
Einträge hinzunehmen, und ist deshalb nicht geplant.

**Offen, vor dem Bau zu klären.**
- Was zählt als Ausrollen? Sicher „Jetzt ausrollen“ im Wochenplan. Fraglich: „Änderungen
  ausrollen“ in der Kalenderwoche, Urlaub und reduzierte Besetzung (setzen Termine auf
  „entfällt“/„abzusagen“), Massenänderung, Massenlöschen, Aufräumen, Import, Rückgängig.
- Ein gemeinsames Geheimnis für alle oder eines je Person. Ein gemeinsames ist einfacher; wer
  ausscheidet, kennt es weiter, bis es neu angelegt wird.
- Gilt der Code für einen einzigen Lauf oder für eine Zeit danach (zum Beispiel 15 Minuten)?
- Was gilt, solange kein Geheimnis angelegt ist (Vorschlag: Ausrollen wie bisher, mit Hinweis
  in den Einstellungen).

## Wer hat gebucht (entschieden am 29.11.2026, noch nicht gebaut)

Am Termin soll erkennbar sein, wer ihn belegt, freigegeben oder abgesagt hat: der Empfang,
John oder johm. Das gilt für VisitPlan und für beide Dienste.

- Vorschlag: ein neues Feld, etwa `X-VISITPLAN-BY` mit Nextcloud-Nutzer oder Dienstname und
  Zeitpunkt. Ob zusätzlich eine Zeile in der Vorlage, ist offen.
- Für Buchungen in der Kalender-App kann das geplante Plugin (siehe „Abgleich beim
  Speichern“) den angemeldeten Nutzer eintragen. John und johm tragen sich selbst ein.
- Ein Verlauf über mehrere Änderungen ist damit nicht abgedeckt, nur die letzte.
- Der Kalendereintrag ist eine Schnittstelle: `docs/kalendereintrag.md` und
  `docs/calendar-entry.md` erst mit dem Bau anpassen, John und johm gleichzeitig.

## Termin per Link bearbeiten (Weg A, entschieden am 30.11.2026, gebaut in 0.5.19)

**Problem.** In der Kalender-App ist nicht zu erkennen, welche Felder eines VisitPlan-Termins
auszufüllen sind. Die Kalender-App lässt sich nicht anpassen: keine Pflichtfelder, keine
ausgeblendeten Felder.

**Entscheidung.** Weg A aus den Mockups vom 30.11.2026
(<https://claude.ai/artifact/G4WBeCCtx45teV7jrVtPP8>). Weg B, ein per Skript in die Kalender-App
eingeklinktes Formular, wurde verworfen: hängt am inneren Aufbau der Kalender-App, bricht mit
deren Updates, fehlt am Handy und in Thunderbird.

- Jeder Termin trägt oben in der Beschreibung zwei feste Zeilen:
  `▶ In VisitPlan bearbeiten: <Adresse>` und `Pflichtfelder: Name, Vorname, Telefon`.
  Die Adresse ist `…/apps/visitplan/#slot=<Behandler-ID>/<Datum>/<UID>`.
- Der Link öffnet VisitPlan im Reiter „Termine“ mit dem Dialog für genau diesen Termin. Findet
  VisitPlan ihn am Datum nicht (in der Kalender-App verschoben), sucht es im ganzen Jahr.
- Pflichtfelder beim Belegen in VisitPlan: Name, Vorname, Telefon. Ohne sie wird nicht
  gespeichert. In der Kalender-App kann VisitPlan nichts erzwingen; dort gilt weiter: ein Name
  oder Vorname macht den Termin belegt.
- **Abweichung vom Mockup:** keine Sternchen an den Feldnamen der Vorlage. John und johm lesen
  die Vorlage; geänderte Feldnamen hätten sie brechen können. Die Pflichtfelder stehen deshalb in
  einer eigenen Zeile. Feldnamen mit Sternchen werden trotzdem erkannt.
- Bestehende künftige Termine bekommen die Zeilen, wenn sie im Reiter „Termine“ angezeigt
  werden (wie andere veraltete Einträge). Vergangene Termine bleiben unverändert.
- In der echten Nextcloud bestätigt (30.11.2026): Der Link öffnet den Dialog des Termins.
- 0.5.20 nach Rückmeldung: Im Dialog lässt sich ein anderer freier Termin desselben Tages
  wählen. „Zurück zum Kalender“ führt zu `…/apps/calendar/timeGridWeek/<Datum>`, der Woche des
  Termins; ob die Kalender-App diese Adresse überall so versteht, ist noch nicht bestätigt.

## Nachrückliste (entschieden und gebaut in 0.5.21, Stand 30.11.2026)

„Warteliste“ heißt in der Praxis das Wartezimmer; deshalb **Nachrückliste**, die Leute darauf
**Nachrücker**. Abgestimmt mit der John/johm-Seite im Papier
<https://claude.ai/artifact/2YN8YW7k7VgrByfLvshcRg>; Aufbau eines Eintrags in
`docs/kalendereintrag.md`, Abschnitt „Eintrag der Nachrückliste“.

**Entscheidungen des Auftraggebers.**
- Ablage als Aufgaben (VTODO) in einer Aufgabenliste je Behandler und Jahr (Jahr des spätesten
  Wunschdatums), gelöscht mit dem Jahrgang. In den Planungsdaten: `waitlists` je Behandler.
- Angebot **vorläufig nur nach Freigabe** durch den Empfang: Klick auf „Anbieten“. VisitPlan hält
  dann den Termin fest und setzt den Eintrag auf `IN-PROCESS`; John schickt das Angebot.
- **Wer passt:** bis 72 Stunden vor dem Termin jeder Nachrücker mit der Terminart, gleich welcher
  Behandler; davor Terminart und Behandler. Auslegung von „zeitnah bis 72h werden die Termine
  vergeben, danach nach Art, Behandler“ – vom Auftraggeber noch zu bestätigen.
- **Fristen:** über 3 Tage 24 Stunden, 1 bis 3 Tage 4 Stunden, unter 24 Stunden 1 Stunde (Mail,
  SMS oder Anruf; VisitPlan zeigt „Bitte anrufen“).
- **Nur bei Absagen**, nicht bei neu ausgerollten Terminen. Erkannt an `X-VISITPLAN-FREED`.
- SMS über das Gateway von John. Einwilligung: in der Mail an den Nachrücker (John) bzw. per Haken
  beim Eintragen in VisitPlan.
- John fragt alle 2 Minuten über `sync-collection`. Qwen läuft lokal über Ollama.

**Listen ohne ersten Nachrücker, entschieden und gebaut am 01.12.2026 (0.5.25).** Bis 0.5.24 legte
VisitPlan die Nachrückliste eines Behandlers für ein Jahr erst beim ersten Nachrücker an. Bis dahin
fand John keine Liste und konnte keinen Nachrücker eintragen; er darf die Planungsdaten nur lesen.
Der Umweg über einen Test-Nachrücker wurde vom Auftraggeber verworfen. Jetzt:
- Legt VisitPlan einen Jahreskalender an, legt es die Nachrückliste dieses Jahres gleich mit an.
  Auch jedes Ausrollen legt die fehlenden Listen der betroffenen Jahre an (auch bei festem
  Kalender). Klappt das nicht, läuft das Ausrollen trotzdem durch.
- Im Reiter „Nachrückliste“ legt „Listen anlegen“ alle fehlenden Listen auf einmal an: je
  Behandler für dieses und das nächste Jahr sowie jedes spätere Jahr mit Kalender.
- Die **Freigabe** an John bleibt ein Schritt in Nextcloud, wie bei den Kalendern (Regel 3).
- Rückgängig machen eines Ausrollens löscht keine Liste; eine leere Liste schadet nicht.

**Eine Liste, entschieden und gebaut am 02.12.2026 (0.5.30).** Ersetzt die Ablage je Behandler und
Jahr und die Praxis-Listen (beides unten, bleibt als Geschichte stehen).
- **Ablage:** eine Aufgabenliste „Nachrückliste“ für die ganze Praxis, in den Planungsdaten als
  `waitlist` (ein Schlüssel). Angelegt mit dem ersten Ausrollen, einem neuen Jahreskalender oder
  „Liste anlegen“. Auf wen jemand wartet, steht nur in `X-VISITPLAN-PRACTITIONER`; fehlt es, ist
  jeder Arzt recht. Regeln für „wer passt“ unverändert.
- **Behandler ändern:** ändert nur dieses Feld im selben Eintrag; kein neuer Eintrag. Nur bei
  `wait`. Rückgängig prüft, dass der Eintrag inzwischen nicht geändert wurde. Protokoll
  `waitMove` ohne Namen.
- **Übergang:** Die alten Listen (`waitlists` je Behandler und oben) werden weiter gelesen und
  nicht mehr angelegt. Gibt es dort offene Einträge, zeigt „Alle“ einen Hinweis und „Listen
  zusammenführen“: offene Einträge mit gleicher `UID` und allen Zeilen in die eine Liste, der alte
  Eintrag wird `CANCELLED` mit `X-VISITPLAN-MOVED` = `UID`. Doppelte `UID` beim Lesen: der Eintrag
  der einen Liste gilt. VisitPlan löscht keine Liste; der Auftraggeber löscht die alten in
  „Aufgaben“, wenn johm umgestellt hat. Das Mitlesen der alten Listen fällt weg, sobald johm
  bestätigt (dann eigener Schritt).
- **Planungsdaten:** Feld `waitlist` hinzugefügt, `waitlists` bleiben: `VERSION` bleibt 1.
- **Nicht geprüft:** in der echten Nextcloud, auch nicht, ob Nextcloud dieselbe `UID` in zwei
  Aufgabenlisten zulässt (laut Nextcloud-Code eindeutig je Kalender, nicht je Nutzer).

**Gebunden und ungebunden, entschieden und gebaut am 01.12.2026 (0.5.26).** Ein Nachrücker wartet
entweder auf einen bestimmten Arzt (gebunden) oder auf irgendeinen Arzt (ungebunden).
- **Ablage ungebunden:** je Jahr eine eigene **Praxis-Liste** („Nachrückliste Praxis 2027“)
  neben den Listen der Ärzte. In den Planungsdaten oben als `waitlists` (Jahr → Schlüssel), in
  derselben Form wie bei den Behandlern. Der Eintrag hat kein `X-VISITPLAN-PRACTITIONER`.
- **Gebunden** bleibt wie gebaut: Liste des Arztes, mit `X-VISITPLAN-PRACTITIONER`.
- **Wer passt:** ungebundene immer, bei jedem Arzt. Gebundene wie bisher: mehr als 72 Stunden
  vorher nur bei ihrem Arzt, innerhalb von 72 Stunden bei jedem Arzt (Auftraggeber: die
  72-Stunden-Regel bleibt). Reihenfolge unverändert: dringend, dann am längsten wartend.
- **Oberfläche:** im Reiter „Nachrückliste“ bei „Behandler“ zusätzlich „Jeder Behandler“;
  „Listen anlegen“ und das Ausrollen legen die Praxis-Liste mit an.
- **John/johm:** liest die Praxis-Liste aus `waitlists` oben in den Planungsdaten und trägt
  Nachrücker ohne Arztwunsch dort ein. Die Freigabe an John geschieht in Nextcloud.
- Ein Feld wird hinzugefügt, keins umbenannt: `VERSION` der Planungsdaten bleibt.
- **Titel „Nachrücker …“** (Auftraggeber, 01.12.2026: „es muss klar werden, dass das die
  Nachrückliste ist“): In der Kalender-App erschien ein Eintrag nur als „KV: Vorname Name“. Jetzt
  `SUMMARY` „Nachrücker KV: Vorname Name“; ältere Einträge schreibt VisitPlan beim Lesen der Liste
  neu.

**Nicht geprüft:** ob die Nextcloud der Praxis Aufgabenlisten wie erwartet anlegt und liefert
(`MKCALENDAR` mit `VTODO`, `REPORT` auf `VTODO`), ob die App „Aufgaben“ sie zeigt. Die Tests laufen
gegen einen nachgebauten Server. Der XML-Teil von `src/dav.js` ist nicht automatisch getestet.

**Frei gewordener Termin, entschieden am 30.11.2026, gebaut in 0.5.22** (Vorschlag der
John/johm-Seite):
- Der Termin bleibt `free` und buchbar, **keine eigene Farbe**; er behält die Farbe der Terminart.
- Neues Feld `X-VISITPLAN-FREED-BY`, gesetzt von John/johm, **mit dem Namen der Patientin** und dem
  Weg der Absage (zum Beispiel „Erika Beispiel, Absage per Mail“). Der Name bleibt am freien Termin
  stehen, bis er neu belegt oder der Jahrgang gelöscht wird.
- Beim Belegen löschen VisitPlan und der Abgleich beim Speichern `X-VISITPLAN-FREED` und
  `X-VISITPLAN-FREED-BY`, auch wenn John vollständig bucht und die Felder sonst passen würden. So
  steht der alte Name nie im neuen Termin. Im Protokoll stehen weiter keine Namen.
- Kein eigener Vorsatz im Titel (nicht entschieden, deshalb weggelassen): ein frei gewordener
  Termin heißt wie jeder freie nur mit dem Kürzel. VisitPlan zeigt „Abgesagt: …“ in der Terminliste.
  Ein Vorsatz wie „FREI GEWORDEN · GYN“ ginge, „Name im Titel“ müsste ihn dann kennen.

**Vergeben aus der Nachrückliste (entschieden am 01.12.2026, A + B, gebaut in 0.5.27).**
Anlass: Der Auftraggeber fand in der Nachrückliste keinen Knopf zum Anbieten. Bisher gibt es
„Anbieten“ nur im Reiter „Termine“ an einem abgesagten Termin (`waitInfo` in `src/ui.js`); ein
Nachrücker wartet also, bis jemand absagt, auch wenn schon ein passender freier Termin da ist.
- **A, „Termin suchen“:** Jeder wartende Eintrag in der Nachrückliste bekommt den Knopf „Termin
  suchen“. VisitPlan zeigt die passenden freien Termine, frühester zuerst: Zustand `free` (nicht
  `off`, nicht `cancel`), nicht vergangen, Terminart des Eintrags, im gewünschten Zeitraum, nicht
  unter `X-VISITPLAN-DECLINED`; beim Behandler dieselbe Regel wie `matchWaiters` (ungebunden jeder,
  gebunden nur der eigene, innerhalb von 72 Stunden jeder). Auch Termine, die nie belegt waren.
  „Anbieten“ an einem dieser Termine macht dasselbe wie heute: Termin festhalten („Reserviert
  bis …“, Frist nach `offerDeadline`), Eintrag `IN-PROCESS` mit `X-VISITPLAN-OFFER` und
  `-OFFER-UNTIL`. Zusage und Absage wie bisher im Reiter „Termine“.
- **B, „Belegen“** (im Gespräch „Buchen“ genannt; der Knopf heißt wie überall „Belegen“): Neben
  „Anbieten“ ein Knopf für den Fall, dass die Person am Telefon
  oder am Tresen zusagt. VisitPlan belegt den Termin mit Name, Vorname, Telefon, Mail aus dem
  Eintrag und setzt den Eintrag auf `COMPLETED` mit `X-VISITPLAN-BOOKED`. Kein Angebot, keine Frist.
  Die Anmerkung des Nachrückers wird wie bei „Zusage“ nicht übernommen (Offener Punkt 22).
- Bei einer einmaligen Ressource fragen „Anbieten“ und „Belegen“ vorher nach, wie beim Belegen in
  der Terminliste.
- **„Nur bei Absagen“** gilt weiter für den Hinweis im Reiter „Termine“ und für John. Aus der
  Nachrückliste entscheidet der Empfang selbst.
- **Kein neues Feld.** Der Eintrag der Nachrückliste und der Termin sehen aus wie bei einem Angebot
  bzw. einer Buchung nach einer Absage. Der Unterschied: Der Termin trägt kein `X-VISITPLAN-FREED`.
- **Was John/johm erkennen muss** (steht im Abstimmungspapier, Abschnitt „Vergeben aus der
  Nachrückliste“): Ein Eintrag `IN-PROCESS` mit `X-VISITPLAN-OFFER` ist ein Angebot zum Verschicken,
  auch wenn der Termin kein `X-VISITPLAN-FREED` hat; John darf nicht nach `FREED` filtern. Ein
  festgehaltener Termin ohne `FREED` ist keine Absage und löst kein Nachrücken aus. Ein Eintrag
  `COMPLETED` mit `X-VISITPLAN-BOOKED` ist erledigt; johm bietet ihm nichts mehr an.
- **Offen:** Schickt johm nach „Buchen“ eine Bestätigung per Mail? Die Einwilligung „Angebot per
  Mail“ gilt für Angebote, nicht für Bestätigungen. Vorschlag: ja, wenn eine Mailadresse da ist und
  „Angebot per Mail: ja“ steht; vom Auftraggeber zu entscheiden.
- **Gebaut:** Regel `slotsForWaiter` in `src/core.js` neben `matchWaiters`; `findSlots`,
  `offerFound`, `bookFound`, `foundCard` im Abschnitt Nachrückliste von `src/ui.js`. Geladen wird ab
  heute (bzw. „frühestens“) bis „spätestens“, ohne „spätestens“ 60 Tage; beim eigenen Behandler der
  ganze Zeitraum, bei den anderen nur die nächsten 3 Tage. Gezeigt werden höchstens 30 Termine.
  Protokoll: `offer` wie bisher, neu `waitBook`, ohne Namen.
- **Nicht geprüft:** in der echten Nextcloud. Die Tests laufen gegen den nachgebauten Kalender; die
  Ansicht in Chrome nur mit vorbereiteten Daten, weil der Browser-Testserver keine Aufgabenlisten kann.

**Noch offen:** Zustimmung von John/johm zu `X-VISITPLAN-FREED` (gebaut, im Papier als Frage);
Bearbeiten eines Nachrückers in VisitPlan (bisher nur Eintragen, dringend, entfernen).

## Erschienen (Idee, zu beschreiben, Stand 29.11.2026)

Noch nicht entschieden und nicht gebaut.

Nichterscheinen fällt nicht von selbst auf, das Erscheinen in der Praxis schon. Deshalb wird das
Erscheinen positiv quittiert. Ein vergangener belegter Termin ohne Quittung gilt als nicht
erschienen.

- Vorschlag: der Empfang quittiert in der Kalenderwoche mit einem Klick; im Eintrag als Zeile
  `Erschienen: ja` in der Vorlage und als Feld `X-VISITPLAN-ATTENDED`.
- **Konflikt:** Die Vergangenheit bleibt sonst unberührt. Die Quittung braucht eine Ausnahme:
  nur dieses Feld, nur an belegten Terminen, auch nach Terminende. Zu entscheiden.
- Offen: Bis wann darf quittiert werden (zum Beispiel bis Ende der Woche)? Wer sieht die
  Zahl der Nichterscheinen, und dürfen John oder johm sie lesen? Ein Merkmal „erscheint oft
  nicht“ an einer Person wäre eine Bewertung von Patienten und braucht eine eigene Entscheidung.

## Listen auf dem Smartphone (Fehlermeldung 30.11.2026, behoben in 0.5.24)

**Problem.** Auf dem Smartphone (Screenshot des Auftraggebers, Reiter „Termine“, etwa 390 px breit)
ist die Terminliste eine breite Tabelle. Die Spalte mit den Knöpfen liegt rechts außerhalb des
Bildschirms, die Knöpfe werden dort untereinander gestapelt; dadurch werden die Zeilen sehr hoch,
und Hinweise wie „ohne Kontaktdaten“ werden abgeschnitten. Ursache: die Regel für schmale
Bildschirme in `css/style.css` macht Tabellen nur waagrecht scrollbar.

**Plan.**
- Unter 720 px Breite werden die Listen „Termine“ und „Nachrückliste“ als Karten gezeigt, nicht als
  Tabelle: oben Zeit, Terminart und Zustand in einer Zeile, darunter die Person mit ihren
  Hinweisen, darunter die Knöpfe nebeneinander, bei Bedarf umbrechend. Die Kopfzeile entfällt, die
  Tageszeile bleibt.
- Nur Darstellung: eine Klasse an den beiden Tabellen und Regeln in `css/style.css`. Am Verhalten
  ändert sich nichts.
- Nicht Teil davon: die Kalenderwoche (Ziehen mit dem Finger) und das Wochenmuster. Die sind für
  große Bildschirme gebaut; eine Anpassung für Smartphones wäre ein eigener Schritt.
- Prüfung: Bildschirmfoto in Chrome mit 390 px Breite gegen den nachgebauten Server aus
  `tests/browser/`, vorher und nachher. Ob es in der Nextcloud am Smartphone genauso aussieht
  (Nextclouds eigene Ränder und Schriften), bestätigt erst der Auftraggeber.

## Dokumentation für den Alltag

`docs/wiki/de/` enthält eine kurze Anleitung in einfacher Sprache für die Menschen am Tresen,
eine Seite je Aufgabe. Sie ist für das Wiki in der Nextcloud (Collectives) gemacht. Wer Texte
in der Oberfläche ändert, passt die Knopfnamen dort mit an. Ob Collectives die Tabellen und
die Verweise zwischen den Seiten richtig zeigt, ist nicht geprüft.
Collectives öffnet Seiten über den Titel (`…/apps/collectives/<Sammlung>/<Titel>`), nicht über
den Dateinamen; relative Links auf `.md` gehen dort nicht, von der Startseite aus erst recht nicht
(nachgelesen im Code von Collectives 4.4, nicht in einer echten Nextcloud geprüft). Darum baut
`node tools/build.js --wiki <Adresse der Sammlung> [--parent <Titel>]` seit 06.12.2026 eine
Fassung mit absoluten Links nach `build/wiki-collectives/` (Auftraggeber: „so, dass die Links
funktionieren“). `docs/wiki/de/` selbst behält relative Links, damit es auf GitHub lesbar bleibt.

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
fehlgeschlagen, Delete entry (HTTP 412)“. Ursache, vom Auftraggeber bestätigt: Er hatte zweimal
auf „Jetzt ausrollen“ geklickt. Der zweite Lauf wollte dieselben Einträge löschen, die der erste
schon gelöscht hatte; der Server antwortet auf ein Löschen mit `If-Match` dann mit 412 statt 404.
Seit 0.5.16 gilt das als erledigt, und ein zweiter Massenschritt kann nicht starten, solange der
erste schreibt. Ob 0.5.16 das in der echten Nextcloud behebt, ist noch nicht zurückgemeldet.

## Stand der Prüfung

| Was | Wie geprüft |
| --- | --- |
| Planungslogik, Kalendereintrag | `tests/core.test.js` |
| Ganze Oberfläche als ein Ablauf | `tests/ui.smoke.js`, nachgebauter Kalender und nachgebautes DOM |
| Lesezugang für Dienste | `tests/planning_view.php`, nur der Aufbau der Antwort |
| Abgleich beim Speichern | `tests/slot_sync.php` und `tests/core.test.js` mit `tests/sync_cases.json`; das Plugin selbst nicht |
| Ziehen mit echter Maus | `tests/browser/`, echtes Chrome gegen nachgebauten Server |
| Echte Nextcloud | nur durch Screenshots des Auftraggebers |

In der echten Nextcloud bestätigt: Ausrollen, die drei Darstellungen in der Kalender-App, der
ganztägige Urlaubseintrag, Verschieben durch Ziehen.

Dort nicht bestätigt: Lesezugang mit App-Passwort, Adresse freigegebener Kalender, ob die
Kalender-App fremde Eigenschaften beim Bearbeiten behält, Umwidmen und Anlegen durch Ziehen,
Aufräumen, Wochenplan aus dem Kalender, Abgleich beim Speichern.

## Offene Punkte

Nach Dringlichkeit, das Wichtigste zuerst.

1. **Rückmeldung zu 0.5.10 und 0.5.11 abwarten.** Anlegen durch Ziehen ging beim Auftraggeber
   in 0.5.9 nicht. In Chrome ließ sich das nicht nachstellen. Browser und Fehlermeldung fehlen.
2. **Verschwundene Termine klären.** In der Woche vom 04.01.2027 fehlten am Dienstag zwei
   Termine (09:45 und 15:15). Ursache unbekannt. Im Reiter „Protokoll“ nachsehen lassen.
3. **Abgleich beim Speichern (0.5.18) und Link im Termin (0.5.19) in der echten Nextcloud
   prüfen.** Für den Abgleich siehe „Abgleich beim Speichern“, Absatz „Nur in der echten
   Nextcloud zu klären“. Für den Link: Ist er in der Kalender-App anklickbar, öffnet er den
   richtigen Termin? Danach die Nachrückliste (Punkt 13).
4. **John und johm umstellen.** Seit 0.5.19 auch Telefon beim Buchen ausfüllen und die beiden
   festen Zeilen oben in der Vorlage stehen lassen. Nach einer Absage `X-VISITPLAN-STATE:cancelled` setzen statt löschen.
   `off` ist kein freier Termin. Lesezugang und Adresse freigegebener Kalender gegen die
   Testinstanz prüfen. Vor jeder Zusage den Eintrag neu lesen, die Beschreibung auswerten und
   mit dem gerade gelesenen ETag (`If-Match`) buchen; bei 412 neu suchen. Das gilt auch nach
   dem Abgleich beim Speichern. Das ist Arbeit an John und johm, nicht an VisitPlan.
   Wo der Dienst für Absagen und SMS-Erinnerungen liegt, ist offen.
5. **Einfache Sprache in den übrigen Reitern.** Bisher nur die Kalenderwoche und die
   Einstellungen. Der Auftraggeber wurde gefragt, ob die ganze App so durchgegangen werden soll.
6. **Nur darstellbare Farben für Terminarten und Behandler-Farben.** Für die drei Zustände
   umgesetzt. Ein angefangener Stand liegt im Zweig `wip/named-colours` (Tests dort rot, nicht
   zusammenführen, nur als Vorlage).
7. **Einmalige Ressourcen: entschieden 30.11.2026 „warnen“, gebaut in 0.5.23.** Eine Terminart
   nennt ihre Ressource; vor dem Belegen fragt VisitPlan nach, wenn dieselbe Ressource zur selben
   Zeit schon belegt ist (über alle Behandler). Gilt nicht für Buchungen in der Kalender-App und
   durch John; John soll `types[].resource` aus den Planungsdaten selbst prüfen.
8. **App Store.** Zertifikatsantrag eingereicht: nextcloud/app-certificate-requests#1508
   (Vorlage samt KI-Angabe ausgefüllt, Commit unterschrieben, 30.11.2026); wartet auf den
   Prüfer. Es fehlen: Autor und Mailadresse in `appinfo/info.xml`, ein Screenshot, ein Befehl
   zum Bauen des `.tar.gz`.
9. **Aufräumen in der Vergangenheit.** Bisher bleiben vergangene Termine unberührt. Der
   Auftraggeber wurde gefragt, ob er hier eine Ausnahme will.
10. **Ausrollen mit TOTP:** vom Auftraggeber am 30.11.2026 zurückgestellt.
11. **Gleichzeitiges Speichern der Planungsdaten absichern.** `ConfigController::set` prüft die
    Revision und schreibt danach. Speichern zwei Planer im selben Moment, kann eine Änderung
    verloren gehen. Der häufige Fall, ein veralteter Stand, wird schon mit 409 abgewiesen. Abhilfe:
    eine Sperre über Prüfen und Schreiben (Nextclouds Locking). Kein Kalenderzugriff, kein
    Konflikt mit Regel 3. Niedrige Dringlichkeit; vom Auftraggeber am 29.11.2026 angenommen.
12. **Wer hat gebucht** festhalten, für VisitPlan, John und johm. Siehe „Wer hat gebucht“.
13. **Nachrückliste (0.5.21) in der echten Nextcloud prüfen:** Aufgabenliste anlegen, Nachrücker
    eintragen, Termin freigeben, anbieten, Zusage/Absage. **Erschienen:** fertig beschreiben.
14. **Anbindung an die Praxisverwaltung (PVS).** Patienten stehen als freier Text im Termin;
    Doppelungen und Tippfehler sind möglich, John erkennt Bestandspatienten nicht. Vom
    Auftraggeber als richtig, aber komplex eingestuft. Noch kein Plan.
15. **Kleinere Fragen, beantwortet 30.11.2026, gebaut in 0.5.23:** überlappende Blöcke im
    Wochenplan nur warnen; vergangene Termine („sind weg“) lassen sich nicht mehr belegen.
16. **Parallele Raster in einem Kalender** (Frage der John/johm-Seite): hängt von der
    Einrichtung ab; derzeit zwei Behandler in einem Kalender. Ein Termin zählt also nur als
    belegt für seinen eigenen Behandler bzw. sein Raster, nicht für alles zur selben Zeit im
    Kalender. Bei VisitPlan-Terminen trennt `X-VISITPLAN-PRACTITIONER`.
17. **Erschienen:** dauert noch (Auftraggeber, 30.11.2026).
18. **Listen auf dem Smartphone** (0.5.24): in der echten Nextcloud am Smartphone bestätigen lassen.
    In Chrome mit 390 px geprüft (`tests/browser/phone.js`). Designrichtlinien stehen jetzt in
    AGENTS.md.
19. **Nachrücklisten ohne ersten Nachrücker** (0.5.25): in der echten Nextcloud „Listen anlegen“
    drücken, die Listen John freigeben und prüfen, ob johm das Formular öffnet.
20. **Geplant, Bau zurückgestellt (Auftraggeber, 30.11.2026):** Zustand `held` für taggleiche
    Angebote an bis zu drei Nachrücker, Feld `X-VISITPLAN-REFILL` mit Auswertung je Woche (nur
    Zahlen), „Nachrücker mit gebuchtem Termin“ (`HOLDS`). Beschrieben im Abstimmungspapier,
    Abschnitt „Antwort von VisitPlan (30.11.2026)“. John lässt `X-VISITPLAN-FREED` beim Buchen
    stehen; VisitPlan räumt auf.
21. **Nachrücker gebunden und ungebunden** (0.5.26): Praxis-Liste je Jahr für „jeder Arzt“,
    72-Stunden-Regel für gebundene bleibt; im Abstimmungspapier beschrieben. John/johm muss die
    Praxis-Liste lesen und beschreiben. In der echten Nextcloud prüfen.
22. **Anmerkung beim Festhalten und Buchen** (Frage der johm-Seite, 01.12.2026; Vorschlag im
    Papier, **noch nicht gebaut, wartet auf Weisung**). Heute überschreibt „Anbieten“ die
    Anmerkung mit „Reserviert bis …“, „Zusage“ leert sie ganz (`src/ui.js`, `waitInfo`), und die
    Anmerkung des Nachrückers wird verworfen. Vorschlag: eine Zeile
    `Reserviert bis TT.MM.JJJJ HH:MM · <Zusatz>`; bei Zusage, Absage oder Ablauf nur den Teil
    „Reserviert bis … · “ entfernen; die Anmerkung des Nachrückers als Zusatz übernehmen.
    `reservedUntil` in `src/core.js` liest dieses Format schon. Etwa zwei Stunden mit Tests.
    Wenn gebaut: Testfall in `tests/ui.smoke.js`, `docs/kalendereintrag.md` und
    `docs/calendar-entry.md` (Absatz „Angebot“) ergänzen.
23. **Vergeben aus der Nachrückliste** (entschieden 01.12.2026, A + B; **gebaut in 0.5.27**, in der
    echten Nextcloud zu prüfen): „Termin suchen“, „Anbieten“ und „Belegen“ am Eintrag der
    Nachrückliste. johm muss die drei Regeln aus dem Abstimmungspapier bestätigen. Siehe Abschnitt „Nachrückliste“, Absatz „Vergeben aus der Nachrückliste“. Offen:
    Bestätigungsmail von johm nach „Buchen“.
24. **Eintrag mit falschem Fälligkeitsdatum** (Screenshot 01.12.2026): In der Liste 2026 eines
    Behandlers liegt ein Eintrag, angelegt 10:52, „Beginnt heute“, „Morgen fällig“. VisitPlan zeigte
    in derselben Liste einen Nachrücker „bis 30.01.2027“; ob es derselbe Eintrag ist, ist offen. VisitPlan legt einen Eintrag in der Liste des
    Jahres seines spätesten Datums an, schreibt so etwas also nicht. Laut Auftraggeber schreibt
    einer der Bots falsch. Klären mit dem Inhalt des Eintrags (Titel, Notizen) oder dem johm-Code.
25. **Eine Nachrückliste** (entschieden 02.12.2026, **gebaut in 0.5.30**): johm muss neue Nachrücker in
    die Liste aus `waitlist` schreiben, den Arztwunsch nur über `X-VISITPLAN-PRACTITIONER`, und darf
    sich den Arzt eines Eintrags nicht merken. Danach: alte Listen nicht mehr mitlesen, Felder
    `waitlists` aus den Planungsdaten nehmen (dann `VERSION` 2). In der echten Nextcloud prüfen:
    „Listen zusammenführen“ (gleiche `UID` in zwei Listen), Behandler ändern, „Rückgängig“.
26. **Folgetermine und Terminketten** (Wunsch 04.12.2026; entschieden: Ketten frei konfigurierbar,
    nur freie Termine, manuell überbuchen; johm plant Termine auch, daher Ketten in den
    Planungsdaten `chains`; **gebaut in 0.5.35** wie folgt, in der echten Nextcloud zu prüfen):
    - **Folgetermin:** An einem belegten Termin „Folgetermin“: Abstand (z. B. 6 Wochen, 3 Monate),
      Spielraum (± Tage), Terminart (vorgegeben: dieselbe), Behandler (derselbe). VisitPlan zeigt
      die freien Termine um das Zieldatum, nächstgelegener zuerst; „Belegen“ übernimmt die Person.
      Kein passender Termin: „Auf die Nachrückliste“ mit Zeitraum = Zieldatum ± Spielraum.
    - **Terminkette:** im Reiter „Terminarten“ benannte Ketten, Schritte aus Terminart, Abstand
      zum vorigen Schritt und Spielraum. Am belegten ersten Termin „Kette planen“: VisitPlan sucht
      je Schritt den nächstgelegenen freien Termin, zeigt den Vorschlag als Liste, der Empfang
      ändert einzelne Zeilen und belegt alle mit einem Klick (Protokoll mit Rückgängig).
    - **Kalendereintrag:** neues Feld `X-VISITPLAN-CHAIN` (gemeinsame Kennung der Kette) und
      `X-VISITPLAN-STEP` (Nummer), damit die Liste Zusammengehöriges zeigt und bei einer Absage
      fragt, ob die übrigen Termine bleiben. Schnittstelle: johm/John bekommen die Felder mitgeteilt.
    - **Überbuchen:** Termin außerhalb der freien Termine, gleich belegt, Anmerkung „Überbucht“,
      darf überlappen. Rückgängig der Kette: freie Termine wieder frei, überbuchte gelöscht
      (`u.created`), Starttermin verliert die Kette (`u.unchain`).
    - Die Felder `X-VISITPLAN-CHAIN`/`-STEP` stehen nur bei Terminen mit Person; `SlotSync.php`
      lässt sie beim Freiwerden fallen (zwei neue Fälle in `tests/sync_cases.json`).
27. **Verspätung melden** (Wunsch 04.12.2026; entschieden: Schwelle konfigurierbar,
    `settings.delayNoticeFrom`, Standard 15; **VisitPlan-Teil gebaut in 0.5.35**, Nachrichten macht
    John/johm, Zustimmung offen):
    - Im Reiter „Termine“ für den heutigen Tag je Behandler „Verspätung melden“: Minuten (15, 30,
      45, 60 oder frei), gilt ab jetzt bis Tagesende oder bis „Verspätung aufheben“.
    - VisitPlan schreibt die Verspätung in die Planungsdaten (`delays`: Behandler, Minuten, seit,
      Datum), nicht in jeden Termin: ein Schreibvorgang, sofort aufhebbar, keine Patientendaten.
    - John/johm benachrichtigt die Patienten der noch nicht begonnenen, belegten Termine dieses
      Behandlers heute: SMS, wenn am Termin „SMS-Erinnerung“ steht, sonst Mail, wenn eine Adresse
      da ist. Änderung der Minuten: neue Nachricht nur bei mindestens 15 Minuten Unterschied.
    - VisitPlan zeigt die Verspätung in der Terminliste an den betroffenen Terminen.
    - Gebaut: „Verspätung melden“ eingeklappt oben in „Termine“, aktive Verspätungen immer sichtbar;
      Speichern schreibt die Planungsdaten (ältere Tage fallen weg), Protokoll `delay`.
    - **Offen:** Text der Nachricht (johm), Zustimmung John/johm. Anzeige an den einzelnen Terminen
      noch nicht gebaut (nur oben).


## Bekannte Schwächen

- `esc` in `src/core.js` und `lib/Service/SlotSync.php` maskiert Semikolons nicht (RFC 5545
  verlangt `\;`). Beide verhalten sich gleich; beim Ändern beide zusammen und einen Fall in
  `tests/sync_cases.json`.
- Die Aufgabenlisten (`S.lists`) werden beim Start ohne Warten geladen. Wer sehr schnell nach dem
  Öffnen „Nachrückliste“ benutzt, kann eine Meldung „nicht verfügbar“ sehen; `ensureLists` liest
  die Listen deshalb vorher neu, `addWaiter` nicht.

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
php -d zend.assertions=1 tests/planning_view.php && php -d zend.assertions=1 tests/slot_sync.php
php -l lib/Controller/*.php lib/Service/*.php lib/Dav/*.php && xmllint --noout appinfo/info.xml
# Version in appinfo/info.xml und beiden READMEs, Abschnitt in CHANGELOG.md
git commit, dann main vorspulen und pushen
```

Wer an der Maussteuerung arbeitet, lässt zusätzlich die Skripte in `tests/browser/` laufen.

Tags setzt der Auftraggeber selbst. Der letzte Tag ist `v0.5.3`; die Versionen danach haben
noch keinen.

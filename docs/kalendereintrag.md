# Aufbau des Kalendereintrags

English: [calendar-entry.md](calendar-entry.md)

VisitPlan hat keine eigene Schnittstelle für Termine. Agent, Absagedienst und andere Dienste arbeiten über
die CalDAV-Schnittstelle von Nextcloud direkt auf den Kalendereinträgen. Verbindlich ist dieser Aufbau.
Die Planungsdaten dazu (Behandler, Kalender, Terminarten, Abwesenheiten) beschreibt
[planungsdaten.md](planungsdaten.md).

## Termin

| Eigenschaft | Inhalt | Beispiel |
| --- | --- | --- |
| `UID` | Eindeutige Kennung | `vp-3f9a…` |
| `DTSTART`, `DTEND` | Beginn und Ende in der Zeitzone der Praxis (`TZID`, mit `VTIMEZONE`); bei Zonen ohne europäische Sommerzeitregel in UTC | `TZID=Europe/Berlin:20270614T082000` |
| `SUMMARY` | Kürzel; belegt: „Kürzel: Vorname Name“, auf Wunsch gefolgt von „; Anmerkung“; abzusagen: Zusatz · davor | `KG: Erika Muster` |
| `CATEGORIES` | Kürzel der Terminart | `KG` |
| `COLOR` | Nächstliegender CSS-Farbname (RFC 7986) | `lightgreen` |
| `X-VISITPLAN-KIND` | Immer `slot` | `slot` |
| `X-VISITPLAN-STATE` | `free`, `booked`, `cancel`, `cancelled` oder `off`, siehe „Zustände“ | `booked` |
| `X-VISITPLAN-REASON` | Grund, warum der Termin nicht stattfindet; nur bei `off`, `cancel`, `cancelled` | `Urlaub 25.01.2027 – 25.01.2027, eingetragen am 29.11.2026 von anna` |
| `X-VISITPLAN-OFFREF` | Kennung des Urlaubs oder der Besetzungsregel, die den Termin betrifft; Dienste lassen sie unverändert | `k3f9a` |
| `X-VISITPLAN-TYPE` | Kürzel der Terminart | `KG` |
| `X-VISITPLAN-PAID` | `1` kostenpflichtig, `0` kostenfrei | `1` |
| `X-VISITPLAN-COLOR` | Genauer Farbwert | `#BFE3C6` |
| `X-VISITPLAN-PRACTITIONER` | Kennung des Behandlers | `a1b2c3d4` |
| `X-VISITPLAN-REF` | Nur bei importierten Terminen: `imp:` + UID und Beginn des alten Eintrags. Daran erkennt ein zweiter Import, was schon übernommen ist | `imp:abc123:20270114T071500Z` |
| `X-VISITPLAN-FREED` | Ab 0.5.21: wann ein belegter Termin frei wurde (UTC); nur an freien Terminen. Setzt VisitPlan und der Abgleich beim Speichern. Markiert einen Termin, den ein Patient zurückgegeben hat und der Nachrückern angeboten werden kann | `20270105T101200Z` |
| `X-VISITPLAN-FREED-BY` | Ab 0.5.22: wer abgesagt hat und wie, gesetzt vom Dienst, der den Termin freigibt, etwa John/johm; nur an freien Terminen. VisitPlan und der Abgleich beim Speichern entfernen es zusammen mit `X-VISITPLAN-FREED`, sobald der Termin wieder belegt wird, auch wenn ein Dienst vollständig bucht. Die Terminliste zeigt es an | `Erika Beispiel\, Absage per Mail` |
| `X-VISITPLAN-CHAIN` | Ab 0.5.35, nur solange jemand eingetragen ist: die Terminkette, zu der der Termin gehört; alle Termine einer Kette tragen dieselbe. Fällt weg, wenn der Termin frei wird | `k-3f9a2b1c` |
| `X-VISITPLAN-STEP` | Ab 0.5.35, mit `X-VISITPLAN-CHAIN`: der Schritt der Kette, 1 = der Termin, von dem sie ausging | `2` |
| `X-VISITPLAN-BATCH` | Kennung der Aktion, die den Eintrag angelegt hat (für Rückgängig); Dienste lassen sie unverändert | `9c41e07ab2d3` |
| `DESCRIPTION` | Vorlage mit den Angaben zur Person, siehe unten | |
| `X-VISITPLAN-PERSON` | Name (Nachname), nur wenn nicht frei | `Muster` |
| `X-VISITPLAN-FIRSTNAME` | Vorname, optional | `Erika` |
| `X-VISITPLAN-SMS` | `1` SMS-Erinnerung gewünscht, sonst `0` | `1` |
| `X-VISITPLAN-EMAIL` | E-Mail, optional | `erika@example.org` |
| `X-VISITPLAN-PHONE` | Telefon, optional | `0221 5550101` |
| `X-VISITPLAN-NOTE` | Anmerkung, optional | `MA Sono` |

**Überbuchen (0.5.35):** Findet ein Folgetermin oder ein Schritt einer Kette keinen freien Termin, kann der Empfang einen Termin außerhalb des Musters anlegen. Er ist ein Termin wie jeder andere, gleich belegt angelegt, ohne `X-VISITPLAN-REF`, mit der Anmerkung „Überbucht“; er darf andere Termine überlappen.

## Zustände

Termine, die nicht stattfinden, werden nicht gelöscht. Sie bleiben im Kalender, damit
nachvollziehbar ist, was geschehen ist. Jeder Zustand hat eine eigene Darstellung; Vorsatz und
Farbe sind in den Einstellungen wählbar.

| Zustand | Bedeutung | Titel (Vorgabe) | `COLOR` (Vorgabe) | Buchbar |
| --- | --- | --- | --- | --- |
| `free` | frei | `GYN` | Farbe der Terminart | ja |
| `booked` | belegt | `GYN: Erika Muster` | Farbe der Terminart | nein |
| `off` | freier Termin entfällt (Urlaub, reduzierte Besetzung) | `ENTFÄLLT · GYN` | `lightgray` | nein |
| `cancel` | belegt, ist noch abzusagen | `ABSAGEN · GYN: Erika Muster` | `lightsalmon` | nein |
| `cancelled` | belegt, Absage ist erledigt | `ABGESAGT · GYN: Erika Muster` | `thistle` | nein |

- `off` und `cancelled` tragen `TRANSP:TRANSPARENT`, sie belegen also keine Zeit mehr.
- `X-VISITPLAN-COLOR` behält immer die Farbe der Terminart, damit ein Termin, der wieder stattfindet, seine Farbe zurückbekommt.
- Der Grund steht in `X-VISITPLAN-REASON` und als Zeile `Grund: …` unter der Vorlage.
- Wird der Urlaub oder die Regel gelöscht oder rückgängig gemacht, werden künftige `off`-Termine wieder `free` und `cancel`-Termine wieder `booked`.
- Steht in einem `off`-Termin doch ein Name in der Vorlage, wertet VisitPlan ihn als `cancel`.
- Einträge früherer Versionen kennen nur `free`, `booked` und `cancel` und werden unverändert gelesen.

## Vorlage in der Beschreibung

Jeder Termin trägt in der Beschreibung diese Vorlage, auch wenn er frei ist:

```
▶ In VisitPlan bearbeiten: https://cloud.example.org/index.php/apps/visitplan/#slot=a1b2c3d4/2027-06-14/vp-3f9a…
Pflichtfelder: Name, Vorname, Telefon
Name: 
Vorname: 
E-Mail: 
Telefon: 
SMS-Erinnerung: nein
Anmerkung: 
```

- **Die beiden Zeilen oben (ab 0.5.19)** schreibt VisitPlan bei jedem Schreiben neu: den Link, der
  diesen Termin in VisitPlan öffnet (`#slot=<Behandler-ID>/<Datum>/<UID>`, Datum in Ortszeit der
  Praxis), und die Pflichtfelder. Sie sind keine Felder und keine Notiz. Dienste lassen sie stehen
  oder lassen sie weg; ändern sollen sie sie nicht. Termine ohne diese Zeilen werden weiter
  gelesen; künftige bekommen sie, wenn sie in VisitPlan angezeigt werden.
- Die Feldnamen bleiben ohne Sternchen. „Name*:“ und ähnliche Schreibweisen werden trotzdem erkannt.
- **Pflichtfelder:** In VisitPlan wird nur mit Name, Vorname und Telefon belegt. Dienste füllen
  diese drei ebenfalls aus. Für den Zustand gilt weiter: Name oder Vorname genügt, damit der Termin
  als belegt gilt.

- Die Vorlage lässt sich direkt in der Kalender-App ausfüllen. Steht bei „Name“ oder „Vorname“ etwas, gilt der Termin als belegt; sind beide leer, gilt er als frei.
- **Abgleich beim Speichern (ab 0.5.18):** Wird ein Termin über CalDAV gespeichert, in der Kalender-App oder von einem Dienst, zieht der Server Titel, Zustand, Farbe und die `X-VISITPLAN`-Felder sofort aus der Beschreibung nach. Er ändert dabei nur diese Zeilen und nur Termine, die noch nicht vorbei sind. Ist der Abgleich in den Einstellungen ausgeschaltet, geschieht das wie bisher erst beim nächsten Anzeigen der Termine in VisitPlan. **Die Beschreibung hat Vorrang vor den `X-VISITPLAN`-Feldern.**
- **Name im Titel:** Wird bei einem freien Termin nur der Titel geändert, zum Beispiel auf „SELF: Erika Muster“, gilt der Termin ebenfalls als belegt. Das letzte Wort wird als Name gelesen, die Wörter davor als Vorname, Text nach einem Semikolon als Anmerkung. Der Abgleich beim Speichern trägt die Angaben in die Vorlage ein, sonst VisitPlan beim nächsten Schreiben. Steht in der Vorlage ein Name, gilt die Vorlage. Dienste füllen immer die Vorlage aus.
- „SMS-Erinnerung“ kennt `ja` und `nein`. Die App versendet selbst nichts; ein anderer Dienst liest das Feld.
- Zeilen unter der Vorlage bleiben als Notiz erhalten.
- Erkannt werden auch die Schreibweisen Nachname, Telefonnummer, E-Mail/Email, SMS Reminder sowie die englischen Bezeichnungen.

## Fremde Eigenschaften

VisitPlan schreibt einen Termin neu, wenn er in der App geändert wird oder wenn eine Änderung aus
dem Kalender übernommen wird (zum Beispiel nach dem Ausfüllen der Vorlage). Dabei gilt:

- Alles, was VisitPlan nicht selbst verwaltet, bleibt unverändert und in derselben Reihenfolge
  erhalten: Eigenschaften anderer Dienste (`X-…`, die nicht mit `X-VISITPLAN-` beginnen), dazu
  zum Beispiel `ATTENDEE`, `ORGANIZER`, `SEQUENCE`, `CREATED` und Erinnerungen (`VALARM`).
- VisitPlan verwaltet und überschreibt: `UID`, `DTSTAMP`, `LAST-MODIFIED`, `DTSTART`, `DTEND`,
  `DURATION`, `SUMMARY`, `STATUS`, `DESCRIPTION`, `LOCATION`, `CATEGORIES`, `COLOR`, `TRANSP` und
  alle `X-VISITPLAN-…`.
- Dienste legen eigene Angaben deshalb in eigenen `X-`Eigenschaften mit eigenem Präfix ab, nie
  unter `X-VISITPLAN-`.
- Wird ein freier Termin entfernt und neu angelegt (Urlaub, Sammeländerung mit anderer Dauer,
  „Änderungen für die Zukunft übernehmen“, Rückgängig), ist der neue Eintrag ein anderer. Fremde
  Eigenschaften des alten Eintrags gehen dabei verloren. Belegte Termine werden nie auf diese
  Weise ersetzt.

## Abläufe für Dienste

- **Freien Termin finden:** Einträge mit `X-VISITPLAN-KIND:slot` und `X-VISITPLAN-STATE:free` im gewünschten Zeitraum lesen. Zusätzlich prüfen, dass Name und Vorname in der Vorlage leer sind: Ein Termin kann in der Kalender-App ausgefüllt worden sein, bevor VisitPlan den Zustand nachgezogen hat.
- **Belegen:** Am einfachsten die Vorlage in `DESCRIPTION` ausfüllen. Vollständig: zusätzlich `X-VISITPLAN-STATE:booked`, die Personenfelder und `SUMMARY` auf „Kürzel: Vorname Name“ setzen. Mit `If-Match` und dem gelesenen ETag schreiben, damit kein Termin doppelt belegt wird.
- **Freigeben:** Name und Vorname in der Vorlage leeren. Vollständig: zusätzlich `X-VISITPLAN-STATE:free` setzen, Personenfelder entfernen, `SUMMARY` auf das Kürzel setzen.
- **Reservieren:** Wie Belegen, mit dem Namen in der Vorlage und der Anmerkung in der festen Form `Reserviert bis TT.MM.JJJJ HH:MM` (Ortszeit der Praxis). Für VisitPlan ist der Termin damit belegt. Der Dienst, der reserviert hat, gibt eine abgelaufene Reservierung selbst wieder frei; VisitPlan gibt nichts von selbst frei, kennzeichnet abgelaufene Reservierungen in der Terminliste aber mit „Reservierung abgelaufen“.
- **SMS-Erinnerung:** Dienste lesen die Zeile „SMS-Erinnerung“ in der Vorlage, nicht `X-VISITPLAN-SMS`. Das versteckte Feld zieht beim Abgleich beim Speichern nach, sonst erst, wenn VisitPlan den Eintrag das nächste Mal schreibt.
- **Absagen:** Einträge mit `X-VISITPLAN-STATE:cancel` lesen, absagen und danach `X-VISITPLAN-STATE:cancelled` setzen. Der Eintrag wird nicht gelöscht; VisitPlan zieht Titel und Farbe beim nächsten Schreiben nach. Der Dienst kann an `X-VISITPLAN-REASON` anhängen, wann und wie abgesagt wurde. Löscht ein Dienst den Eintrag dennoch, kommt VisitPlan damit zurecht; nachvollziehbar ist die Absage dann aber nicht mehr.
- **Nicht buchen:** Nur `free` ist buchbar. Einträge mit `off` sind keine freien Termine.
- **Nach dem Speichern:** Hat der Abgleich den Eintrag angepasst, enthält die Antwort des Servers keinen ETag. Vor der nächsten Änderung den Eintrag neu lesen und mit dem neuen ETag schreiben.

## Eintrag der Nachrückliste

Ab 0.5.21. Wer auf einen früheren Termin wartet, ist eine Aufgabe (VTODO) in einer Aufgabenliste je
Behandler und Jahr (`waitlists` in den Planungsdaten). Ein Eintrag liegt in der Liste des Jahres
seines spätesten Wunschdatums. Ab 0.5.25 legt VisitPlan die Liste eines Jahres zusammen mit dem
Jahreskalender und bei jedem Ausrollen an, nicht erst mit dem ersten Eintrag; „Listen anlegen“ im
Reiter „Nachrückliste“ legt fehlende an. Die Freigabe an einen Dienst geschieht in Nextcloud.

Ab 0.5.26 gibt es zusätzlich je Jahr eine Liste der ganzen Praxis (`waitlists` oben in den
Planungsdaten): Nachrücker, denen jeder Behandler recht ist. Ihre Einträge haben kein
`X-VISITPLAN-PRACTITIONER`.

**Ab 0.5.30 gibt es eine Nachrückliste für die ganze Praxis** (`waitlist` in den Planungsdaten),
angelegt mit dem ersten Ausrollen oder mit „Liste anlegen“. Auf wen jemand wartet, steht nur in
`X-VISITPLAN-PRACTITIONER` im Eintrag; fehlt das Feld, ist jeder Behandler recht. Wer den Behandler
ändert, ändert genau dieses Feld; Dienste dürfen sich nicht darauf verlassen, dass es bleibt. Die
Listen je Behandler und Jahr von oben werden in der Übergangszeit weiter gelesen, damit Einträge
erscheinen, die ein Dienst noch dorthin schreibt. „Listen zusammenführen“ im Reiter „Nachrückliste“
übernimmt deren offene Einträge mit derselben `UID` und allen Zeilen in die eine Liste und schließt
den alten Eintrag (`CANCELLED`) mit `X-VISITPLAN-MOVED` = dieser `UID`. VisitPlan legt keine Listen je
Behandler oder Jahr mehr an und löscht keine Liste; die alten können in der App „Aufgaben“ gelöscht
werden, sobald kein Dienst mehr hineinschreibt.

**Ab 0.5.34:** Ein Eintrag, der noch wartet und dessen `DUE` vorbei ist, wird beim Öffnen der
Nachrückliste geschlossen (`CANCELLED`), nicht gelöscht. VisitPlan lehnt einen zweiten offenen
Eintrag (wartet oder Angebot läuft) derselben Person ab: gleicher Vor- und Nachname, oder gleicher
Vorname und gleiche Telefonnummer (nur Ziffern, `+49`/`0049` gelesen als `0`); Dienste sollen
dieselbe Regel anwenden. Patienten, deren Termin die Praxis absagt (Zustand „abzusagen“ oder
„abgesagt“), lassen sich aus der Terminliste auf die Nachrückliste setzen: dringend, gleicher
Behandler und gleiche Terminart, von heute bis vier Wochen nach dem alten Termin, Angebot nur per
Anruf, der alte Termin steht in der Anmerkung.

| Eigenschaft | Inhalt | Beispiel |
| --- | --- | --- |
| `UID` | Eindeutige Kennung | `vpw-3f9a…` |
| `SUMMARY` | „Nachrücker Kürzel: Vorname Name“, damit Kalender- und Aufgaben-App zeigen, was es ist. Bis 0.5.25 ohne „Nachrücker“; VisitPlan schreibt solche Einträge beim Lesen der Liste neu | `Nachrücker KG: Erika Muster` |
| `DTSTART;VALUE=DATE` | frühestes Wunschdatum | `20270111` |
| `DUE;VALUE=DATE` | spätestes Wunschdatum | `20270129` |
| `PRIORITY` | `1` dringend, `5` normal | `5` |
| `STATUS` | `NEEDS-ACTION` wartet, `IN-PROCESS` ein Termin ist festgehalten und angeboten, `COMPLETED` gebucht, `CANCELLED` will nicht mehr | `NEEDS-ACTION` |
| `CREATED` | wann eingetragen; wer am längsten wartet, kommt zuerst | `20261130T140000Z` |
| `DESCRIPTION` | Vorlage, siehe unten | |
| `X-VISITPLAN-KIND` | immer `waiter` | `waiter` |
| `X-VISITPLAN-TYPE` | Kürzel der Terminart | `KG` |
| `X-VISITPLAN-PRACTITIONER` | Behandler, auf den gewartet wird; fehlt, wenn jeder Behandler recht ist | `a1b2c3d4` |
| `X-VISITPLAN-OFFER` | UID des festgehaltenen Termins, nur bei `IN-PROCESS` | `vp-3f9a…` |
| `X-VISITPLAN-OFFER-UNTIL` | Ende der Antwortfrist, UTC | `20270112T090000Z` |
| `X-VISITPLAN-DECLINED` | UIDs abgelehnter oder verstrichener Termine, durch Leerzeichen getrennt | `vp-1 vp-2` |
| `X-VISITPLAN-BOOKED` | UID des gebuchten Termins, nur bei `COMPLETED` | `vp-3f9a…` |
| `X-VISITPLAN-MOVED` | ab 0.5.30, an einem geschlossenen Eintrag einer alten Liste: die `UID`, unter der er auf der einen Nachrückliste weitergeht | `vpw-3f9a…` |
| `X-VISITPLAN-BY` | wer eingetragen hat: Nextcloud-Nutzer, `john` oder `johm` | `anna` |

Vorlage in der Beschreibung; sie hat Vorrang vor den versteckten Feldern:

```
Name: Muster
Vorname: Erika
Telefon: 0151 5550101
E-Mail: erika@example.org
Angebot per Mail: ja
Angebot per SMS: nein
Anmerkung: nur vormittags
```

„Angebot per Mail“ und „Angebot per SMS“ halten die Einwilligung fest, auf diesem Weg Termine
angeboten zu bekommen. Ein Anruf der Praxis geht immer. Fremde Eigenschaften bleiben erhalten wie
bei Terminen.

**Wer zu einem Termin passt.** Es zählt nur ein belegter Termin, der frei wird (siehe
`X-VISITPLAN-FREED`), und nur solange er in der Zukunft liegt. Ein Eintrag passt, wenn er
`NEEDS-ACTION` ist, die Terminart stimmt, der Termin zwischen frühestem und spätestem Datum liegt
und nicht unter `DECLINED` steht. Mehr als 72 Stunden vor dem Termin muss auch der Behandler
stimmen; innerhalb von 72 Stunden passt jeder Behandler. Einträge ohne Behandler
passen jederzeit bei jedem Behandler. Dringende zuerst, dann die ältesten.

**Antwortfrist:** mehr als 3 Tage vor dem Termin 24 Stunden, 1 bis 3 Tage 4 Stunden, unter 24
Stunden 1 Stunde; nie über den Beginn des Termins hinaus.

**Angebot, vorerst nur nach Klick des Empfangs auf „Anbieten“:** VisitPlan hält den Termin fest
(belegt, die Person in der Vorlage, Anmerkung `Reserviert bis TT.MM.JJJJ HH:MM`) und setzt den
Eintrag auf `IN-PROCESS` mit `X-VISITPLAN-OFFER` und `X-VISITPLAN-OFFER-UNTIL`. Ein Dienst, der einen
solchen Eintrag findet, schickt das Angebot auf den erlaubten Wegen. **Ja:** Anmerkung am Termin
entfernen, Eintrag auf `COMPLETED` mit `X-VISITPLAN-BOOKED`. **Nein oder Frist verstrichen:** Vorlage
des Termins leeren (er wird wieder frei), Eintrag zurück auf `NEEDS-ACTION`, Termin unter `DECLINED`
anfügen. Immer mit `If-Match`.

**Aus der Nachrückliste (0.5.27):** „Termin suchen“ an einem Eintrag zeigt die freien Termine, die
passen, auch solche, die nie belegt waren: Zustand `free`, nicht begonnen, gleiche Terminart, im
gewünschten Zeitraum, nicht unter `DECLINED`; der Behandler wie oben (bei Einträgen ohne
`X-VISITPLAN-PRACTITIONER` jeder; sonst der eigene, innerhalb von 72 Stunden jeder). „Anbieten“
schreibt dort genau das oben Beschriebene. „Belegen“ (die Person hat am Tresen zugesagt) belegt den
Termin mit Name, Vorname, Telefon und Mail des Eintrags und setzt den Eintrag auf `COMPLETED` mit
`X-VISITPLAN-BOOKED`, ohne Angebot. Kein neues Feld: Ein solcher Termin unterscheidet sich nur
dadurch, dass er kein `X-VISITPLAN-FREED` trägt. Für Dienste: Ein Eintrag `IN-PROCESS` mit
`X-VISITPLAN-OFFER` ist ein Angebot zum Verschicken, ob der Termin `X-VISITPLAN-FREED` trägt oder
nicht; ein festgehaltener Termin ohne `X-VISITPLAN-FREED` ist keine Absage und löst kein Nachrücken
aus; ein Eintrag `COMPLETED` ist erledigt.

## Ganztägige Einträge

Eine beim Import übernommene Notiz (`X-VISITPLAN-KIND:note`) ist ein Eintrag mit Beginn und Ende, dem
alten Titel und `X-VISITPLAN-REF`. Sie ist kein Termin und nicht buchbar.

Feiertage (`X-VISITPLAN-KIND:holiday`), Schließtage (`closed`), Urlaub (`vacation`) und
reduzierte Besetzung (`reduction`) sind ganztägige Einträge mit `DTSTART;VALUE=DATE`. Urlaub mit Uhrzeit ist ein Eintrag mit Beginn und
Ende in UTC. Urlaub trägt zusätzlich `X-VISITPLAN-PRACTITIONER` und in `X-VISITPLAN-REF` die
Kennung des Urlaubs. Der Eintrag für reduzierte Besetzung reicht über den ganzen Zeitraum der
Regel, trägt die Bezeichnung aus dem Feld „Bezeichnung“ im Titel und in `X-VISITPLAN-REF` die
Kennung der Regel.

## Vergangene Einträge

VisitPlan entfernt oder ersetzt nur Einträge, die in der Zukunft liegen. Dienste sollten dieselbe
Regel einhalten.

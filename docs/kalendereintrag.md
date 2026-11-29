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
| `X-VISITPLAN-STATE` | `free`, `booked` oder `cancel` | `booked` |
| `X-VISITPLAN-TYPE` | Kürzel der Terminart | `KG` |
| `X-VISITPLAN-PAID` | `1` kostenpflichtig, `0` kostenfrei | `1` |
| `X-VISITPLAN-COLOR` | Genauer Farbwert | `#BFE3C6` |
| `X-VISITPLAN-PRACTITIONER` | Kennung des Behandlers | `a1b2c3d4` |
| `X-VISITPLAN-BATCH` | Kennung der Aktion, die den Eintrag angelegt hat (für Rückgängig); Dienste lassen sie unverändert | `9c41e07ab2d3` |
| `DESCRIPTION` | Vorlage mit den Angaben zur Person, siehe unten | |
| `X-VISITPLAN-PERSON` | Name (Nachname), nur wenn nicht frei | `Muster` |
| `X-VISITPLAN-FIRSTNAME` | Vorname, optional | `Erika` |
| `X-VISITPLAN-SMS` | `1` SMS-Erinnerung gewünscht, sonst `0` | `1` |
| `X-VISITPLAN-EMAIL` | E-Mail, optional | `erika@example.org` |
| `X-VISITPLAN-PHONE` | Telefon, optional | `0221 5550101` |
| `X-VISITPLAN-NOTE` | Anmerkung, optional | `MA Sono` |

## Vorlage in der Beschreibung

Jeder Termin trägt in der Beschreibung diese Vorlage, auch wenn er frei ist:

```
Name: 
Vorname: 
E-Mail: 
Telefon: 
SMS-Erinnerung: nein
Anmerkung: 
```

- Die Vorlage lässt sich direkt in der Kalender-App ausfüllen. Steht bei „Name“ oder „Vorname“ etwas, gilt der Termin als belegt; sind beide leer, gilt er als frei.
- Beim nächsten Anzeigen der Termine in VisitPlan werden Titel, Zustand und die `X-VISITPLAN`-Felder aus der Beschreibung nachgezogen. **Die Beschreibung hat Vorrang vor den `X-VISITPLAN`-Feldern.**
- **Name im Titel:** Wird bei einem freien Termin nur der Titel geändert, zum Beispiel auf „SELF: Erika Muster“, gilt der Termin ebenfalls als belegt. Das letzte Wort wird als Name gelesen, die Wörter davor als Vorname, Text nach einem Semikolon als Anmerkung. VisitPlan trägt die Angaben beim nächsten Schreiben in die Vorlage ein. Steht in der Vorlage ein Name, gilt die Vorlage. Dienste füllen immer die Vorlage aus.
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
- **SMS-Erinnerung:** Dienste lesen die Zeile „SMS-Erinnerung“ in der Vorlage, nicht `X-VISITPLAN-SMS`. Das versteckte Feld zieht erst nach, wenn VisitPlan den Eintrag das nächste Mal schreibt.
- **Absagen:** Einträge mit `X-VISITPLAN-STATE:cancel` lesen, absagen, den Eintrag danach löschen.

## Ganztägige Einträge

Feiertage (`X-VISITPLAN-KIND:holiday`), Schließtage (`closed`) und Urlaub (`vacation`) sind
ganztägige Einträge mit `DTSTART;VALUE=DATE`. Urlaub mit Uhrzeit ist ein Eintrag mit Beginn und
Ende in UTC. Urlaub trägt zusätzlich `X-VISITPLAN-PRACTITIONER` und in `X-VISITPLAN-REF` die
Kennung des Urlaubs.

## Vergangene Einträge

VisitPlan entfernt oder ersetzt nur Einträge, die in der Zukunft liegen. Dienste sollten dieselbe
Regel einhalten.

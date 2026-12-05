# Planungsdaten für Dienste

English: [planning-data.md](planning-data.md)

Andere Dienste können die Planungsdaten lesen, die sie zum Buchen brauchen: Behandler mit ihren
Kalendern, Terminarten, Standort-Einstellungen und Abwesenheiten. Der Zugang ist nur lesend.
Termine selbst liegen im Kalender und werden über CalDAV gelesen und geschrieben, siehe
[kalendereintrag.md](kalendereintrag.md).

## Abruf

```
GET /ocs/v2.php/apps/visitplan/api/v1/planning?format=json
OCS-APIRequest: true
Authorization: Basic <Benutzername:App-Passwort, Base64>
```

- Der Dienst bekommt einen eigenen Nextcloud-Benutzer. Für diesen Benutzer wird unter
  „Einstellungen → Sicherheit → Geräte & Sitzungen“ ein App-Passwort angelegt.
- Der Kopf `OCS-APIRequest: true` ist Pflicht. Eine Browser-Sitzung oder ein CSRF-Token ist nicht nötig.
- Lesen darf jeder angemeldete Nextcloud-Benutzer, so wie die App selbst. Eigene Rollen gibt es nicht.
- Der Endpunkt schreibt nie und gibt keinen Zugriff auf Kalender. Was der Dienst in einem
  Kalender darf, bestimmt allein die Freigabe des Kalenders in Nextcloud.

Beispiel mit erfundenen Zugangsdaten:

```bash
curl -u 'dienst:xxxxx-xxxxx-xxxxx-xxxxx-xxxxx' -H 'OCS-APIRequest: true' \
  'https://cloud.example.org/ocs/v2.php/apps/visitplan/api/v1/planning?format=json'
```

## Antwort

Die Daten stehen unter `ocs.data`:

```json
{
  "version": 1,
  "rev": 42,
  "settings": {
    "country": "DE",
    "region": "NW",
    "tz": "Europe/Berlin",
    "cancelPrefix": "ABSAGEN",
    "offPrefix": "ENTFÄLLT",
    "donePrefix": "ABGESAGT",
    "noteInTitle": false,
    "holidayOverrides": { "corpuschristi": false },
    "closedDays": [{ "date": "2027-05-07", "label": "Brückentag" }],
    "delayNoticeFrom": 15
  },
  "types": [
    { "id": "a1b2", "code": "KG", "name": "Krankengymnastik", "color": "#98FB98", "duration": 20, "paid": true }
  ],
  "practitioners": [
    { "id": "c3d4", "name": "Dr. Erika Muster", "calendarMode": "yearly", "calendar": "",
      "calendars": { "2027": "anna/visitplan-c3d4-2027" }, "waitlists": { "2027": "anna/visitplan-wait-c3d4-2027" }, "types": ["a1b2"] },
    { "id": "e5f6", "name": "Max Beispiel", "calendarMode": "fixed", "calendar": "max/sprechzeiten", "calendars": {}, "types": [] }
  ],
  "vacations": [
    { "practitionerId": "c3d4", "from": "2027-07-05", "to": "2027-07-09", "allDay": true },
    { "practitionerId": "", "from": "2027-08-02", "to": "2027-08-02", "allDay": false, "fromMin": 720, "toMin": 1080 }
  ],
  "waitlists": { "2027": "anna/visitplan-wait-praxis-2027" },
  "waitlist": "anna/visitplan-waitlist-ab12",
  "chains": [ { "id": "k1", "name": "Kontrollen", "steps": [ { "typeId": "a1b2", "afterDays": 0, "toleranceDays": 0 }, { "typeId": "a1b2", "afterDays": 28, "toleranceDays": 3 } ] } ],
  "delays": [ { "practitionerId": "c3d4", "date": "2027-01-11", "minutes": 30, "since": "2027-01-11T08:12:00.000Z" } ]
}
```

## Felder

Alle hier genannten Felder sind stabil. Neue Felder können dazukommen; Dienste ignorieren
unbekannte Felder. Wird ein Feld umbenannt oder entfernt, steigt `version`.

| Feld | Inhalt |
| --- | --- |
| `version` | Fassung dieses Aufbaus, derzeit `1` |
| `rev` | Zähler, der mit jedem Speichern der Planungsdaten steigt. Gleicher Wert heißt: nichts geändert |
| `settings.country`, `settings.region` | Land (`DE`, `AT`, `CH`) und Bundesland oder Kanton für die Feiertage |
| `settings.tz` | Zeitzone der Praxis; alle Uhrzeiten und Tage in diesen Daten sind Ortszeit in dieser Zone |
| `settings.cancelPrefix` | Vorsatz im Titel von Terminen, die abzusagen sind |
| `settings.offPrefix`, `settings.donePrefix` | Vorsatz im Titel von freien Terminen, die entfallen, und von Terminen, deren Absage erledigt ist |
| `settings.noteInTitle` | `true`, wenn die Anmerkung im Titel belegter Termine steht |
| `settings.holidayOverrides` | Abweichungen von den Feiertagen der Region: Schlüssel des Feiertags, `true` zusätzlich aktiv, `false` abgeschaltet |
| `settings.closedDays` | Zusätzliche Schließtage der ganzen Praxis mit `date` (`JJJJ-MM-TT`) und `label` |
| `settings.delayNoticeFrom` | Ab 0.5.35: ab wie vielen Minuten Verspätung Patienten benachrichtigt werden; Standard 15 |
| `types[]` | Terminarten: `id`, `code` (Kürzel, steht im Kalendereintrag), `name`, `color` (Hex), `duration` (Minuten), `paid`, ab 0.5.23 `resource`: Name einer einmaligen Ressource (ein Gerät, ein Raum), die die Terminart braucht, leer wenn keine. Zwei belegte Termine mit derselben Ressource sollen sich nicht überschneiden; VisitPlan warnt vor dem Belegen, Dienste prüfen dasselbe |
| `practitioners[]` | Behandler: `id` (steht als `X-VISITPLAN-PRACTITIONER` im Eintrag), `name`, Kalender siehe unten |
| `practitioners[].durations` | Ab 0.5.37: Minuten je angebotener Terminart (Kennung) bei diesem Behandler: seine eigene Dauer, wenn eine gesetzt ist, sonst `types[].duration`. Ein Objekt; leer (`{}`), wenn der Behandler keine Terminart anbietet. Dienste planen die Länge eines Termins bei diesem Behandler von hier, nicht aus `types[].duration` |
| `practitioners[].types` | Ab 0.5.33: Kennungen der Terminarten (`types[].id`), die dieser Behandler anbietet, immer ausgeschrieben; ein vor 0.5.33 gespeicherter Behandler führt alle Terminarten. Dienste bieten für diesen Behandler nur diese Terminarten an |
| `practitioners[].waitlists` | Ab 0.5.21: die Nachrücklisten (Aufgabenlisten, VTODO) des Behandlers, Jahr → Schlüssel, in derselben Form wie `calendars`; ein Eintrag liegt in der Liste des Jahres seines spätesten Wunschdatums. Ab 0.5.25 gibt es die Listen ab dem Ausrollen eines Jahres, schon vor dem ersten Eintrag. Aufbau eines Eintrags: [kalendereintrag.md](kalendereintrag.md#eintrag-der-nachrückliste) |
| `waitlist` | Ab 0.5.30: die eine Nachrückliste der Praxis (Aufgabenliste, VTODO), Schlüssel in derselben Form wie `calendars`; leer, bis sie angelegt ist. Auf wen ein Eintrag wartet, steht in `X-VISITPLAN-PRACTITIONER` im Eintrag. Neue Einträge kommen hierhin. Die nach Jahr geordneten `waitlists` (Behandler und Praxis) sind Listen früherer Versionen: in der Übergangszeit weiter gelesen, nicht mehr angelegt |
| `chains` | Ab 0.5.35: Terminketten, frei eingerichtet im Reiter „Terminarten“. `id`, `name`, `steps`: `typeId`, `afterDays` (Tage nach dem vorigen Schritt; 0 beim ersten), `toleranceDays`. Dienste, die Termine planen, nutzen dieselben Ketten; belegte Termine einer Kette tragen `X-VISITPLAN-CHAIN` und `X-VISITPLAN-STEP` |
| `delays` | Ab 0.5.35: gemeldete Verspätungen eines Tages: `practitionerId`, `date`, `minutes`, `since` (UTC). Dienste benachrichtigen die Patienten der noch nicht begonnenen, belegten Termine dieses Behandlers an diesem Tag, ab `settings.delayNoticeFrom` Minuten. Fällt beim Aufheben weg |
| `waitlists` | Ab 0.5.26: die Nachrücklisten der ganzen Praxis, Jahr → Schlüssel, in derselben Form wie `practitioners[].waitlists`. Wer darauf steht, nimmt jeden Behandler; die Einträge haben kein `X-VISITPLAN-PRACTITIONER` |
| `vacations[]` | Abwesenheiten: `practitionerId` (leer = ganze Praxis), `from`, `to` (einschließlich), `allDay`; bei `allDay: false` zusätzlich `fromMin` am ersten und `toMin` am letzten Tag, in Minuten seit Mitternacht |

Nicht enthalten sind Wochenmuster, Regeln für reduzierte Besetzung, eigene Farben der Behandler,
das Protokoll und die Bezeichnung einer Abwesenheit. Warum jemand abwesend ist, geht aus den
Daten nicht hervor.

Die Feiertage selbst stehen nicht in den Daten. Sie liegen als ganztägige Einträge mit
`X-VISITPLAN-KIND:holiday` im Kalender, sobald für das Jahr ausgerollt wurde.

## Kalender eines Behandlers

- `calendarMode: "yearly"`: je Jahr ein Kalender. `calendars` ordnet dem Jahr den Schlüssel zu.
  Ein Jahr fehlt, solange dafür noch nichts ausgerollt wurde.
- `calendarMode: "fixed"`: ein bestehender Kalender für alle Jahre, Schlüssel in `calendar`.

Der Schlüssel hat die Form `Eigentümer/Kalenderkennung`, zum Beispiel `anna/visitplan-c3d4-2027`.
Er ist für alle Benutzer derselbe. Die CalDAV-Adresse hängt davon ab, wer zugreift:

| Wer greift zu | Adresse |
| --- | --- |
| Eigentümer `anna` | `/remote.php/dav/calendars/anna/visitplan-c3d4-2027/` |
| Benutzer `dienst`, dem der Kalender freigegeben ist | `/remote.php/dav/calendars/dienst/visitplan-c3d4-2027_shared_by_anna/` |

Sicherer als das Zusammensetzen ist das Nachschlagen: ein `PROPFIND` mit `Depth: 1` auf
`/remote.php/dav/calendars/<Benutzer>/` liefert alle Kalender des Benutzers mit Adresse und
Eigentümer (`owner-principal`). So findet VisitPlan die Kalender selbst. Der Anzeigename eines
Kalenders ist nicht stabil; er kann in der Kalender-App geändert werden.

## Nicht in einer echten Nextcloud geprüft

Der Aufbau der Antwort ist getestet. Der Abruf mit App-Passwort und die Adresse freigegebener
Kalender sind so gebaut, wie Nextcloud es für Dienste vorsieht, aber noch nicht gegen eine echte
Nextcloud bestätigt.

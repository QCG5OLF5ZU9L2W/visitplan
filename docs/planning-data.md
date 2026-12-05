# Planning data for services

Deutsch: [planungsdaten.md](planungsdaten.md)

Other services can read the planning data they need for booking: practitioners with their
calendars, appointment types, location settings and absences. The access is read-only. The
slots themselves live in the calendar and are read and written through CalDAV, see
[calendar-entry.md](calendar-entry.md).

## Request

```
GET /ocs/v2.php/apps/visitplan/api/v1/planning?format=json
OCS-APIRequest: true
Authorization: Basic <user name:app password, Base64>
```

- The service gets a Nextcloud user of its own. An app password for that user is created under
  "Settings → Security → Devices & sessions".
- The header `OCS-APIRequest: true` is required. No browser session and no CSRF token are needed.
- Every signed-in Nextcloud user may read, as in the app itself. There are no roles of its own.
- The endpoint never writes and gives no access to calendars. What the service may do in a
  calendar is decided by the share of that calendar in Nextcloud alone.

Example with invented credentials:

```bash
curl -u 'service:xxxxx-xxxxx-xxxxx-xxxxx-xxxxx' -H 'OCS-APIRequest: true' \
  'https://cloud.example.org/ocs/v2.php/apps/visitplan/api/v1/planning?format=json'
```

## Response

The data is found under `ocs.data`:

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

## Fields

All fields named here are stable. New fields may be added; services ignore fields they do not
know. When a field is renamed or removed, `version` is raised.

| Field | Content |
| --- | --- |
| `version` | Version of this layout, currently `1` |
| `rev` | Counter that rises with every save of the planning data. Same value means: nothing changed |
| `settings.country`, `settings.region` | Country (`DE`, `AT`, `CH`) and state or canton for the public holidays |
| `settings.tz` | Time zone of the practice; all times and days in this data are local time in this zone |
| `settings.cancelPrefix` | Prefix in the title of slots that are to be cancelled |
| `settings.offPrefix`, `settings.donePrefix` | Prefix in the title of free slots that are dropped, and of slots whose cancellation is done |
| `settings.noteInTitle` | `true` when the remark is shown in the title of booked slots |
| `settings.holidayOverrides` | Deviations from the holidays of the region: key of the holiday, `true` active in addition, `false` switched off |
| `settings.closedDays` | Additional closed days of the whole practice with `date` (`YYYY-MM-DD`) and `label` |
| `settings.delayNoticeFrom` | From 0.5.35: from how many minutes of delay patients are told; default 15 |
| `types[]` | Appointment types: `id`, `code` (short code, found in the calendar entry), `name`, `color` (hex), `duration` (minutes), `paid`, from 0.5.23 `resource`: name of a one-off resource (a device, a room) the type needs, empty when none. Two booked slots whose types name the same resource should not overlap; VisitPlan warns before booking, services should check the same |
| `practitioners[]` | Practitioners: `id` (found as `X-VISITPLAN-PRACTITIONER` in the entry), `name`, calendars see below |
| `practitioners[].durations` | From 0.5.37: minutes per offered type id at this practitioner: their own duration where one is set, otherwise `types[].duration`. An object; empty (`{}`) when the practitioner offers no type. Services plan the length of an appointment with this practitioner from here, not from `types[].duration` |
| `practitioners[].types` | From 0.5.33: ids of the appointment types (`types[].id`) this practitioner offers, always written out; a practitioner saved before 0.5.33 lists every type. Services offer only these types for this practitioner |
| `practitioners[].waitlists` | From 0.5.21: the waiting lists (task lists, VTODO) of the practitioner, year → key, in the same key form as `calendars`; an entry is kept in the list of the year of its latest wished date. From 0.5.25 the lists exist from the rollout of a year on, before the first entry. Layout of an entry: [calendar-entry.md](calendar-entry.md#waiting-list-entry) |
| `waitlist` | From 0.5.30: the one waiting list of the practice (task list, VTODO), key in the same form as `calendars`; empty until it is created. Whom an entry waits for is `X-VISITPLAN-PRACTITIONER` in the entry. New entries go here. The year-keyed `waitlists` (practitioners and practice) are lists of earlier versions: still read during the change-over, no longer created |
| `chains` | From 0.5.35: chains of appointments, set up freely in the Appointment types tab. `id`, `name`, `steps`: `typeId`, `afterDays` (days after the step before; 0 for the first step), `toleranceDays`. Services that plan appointments use the same chains; booked appointments of a chain carry `X-VISITPLAN-CHAIN` and `X-VISITPLAN-STEP` |
| `delays` | From 0.5.35: delays reported for a day: `practitionerId`, `date`, `minutes`, `since` (UTC). Services tell the patients of the booked slots of this practitioner on that day that have not begun, from `settings.delayNoticeFrom` minutes on. Gone when lifted |
| `waitlists` | From 0.5.26: the waiting lists of the whole practice, year → key, same form as `practitioners[].waitlists`. People on them take any practitioner; their entries carry no `X-VISITPLAN-PRACTITIONER` |
| `vacations[]` | Absences: `practitionerId` (empty = whole practice), `from`, `to` (inclusive), `allDay`; with `allDay: false` also `fromMin` on the first and `toMin` on the last day, in minutes since midnight |

Not included: weekly patterns, rules for reduced staffing, practitioners' own colours, the log
and the label of an absence. The data does not say why somebody is away.

The public holidays themselves are not part of the data. They are all-day entries with
`X-VISITPLAN-KIND:holiday` in the calendar once the year has been rolled out.

## Calendar of a practitioner

- `calendarMode: "yearly"`: one calendar per year. `calendars` maps the year to the key. A year
  is missing as long as nothing has been rolled out for it.
- `calendarMode: "fixed"`: one existing calendar for all years, key in `calendar`.

The key has the form `owner/calendar id`, for example `anna/visitplan-c3d4-2027`. It is the same
for every user. The CalDAV address depends on who is asking:

| Who is asking | Address |
| --- | --- |
| Owner `anna` | `/remote.php/dav/calendars/anna/visitplan-c3d4-2027/` |
| User `service` the calendar is shared with | `/remote.php/dav/calendars/service/visitplan-c3d4-2027_shared_by_anna/` |

Looking the address up is safer than building it: a `PROPFIND` with `Depth: 1` on
`/remote.php/dav/calendars/<user>/` returns all calendars of the user with address and owner
(`owner-principal`). This is how VisitPlan finds the calendars itself. The display name of a
calendar is not stable; it can be changed in the Calendar app.

## Not checked in a real Nextcloud

The layout of the response is tested. The request with an app password and the address of
shared calendars are built the way Nextcloud intends for services, but have not been confirmed against a
real Nextcloud yet.

# Layout of the calendar entry

Deutsch: [kalendereintrag.md](kalendereintrag.md)

VisitPlan has no interface of its own for slots. Booking agents, cancellation services and other
services work directly on the calendar entries through Nextcloud's CalDAV interface. This
layout is binding. The planning data that goes with it (practitioners, calendars, appointment
types, absences) is described in [planning-data.md](planning-data.md).

## Slot

| Property | Content | Example |
| --- | --- | --- |
| `UID` | Unique identifier | `vp-3f9a…` |
| `DTSTART`, `DTEND` | Start and end in the time zone of the practice (`TZID`, with `VTIMEZONE`); in UTC for zones without the European summer time rule | `TZID=Europe/Berlin:20270614T082000` |
| `SUMMARY` | Short code; booked: "code: first name name", optionally followed by "; remark"; to be cancelled: prefix · in front | `KG: Erika Muster` |
| `CATEGORIES` | Short code of the appointment type | `KG` |
| `COLOR` | Nearest CSS colour name (RFC 7986) | `lightgreen` |
| `X-VISITPLAN-KIND` | Always `slot` | `slot` |
| `X-VISITPLAN-STATE` | `free`, `booked` or `cancel` | `booked` |
| `X-VISITPLAN-TYPE` | Short code of the appointment type | `KG` |
| `X-VISITPLAN-PAID` | `1` paid, `0` free of charge | `1` |
| `X-VISITPLAN-COLOR` | Exact colour value | `#BFE3C6` |
| `X-VISITPLAN-PRACTITIONER` | Identifier of the practitioner | `a1b2c3d4` |
| `X-VISITPLAN-BATCH` | Identifier of the action that created the entry (for undo); services leave it unchanged | `9c41e07ab2d3` |
| `DESCRIPTION` | Template with the person's details, see below | |
| `X-VISITPLAN-PERSON` | Name (surname), only when not free | `Muster` |
| `X-VISITPLAN-FIRSTNAME` | First name, optional | `Erika` |
| `X-VISITPLAN-SMS` | `1` SMS reminder wanted, otherwise `0` | `1` |
| `X-VISITPLAN-EMAIL` | Email, optional | `erika@example.org` |
| `X-VISITPLAN-PHONE` | Phone, optional | `0221 5550101` |
| `X-VISITPLAN-NOTE` | Remark, optional | `MA Sono` |

## Template in the description

Every slot carries this template in its description, also while it is free. The labels are
German in this version:

```
Name: 
Vorname: 
E-Mail: 
Telefon: 
SMS-Erinnerung: nein
Anmerkung: 
```

- The template can be filled in right in the Calendar app. If "Name" or "Vorname" holds a value, the slot counts as booked; if both are empty, it counts as free.
- The next time the slots are shown in VisitPlan, title, state and the `X-VISITPLAN` fields are updated from the description. **The description takes precedence over the `X-VISITPLAN` fields.**
- **Name in the title:** When only the title of a free slot is changed, for example to "SELF: Erika Muster", the slot counts as booked as well. The last word is read as the name, the words before it as the first name, text after a semicolon as the remark. VisitPlan writes them into the template with the next write. When the template holds a name, the template applies. Services always fill in the template.
- "SMS-Erinnerung" takes `ja` (yes) and `nein` (no). The app sends nothing itself; another service reads the field.
- Lines below the template are kept as a note.
- The spellings Nachname, Telefonnummer, E-Mail/Email, SMS Reminder and the English labels (Name, First name, Email, Phone, SMS reminder, Remark; yes/no) are recognised too.

## Foreign properties

VisitPlan rewrites a slot when it is changed in the app or when a change made in the calendar is
taken over (for example after the template was filled in). The rule:

- Everything VisitPlan does not manage itself is kept unchanged and in the same order: properties
  of other services (`X-…` that do not start with `X-VISITPLAN-`), and for example `ATTENDEE`,
  `ORGANIZER`, `SEQUENCE`, `CREATED` and reminders (`VALARM`).
- VisitPlan manages and overwrites: `UID`, `DTSTAMP`, `LAST-MODIFIED`, `DTSTART`, `DTEND`,
  `DURATION`, `SUMMARY`, `STATUS`, `DESCRIPTION`, `LOCATION`, `CATEGORIES`, `COLOR`, `TRANSP` and
  every `X-VISITPLAN-…`.
- Services therefore keep their own data in `X-` properties with their own prefix, never under
  `X-VISITPLAN-`.
- When a free slot is removed and created again (vacation, bulk change to another duration,
  "apply changes to the future", undo), the new entry is a different one. Foreign properties of
  the old entry are lost. Booked slots are never replaced this way.

## Flows for services

- **Find a free slot:** read entries with `X-VISITPLAN-KIND:slot` and `X-VISITPLAN-STATE:free` in the period you need. Also check that name and first name in the template are empty: a slot may have been filled in the Calendar app before VisitPlan updated its state.
- **Book:** the simplest way is to fill in the template in `DESCRIPTION`. In full: also set `X-VISITPLAN-STATE:booked`, the person fields and `SUMMARY` to "code: first name name". Write with `If-Match` and the ETag you read, so that no slot is booked twice.
- **Release:** clear name and first name in the template. In full: also set `X-VISITPLAN-STATE:free`, remove the person fields, set `SUMMARY` to the short code.
- **Reserve:** Like booking, with the name in the template and the remark in the fixed form `Reserviert bis DD.MM.YYYY HH:MM` (local time of the practice). For VisitPlan the slot is booked. The service that reserved releases an expired reservation itself; VisitPlan releases nothing on its own, but marks expired reservations in the slot list with "reservation expired".
- **SMS reminder:** Services read the line "SMS-Erinnerung" in the template, not `X-VISITPLAN-SMS`. The hidden field only follows when VisitPlan writes the entry the next time.
- **Cancel:** read entries with `X-VISITPLAN-STATE:cancel`, cancel the appointment, then delete the entry.

## All-day entries

Public holidays (`X-VISITPLAN-KIND:holiday`), closed days (`closed`) and vacations (`vacation`)
are all-day entries with `DTSTART;VALUE=DATE`. A vacation with clock times is an entry with
start and end in UTC. Vacations also carry `X-VISITPLAN-PRACTITIONER` and, in
`X-VISITPLAN-REF`, the identifier of the vacation.

## Past entries

VisitPlan only removes or replaces entries that lie in the future. Services should keep the
same rule.

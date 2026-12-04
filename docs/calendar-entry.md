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
| `X-VISITPLAN-STATE` | `free`, `booked`, `cancel`, `cancelled` or `off`, see "States" | `booked` |
| `X-VISITPLAN-REASON` | Why the slot does not take place; only with `off`, `cancel`, `cancelled` | `Urlaub 25.01.2027 – 25.01.2027, eingetragen am 29.11.2026 von anna` |
| `X-VISITPLAN-OFFREF` | Identifier of the vacation or staffing rule that affects the slot; services leave it unchanged | `k3f9a` |
| `X-VISITPLAN-TYPE` | Short code of the appointment type | `KG` |
| `X-VISITPLAN-PAID` | `1` paid, `0` free of charge | `1` |
| `X-VISITPLAN-COLOR` | Exact colour value | `#BFE3C6` |
| `X-VISITPLAN-PRACTITIONER` | Identifier of the practitioner | `a1b2c3d4` |
| `X-VISITPLAN-REF` | Imported slots only: `imp:` + UID and start of the old entry. A second import tells by it what has been taken over | `imp:abc123:20270114T071500Z` |
| `X-VISITPLAN-FREED` | From 0.5.21: when a booked slot became free (UTC); only on free slots. Set by VisitPlan and by the sync on save. It marks a slot a patient gave back, which may be offered to the waiting list | `20270105T101200Z` |
| `X-VISITPLAN-FREED-BY` | From 0.5.22: who cancelled and how, set by the service that releases the slot, for example John/johm; only on free slots. VisitPlan and the sync on save remove it, together with `X-VISITPLAN-FREED`, as soon as the slot is booked again, also when a service books in full. It is shown in the slot list | `Erika Beispiel\, Absage per Mail` |
| `X-VISITPLAN-CHAIN` | From 0.5.35, only while someone is booked: the chain of appointments the slot belongs to; all appointments of one chain share it. Dropped when the slot becomes free | `k-3f9a2b1c` |
| `X-VISITPLAN-STEP` | From 0.5.35, with `X-VISITPLAN-CHAIN`: the step of the chain, 1 = the appointment it started from | `2` |
| `X-VISITPLAN-BATCH` | Identifier of the action that created the entry (for undo); services leave it unchanged | `9c41e07ab2d3` |
| `DESCRIPTION` | Template with the person's details, see below | |
| `X-VISITPLAN-PERSON` | Name (surname), only when not free | `Muster` |
| `X-VISITPLAN-FIRSTNAME` | First name, optional | `Erika` |
| `X-VISITPLAN-SMS` | `1` SMS reminder wanted, otherwise `0` | `1` |
| `X-VISITPLAN-EMAIL` | Email, optional | `erika@example.org` |
| `X-VISITPLAN-PHONE` | Phone, optional | `0221 5550101` |
| `X-VISITPLAN-NOTE` | Remark, optional | `MA Sono` |

**Overbooking (0.5.35):** when a follow-up or a step of a chain finds no free slot, the reception can add an appointment outside the pattern. It is a slot like any other, created booked, without `X-VISITPLAN-REF`, with the remark "Überbucht"; it may overlap other slots.

## States

Slots that do not take place are not deleted. They stay in the calendar, so that it remains
visible what happened. Every state has its own look; prefix and colour can be chosen in the settings.

| State | Meaning | Title (default) | `COLOR` (default) | Bookable |
| --- | --- | --- | --- | --- |
| `free` | free | `GYN` | colour of the type | yes |
| `booked` | booked | `GYN: Erika Muster` | colour of the type | no |
| `off` | free slot dropped (vacation, reduced staffing) | `ENTFÄLLT · GYN` | `lightgray` | no |
| `cancel` | booked, still to be cancelled | `ABSAGEN · GYN: Erika Muster` | `lightsalmon` | no |
| `cancelled` | booked, cancellation done | `ABGESAGT · GYN: Erika Muster` | `thistle` | no |

- `off` and `cancelled` carry `TRANSP:TRANSPARENT`, so they no longer block time.
- `X-VISITPLAN-COLOR` always keeps the colour of the type, so that a slot that takes place again gets its colour back.
- The reason is found in `X-VISITPLAN-REASON` and as a line `Grund: …` below the template.
- When the vacation or the rule is deleted or undone, future `off` slots become `free` again and `cancel` slots `booked` again.
- When an `off` slot has a name in its template after all, VisitPlan reads it as `cancel`.
- Entries of earlier versions only know `free`, `booked` and `cancel` and are read unchanged.

## Template in the description

Every slot carries this template in its description, also while it is free. The labels are
German in this version:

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

- **The two lines on top (from 0.5.19)** are written anew with every write: the link that opens
  this slot in VisitPlan (`#slot=<practitioner id>/<date>/<UID>`, date in local time of the
  practice) and the required fields. They are neither fields nor a note. Services keep them or
  leave them out; they do not change them. Slots without these lines are still read; future ones
  get them when they are shown in VisitPlan.
- The labels stay without stars. "Name*:" and similar spellings are recognised all the same.
- **Required fields:** VisitPlan books only with name, first name and phone. Services fill in
  these three as well. For the state, a name or a first name is still enough to count as booked.

- The template can be filled in right in the Calendar app. If "Name" or "Vorname" holds a value, the slot counts as booked; if both are empty, it counts as free.
- **Sync on save (from 0.5.18):** When a slot is saved through CalDAV, in the Calendar app or by a service, the server updates title, state, colour and the `X-VISITPLAN` fields from the description at once. It changes only these lines and only slots that are not over yet. When the sync is switched off in the settings, this happens as before, the next time the slots are shown in VisitPlan. **The description takes precedence over the `X-VISITPLAN` fields.**
- **Name in the title:** When only the title of a free slot is changed, for example to "SELF: Erika Muster", the slot counts as booked as well. The last word is read as the name, the words before it as the first name, text after a semicolon as the remark. The sync on save writes them into the template, otherwise VisitPlan does with its next write. When the template holds a name, the template applies. Services always fill in the template.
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
- **SMS reminder:** Services read the line "SMS-Erinnerung" in the template, not `X-VISITPLAN-SMS`. The hidden field follows with the sync on save, otherwise only when VisitPlan writes the entry the next time.
- **Cancel:** read entries with `X-VISITPLAN-STATE:cancel`, cancel the appointment, then set `X-VISITPLAN-STATE:cancelled`. The entry is not deleted; VisitPlan updates title and colour with its next write. The service may append to `X-VISITPLAN-REASON` when and how it cancelled. If a service deletes the entry anyway, VisitPlan copes with it, but the cancellation can no longer be traced.
- **Do not book:** only `free` is bookable. Entries with `off` are not free slots.
- **After saving:** When the sync has adjusted the entry, the server's answer carries no ETag. Read the entry again before the next change and write with the new ETag.

## Waiting list entry

From 0.5.21. People waiting for an earlier slot are tasks (VTODO) in a task list per practitioner
and year (`waitlists` in the planning data). An entry lies in the list of the year of its latest
wished date. From 0.5.25 VisitPlan creates the list of a year together with the year calendar and on
every rollout, not only with the first entry; "Create lists" in the "Waiting list" tab creates the
missing ones. Sharing a list with a service is done in Nextcloud.

From 0.5.26 there is also one list per year for the whole practice (`waitlists` at the top of the
planning data): people who take any practitioner. Their entries carry no
`X-VISITPLAN-PRACTITIONER`.

**From 0.5.30 there is one waiting list for the whole practice** (`waitlist` in the planning
data), created with the first rollout or with "Create the list". Whom a person waits for is only
`X-VISITPLAN-PRACTITIONER` in the entry; without it they take any practitioner. Changing the
practitioner changes this field and nothing else; services must not assume it stays as it was.
The lists per practitioner and year above are still read during the change-over, so entries a
service still writes there appear. "Merge lists" in the "Waiting list" tab copies their open
entries into the one list with the same `UID` and every line, and closes the old entry
(`CANCELLED`) with `X-VISITPLAN-MOVED` = that `UID`. VisitPlan creates no new lists per
practitioner or year and deletes no list; the old ones can be deleted in the Tasks app once no
service writes to them.

**From 0.5.34:** an entry still waiting whose `DUE` has passed is closed (`CANCELLED`) when the
waiting list is opened; it is not deleted. VisitPlan refuses a second open entry (waiting or
offered) of the same person: same first and last name, or same first name and same phone number
(digits only, `+49`/`0049` read as `0`); services should apply the same rule. A patient whose
appointment the practice cancels (state "to be cancelled" or "cancelled") can be put on the list
from the slot list: urgent, same practitioner and type, from today until four weeks after the old
date, offer by phone only, with the old date in the note.

| Property | Content | Example |
| --- | --- | --- |
| `UID` | Unique identifier | `vpw-3f9a…` |
| `SUMMARY` | "Nachrücker code: first name name", so that the Calendar and Tasks apps show what it is. Up to 0.5.25 without "Nachrücker"; VisitPlan rewrites such entries when it reads the list | `Nachrücker KG: Erika Muster` |
| `DTSTART;VALUE=DATE` | earliest wished date | `20270111` |
| `DUE;VALUE=DATE` | latest wished date | `20270129` |
| `PRIORITY` | `1` urgent, `5` normal | `5` |
| `STATUS` | `NEEDS-ACTION` waiting, `IN-PROCESS` a slot is held and offered, `COMPLETED` booked, `CANCELLED` no longer wanted | `NEEDS-ACTION` |
| `CREATED` | when the entry was added; who waits longest comes first | `20261130T140000Z` |
| `DESCRIPTION` | template, see below | |
| `X-VISITPLAN-KIND` | always `waiter` | `waiter` |
| `X-VISITPLAN-TYPE` | short code of the appointment type | `KG` |
| `X-VISITPLAN-PRACTITIONER` | practitioner the person waits for; missing when any practitioner will do | `a1b2c3d4` |
| `X-VISITPLAN-OFFER` | UID of the slot held for the person, only with `IN-PROCESS` | `vp-3f9a…` |
| `X-VISITPLAN-OFFER-UNTIL` | end of the time to answer, UTC | `20270112T090000Z` |
| `X-VISITPLAN-DECLINED` | UIDs of slots the person declined or let pass, separated by blanks | `vp-1 vp-2` |
| `X-VISITPLAN-BOOKED` | UID of the slot booked, only with `COMPLETED` | `vp-3f9a…` |
| `X-VISITPLAN-MOVED` | from 0.5.30, on a closed entry of an old list: the `UID` under which it continues on the one waiting list | `vpw-3f9a…` |
| `X-VISITPLAN-BY` | who added the entry: Nextcloud user, `john` or `johm` | `anna` |

Template in the description; it takes precedence over the hidden fields:

```
Name: Muster
Vorname: Erika
Telefon: 0151 5550101
E-Mail: erika@example.org
Angebot per Mail: ja
Angebot per SMS: nein
Anmerkung: nur vormittags
```

"Angebot per Mail" and "Angebot per SMS" record the consent to be offered slots that way. A call
by the practice is always allowed. Foreign properties are kept, as with slots.

**Who fits a slot.** Only a booked slot that becomes free counts (see `X-VISITPLAN-FREED`), and
only while it lies in the future. An entry fits when it is `NEEDS-ACTION`, has the type of the
slot, the slot lies between earliest and latest date, and the slot is not in `DECLINED`. More than
72 hours before the slot, the practitioner must match as well; within 72 hours any practitioner
will do. Entries without a practitioner fit every practitioner at any time.
Urgent entries first, then the oldest.

**Time to answer:** more than 3 days before the slot 24 hours, 1 to 3 days 4 hours, under 24
hours 1 hour; never after the start of the slot.

**Offer, for now only after the reception presses "Offer":** VisitPlan holds the slot (booked,
the person in the template, remark `Reserviert bis DD.MM.YYYY HH:MM`) and sets the entry to
`IN-PROCESS` with `X-VISITPLAN-OFFER` and `X-VISITPLAN-OFFER-UNTIL`. A service that finds such an
entry sends the offer by the ways allowed. **Yes:** remove the remark from the slot, set the entry
to `COMPLETED` with `X-VISITPLAN-BOOKED`. **No or time passed:** clear the template of the slot
(it becomes free again), set the entry back to `NEEDS-ACTION`, add the slot to `DECLINED`. Always
with `If-Match`.

**From the waiting list (0.5.27):** "Find a slot" at an entry shows the free slots that fit it,
also slots that were never booked: state `free`, not begun, same type, in the wished period, not
in `DECLINED`; the practitioner as above (any for entries without `X-VISITPLAN-PRACTITIONER`; for
the others their own, any within 72 hours). "Offer" there writes exactly what is described above.
"Book" (the person has said yes at the desk) books the slot with name, first name, phone and email
of the entry and sets the entry to `COMPLETED` with `X-VISITPLAN-BOOKED`, without an offer. No new
field: such a slot only differs in carrying no `X-VISITPLAN-FREED`. For services: an `IN-PROCESS`
entry with `X-VISITPLAN-OFFER` is an offer to send whether or not the slot carries
`X-VISITPLAN-FREED`; a held slot without `X-VISITPLAN-FREED` is no cancellation and starts no
moving up; a `COMPLETED` entry is done.

## All-day entries

A note taken over by the import (`X-VISITPLAN-KIND:note`) is an entry with start and end, the old
title and `X-VISITPLAN-REF`. It is not a slot and cannot be booked.

Public holidays (`X-VISITPLAN-KIND:holiday`), closed days (`closed`), vacations (`vacation`)
and reduced staffing (`reduction`) are all-day entries with `DTSTART;VALUE=DATE`. A vacation with clock times is an entry with
start and end in UTC. Vacations also carry `X-VISITPLAN-PRACTITIONER` and, in
`X-VISITPLAN-REF`, the identifier of the vacation. The entry for reduced staffing spans the
whole period of the rule, carries the text of the field "Label" in its title and, in
`X-VISITPLAN-REF`, the identifier of the rule.

## Past entries

VisitPlan only removes or replaces entries that lie in the future. Services should keep the
same rule.

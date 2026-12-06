# Changelog

## 0.5.41

### Fixed
- Weekly pattern, "Change type": a click changed neighbouring blocks of the same day too when the pointer moved a little or the blocks overlapped, so a block changed before got the next type as well. A click now changes exactly the block clicked; a drag needs to cover a block's middle

## 0.5.40

### Added
- Weekly pattern: a block whose length is not a multiple of the type's duration shows the minutes at its end that no slot fills, on the block and in the table

## 0.5.39

### Added
- Weekly pattern: tool "Change type", as in the calendar week. Drag across the blocks of a day or click a block and they get the chosen type; times and lengths stay

## 0.5.38

### Changed
- Rolling out replaces the free slots of the period by default, so that a changed pattern no longer lies on top of the old one; booked and past slots stay as before

### Added
- Without replacing, the rollout preview warns when free slots stay that the pattern no longer produces
- `node tools/build.js --wiki <address>` builds the manual in `docs/wiki/de` for Collectives with links it can open

## 0.5.37

### Added
- Own durations of appointment types per practitioner, set in the Practitioners tab under "Own colours and durations"; rollout, drawing slots in the calendar week, overbooking and the bulk change cut slots with them
- Planning data for services: `practitioners[].durations`, the minutes of each offered type at this practitioner

## 0.5.36

### Changed
- Short codes of appointment types keep lower case; two codes that differ only in case count as the same, since titles are read without regard to case

### Fixed
- A short code ending in a colon ("KV:") no longer gives titles with two colons ("KV:: Erika Muster")

## 0.5.35

### Added
- Follow-ups: "Follow-up" at a booked slot finds free slots for the same person after some days, weeks or months, give or take a tolerance, for a chosen type and practitioner; book one, put the person on the waiting list for that period, or overbook
- Chains of appointments, set up freely in the Appointment types tab (steps with type, days after the step before and tolerance). "Plan a chain" at a booked slot proposes the nearest free slot per step; each can be changed, left out or overbooked; "Book all" books them, logged with undo. Booked appointments of a chain carry `X-VISITPLAN-CHAIN` and `X-VISITPLAN-STEP`, which the server sync drops when a slot becomes free
- Overbooking: a booked appointment outside the free slots, with the remark "Überbucht"
- Delays: "Report a delay" in the Slots tab sets for today how late a practitioner is; kept in the planning data for services that tell the patients, from a number of minutes set in Settings (15 by default)
- Planning data: `chains`, `delays`, `settings.delayNoticeFrom`

### Changed
- Cards on phones show the heading of a cell where it is needed

## 0.5.34

### Added
- Slot list: "Put on the waiting list" for a patient whose appointment the practice cancels, and "Put all of them on the waiting list" when several are shown; they wait as urgent for the same practitioner and type until four weeks after the old date
- Waiting list: a warning at entries whose practitioner was removed or does not offer their type

### Changed
- Waiting list: the same person cannot be added twice (same first and last name, or same first name and phone number)
- Waiting list: entries still waiting after their latest date are closed when the list is opened
- Moving someone on the waiting list offers only practitioners who offer their type
- Removing a practitioner moves the people waiting for them to "Any practitioner"; switching a type off says how many people waiting are affected
- A type cannot be removed while people on the waiting list wait for it

### Fixed
- Appointment types: "Remove" ran out of the card on wide screens; the table becomes cards on phones
- Tables that are no card lists scroll inside their card on phones instead of widening the page

## 0.5.33

### Added
- Appointment types per practitioner: in the Practitioners tab one click on a type code switches it on or off for that practitioner. Only the types a practitioner offers are offered when drawing their pattern, when changing the type of their slots (the current type stays selectable) and in the waiting-list form; "Any practitioner" keeps all types. Pattern blocks of a type no longer offered get a dashed red frame and stay. Practitioners saved before keep all types; a new type is offered by nobody until switched on
- Planning data: `practitioners[].types`, the ids of the types a practitioner offers, always written out

### Fixed
- Own colours: the rows line up in columns instead of zigzagging
- The Practitioners tab becomes cards on narrow screens; it ran off the screen on phones

## 0.5.32

### Fixed
- A calendar of a year that the user deleted on purpose blocked every view and rollout with "not available to you". Nextcloud always shows users their own calendars, so an own calendar that is missing was deleted: views show no slots for that year, and rolling out makes a new calendar. Calendars of other users that are not shared still give the message. The same holds for the waiting list. The calendars are read again before writing, so a calendar deleted while VisitPlan is open is noticed too

## 0.5.31

### Fixed
- Waiting list: every change to an entry (practitioner, urgent, remove, offer, answer, merge) was refused by Nextcloud with HTTP 415. `CREATED`, `DUE` and `PRIORITY` were read back as lines of other services and then written twice. They are no longer kept as such, and doubles are dropped when an entry is written. The test calendar now refuses doubles as Nextcloud does

## 0.5.30

### Changed
- One waiting list for the whole practice instead of one per practitioner and year plus the practice's. Whom a person waits for is only `X-VISITPLAN-PRACTITIONER` in the entry. The planning data names the list in the new field `waitlist`; the year-keyed `waitlists` stay for the change-over. The lists of earlier versions are still read; "Merge lists" copies their open entries into the one list with the same UID and closes the old entries with the new `X-VISITPLAN-MOVED`. Nothing is deleted
- "Create lists" is now "Create the list"

### Added
- Waiting list: the "Practitioner" column is a choice for entries that wait. Changing it changes only the field, without a question; a quiet message offers "Undo" for 30 seconds
- Messages can carry one button; a message with "Undo" goes away after 30 seconds

### Fixed
- Button labels no longer break inside the button

## 0.5.29

### Changed
- Waiting list: "Show" offers "All" first, the default, with every person waiting and the practitioner they wait for; then each practitioner and "No preferred practitioner". "Any practitioner" in this choice read like "show all" but showed only the people without a wish
- Waiting list: the form has its own "Practitioner" field, so the list an entry goes into no longer depends on what is shown

### Fixed
- Rows with several buttons wrap them inside the card; on wide screens "Remove" ran out of it

## 0.5.28

### Changed
- Waiting list: the list is read as soon as the tab opens or another practitioner is chosen; "Show waiting list" is only needed to read it again

## 0.5.27

### Added
- Waiting list: "Find a slot" at an entry shows the free slots that fit this person, earliest first, also slots that were never booked. "Offer" holds the slot and asks the person as before; "Book" books it at once for a person who has already said yes and finishes the entry. Both ask first when a one-off resource is in use at the same time. No new field in the calendar entry

## 0.5.26

### Added
- Waiting list: "Any practitioner" puts people who take whoever has time on a waiting list of the whole practice, one per year; they fit every practitioner at any time. The planning data lists these lists as `waitlists` at the top; their entries carry no `X-VISITPLAN-PRACTITIONER`

### Changed
- Waiting-list entries are titled "Nachrücker code: first name name", so that the Calendar and Tasks apps do not show them like slots. Entries of earlier versions are rewritten when their list is read

## 0.5.25

### Changed
- Waiting lists no longer wait for the first person: VisitPlan creates the list of a year together with the year calendar and on every rollout, so that services such as the mail assistant find it from the start
- Waiting list tab: "Create lists" creates every missing list at once, for this year, the next one and every later year with a calendar

## 0.5.24

### Fixed
- Phones: the slot list and the waiting list are shown as cards below 720 px instead of a wide table, so the buttons are on screen and the rows stay short
- AGENTS.md: design rules, starting with "every tab works on a phone"

## 0.5.23

### Added
- Weekly pattern: blocks that overlap on the same day are shown with a warning
- Appointment types: an optional one-off resource (a device, a room); booking a slot while another booked slot with the same resource overlaps it, at any practitioner, asks first. The planning data carries it as `types[].resource`

### Changed
- Free slots that have begun can no longer be booked: no "Book" button, and the link from the calendar says so

## 0.5.22

### Added
- `X-VISITPLAN-FREED-BY`: who cancelled a freed slot, set by the service that released it and shown in the slot list ("Given back: …")

### Changed
- Booking a slot removes `X-VISITPLAN-FREED` and `X-VISITPLAN-FREED-BY`, in VisitPlan and in the sync on save, also when a service books in full and leaves them behind, so that the name of whoever cancelled never stays in the next booking

## 0.5.21

### Added
- Waiting list ("Nachrückliste"): people waiting for an earlier slot, as tasks (VTODO) in a task list per practitioner and year, with phone, type, wished period, urgency and consent to offers by email or SMS
- Slot list: a booked slot that became free shows who on the waiting list fits; "Offer" holds it for that person with a time to answer (24 hours, 4 hours from 1 to 3 days before, 1 hour under a day); "Accepted" and "Declined" finish the offer; under 24 hours the number to call is shown
- Within 72 hours of the slot, people waiting for any practitioner fit; further ahead the practitioner has to match
- `X-VISITPLAN-FREED` marks when a booked slot became free, written by VisitPlan and by the sync on save
- Planning data: `waitlists` per practitioner

## 0.5.20

### Added
- Booking dialog: another free slot of the same day can be chosen; what was typed stays

### Fixed
- "Back to the calendar" opens the week of the slot instead of today

## 0.5.19

### Added
- Every slot carries a link on top of its description, "In VisitPlan bearbeiten", that opens VisitPlan with the dialog of exactly this slot, with a way back to the calendar. A slot moved in the Calendar app is found within its year
- A line on top of the template names the required fields. Future slots without these lines get them when they are shown in the slot list
- The server sync on save writes the same lines

### Changed
- Booking in VisitPlan needs name, first name and phone
- Labels with a star ("Name*:") are recognised in the template

## 0.5.18

### Added
- Sync on save: when a slot is saved through CalDAV, in the Calendar app or by a service, the server takes title, state, colour and the `X-VISITPLAN` fields from the template at once. A slot the reception fills in by hand no longer shows as free to booking services until VisitPlan is opened. Only future slots and only these lines are changed
- Settings: "Update a slot at once when someone changes it in the Calendar app" switches the sync off and on; on by default
- Shared test cases (`tests/sync_cases.json`) check that the server and the interface read a slot the same way

## 0.5.17

### Added
- Appointment types: "Use colour for existing slots" gives the future slots of a type the colour chosen now, booked ones included; logged and undoable

## 0.5.16

### Fixed
- Deleting an entry that is gone already no longer counts as a failure. The server answers such a delete with 412, which made a repeated bulk step report thousands of errors
- A second bulk change cannot start while the first is still writing
- When entries were changed by someone else since they were read, the message says so in plain words

## 0.5.15

### Changed
- Import: entries that overlap another old entry have the same tick and choice as entries without a rule; they are left out until ticked. This replaces the single switch for all of them
- Calendar week: slots at the same time stand side by side instead of covering each other

## 0.5.14

### Added
- Import: every entry without a fitting rule is listed with a tick and a choice of what it becomes, an appointment type or a plain note in the calendar; ticks and targets can be set for all at once

## 0.5.13

### Changed
- Import: a rule fits with or without a blank after its separator ("KV:" fits "KV:Muster")
- Import: the preview tells entries that overlap another old entry apart from those where a slot is already there, names what they overlap, and can import them too

## 0.5.12

### Added
- Import: copy the entries of an old calendar into the calendar of a practitioner as slots, by rules on the title, with a preview; the old calendar is not changed and the import can be undone

## 0.5.11

### Added
- Clean up in the slot list: make all dropped slots shown free again, delete them, or delete the cancelled ones, in one step

## 0.5.10

### Changed
- New slots drawn in the calendar week are noted like moved and retyped slots and reach the calendar with "Roll out changes"; before, they were written at once
- A type dragged from the row above the week counts where it is dropped: the slot there gets the type, an empty spot gets a new slot
- An empty weekly plan of a practitioner who has slots in the calendar is filled from the calendar by itself
- Plain wording in the calendar week, and a table with a preview for the looks of slots that do not take place
- Messages stay visible at the top while the page is scrolled

## 0.5.9

### Added
- "Take this week over as the pattern": reads the slots of a calendar week and stores them as the blocks of the pattern, so that the pattern follows what is in the calendar
- "Go to the next week with slots" in a calendar week without slots
- A type can be dragged from the row above the calendar week onto slots to change their type

### Fixed
- A roll out now stores the pattern first. Before, a pattern that was rolled out into an existing calendar without "Save pattern" was lost on reload and showed up empty

## 0.5.8

### Added
- Calendar week: drag a free slot to move it, or drag across free slots to give them another appointment type (their time is cut anew when the type has another length). Such changes are only noted and reach the calendar with "Roll out changes" after a confirmation; the roll out is logged and can be undone

## 0.5.7

### Changed
- Vacation and reduced staffing no longer delete free slots. They stay in the calendar as dropped (`off`), with the reason in the description, and become free again when the vacation or the rule is deleted or undone
- A service that has cancelled an appointment sets the state `cancelled` instead of deleting the entry; the slot list has "Cancellation done" for doing so by hand

### Added
- Three looks for slots that do not take place: dropped, to be cancelled and cancelled, each with its own title prefix and colour in the settings
- Label for reduced staffing; it appears as an all-day entry over the period and as the reason in the affected slots
- "Make free again" for a dropped slot in the slot list

## 0.5.6

### Fixed
- A name typed into the title of a free slot in the Calendar app now books the slot. Before, the slot still counted as free: a vacation would have deleted it, and showing the slots reset the title

## 0.5.5

### Added
- Read-only endpoint for other services: practitioners with their calendars, appointment types, location settings and absences (without labels), usable with an app password; described in `docs/planning-data.md`
- Reservations by a service (`Reserviert bis DD.MM.YYYY HH:MM` in the remark) that have run out are pointed out in the slot list
- Flows for reserving and for the SMS reminder in the description of the calendar entry

## 0.5.4

### Fixed
- Properties that VisitPlan does not manage are kept when an entry is rewritten: properties of other services (`X-…`), attendees and reminders. Before, taking over a change from the calendar dropped them
- The description of a reminder is no longer mistaken for the description of the entry

## 0.5.3

### Added
- Several practitioners side by side in the planning view: every day splits into one column per practitioner, in the pattern and in the calendar week, and each column can be planned directly

## 0.5.2

### Added
- Calendar week in the weekly pattern tab: shows the real slots of a week; click a slot to edit type, times and booking, drag to add slots
- Click a block in the pattern to change its appointment type
- Apply changes to the future: replaces the free future slots with the pattern as it is now; booked slots that no longer fit can be marked for cancellation
- Reduced staffing: every n-th slot of a block is dropped for a period, for chosen practitioners, weekdays and types, with options for booked slots
- Remark line in the description template and in the slot dialog
- Own colours per practitioner that take precedence over the colour of the appointment type

### Changed
- Title of a booked slot is now "code: first name name"; the remark can be shown in the title
- Slots are written in the time zone of the practice instead of UTC where the zone follows the European summer time rule
- The colour palette now holds pastel colours that are CSS colour names, so the Calendar app shows each of them distinctly

## 0.5.1

### Changed
- Refined look: underlined tabs, clearly marked selection, week view as a framed timetable with fine hour lines, smaller controls on blocks

## 0.5.0

### Added
- Alternating weeks: a pattern can run over a cycle of one to four weeks, counted from a start week
- Week tabs in the pattern editor and copying one week of the cycle to another

## 0.4.2

### Added
- The rollout preview counts and lists the slots already booked in the period

## 0.4.1

### Changed
- Only future entries can be removed or replaced: bulk delete, bulk change, rollout with replace, vacation and undo leave past slots untouched

## 0.4.0

### Added
- Every slot carries a template in its description: name, first name, email, phone, SMS reminder
- Slots filled in or cleared in the Calendar app are taken over when the slots are shown
- First name and SMS reminder in the booking dialog

## 0.3.0

### Added
- Blocks in the week view can be moved, also to another day, and changed in length with the mouse
- Progress bar with count and per cent while calendar entries are written

## 0.2.0

### Added
- Change log with undo for bulk actions
- Collision check against other calendar entries when rolling out
- Automatic continuation of weekly patterns when the app is opened
- Changing free slots to a type of another length
- Vacations with clock times
- Drawing blocks with the mouse in the week view

## 0.1.0

### Added
- Weekly patterns per practitioner, rolled out over a period into the Nextcloud calendar
- Public holidays and bridge days for Germany, Austria and Switzerland
- Appointment types with short code, pastel colour palette, colour picker, duration and paid flag
- Booking, releasing and marking slots for cancellation
- Bulk change and bulk delete of free slots
- Vacations and closures: free slots are removed, booked slots can be marked for cancellation
- One calendar per practitioner and year, or an existing calendar of your choice
- English and German

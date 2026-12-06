# User guide

Deutsch: [benutzerhandbuch.md](benutzerhandbuch.md)

VisitPlan has eight tabs. This guide follows the order in which you need them the first time.

## Practitioners

Add everyone whose office hours you plan. For each practitioner you choose where the slots go:

- **New calendar per year (automatic):** VisitPlan creates a calendar such as "Office hours Dr. Müller 2027" the first time you plan slots for that year. A finished year can later be archived or deleted as a whole. If you delete your own calendar of a year in the Calendar app, VisitPlan makes a new one the next time you roll out for that year; slots and bookings of the deleted calendar do not come back.
- **Use an existing calendar:** choose one of the calendars you may write to, including calendars shared with you.

**Appointment types:** under each practitioner, the codes of all appointment types are shown. One click switches a type on or off for this practitioner; types switched off are pale and struck through. Only the types a practitioner offers are offered when drawing their weekly pattern, changing the type of their slots, and adding them to the waiting list form. Blocks of a type no longer offered stay in the pattern and get a dashed red frame; slots in the calendar stay as they are. Practitioners saved before 0.5.33 offer every type until you switch one off. A new appointment type is offered by nobody until you switch it on for a practitioner.

**Own colours and durations:** by default a type has the same colour and length for everyone. Under "Own colours and durations" a practitioner can get a different colour and a different length in minutes for single types; both take precedence over the type. An empty duration field means the duration of the type, shown pale in the field. The own duration applies from the next rollout, when drawing slots in the calendar week, when overbooking and in the bulk change; slots that exist keep their length and colour until they are rolled out again (colours also by "apply to the future").

What you may do follows from your rights in Nextcloud alone. To let colleagues plan a calendar,
share it with them in the Calendar app with write access.

## Settings

- **Location:** country and federal state or canton decide which public holidays apply.
- **Time zone:** the time zone of the practice. Slots are stored in UTC and shown correctly across daylight saving changes.
- **Title prefix for slots to be cancelled:** the word put in front of the title, for example ABSAGEN.
- **Show the remark in the title:** adds the remark of a booked slot behind the name.
- **Update a slot at once when someone changes it in the Calendar app:** when someone types a name into the template in the Calendar app, the slot counts as booked at once, for booking services too. Switched off, this happens only when the slots are shown in VisitPlan. Default: on.
- **Public holidays:** ticked days are left out when rolling out. Switch single days on or off; the choice applies to every year.
- **Bridge days:** single working days between a holiday and the weekend. Tick the ones on which you close.
- **Other closed days:** add any other day on which nobody works.

## Appointment types

Each type has a short code, a name, a colour, a duration in minutes and a paid/free flag.
Short codes may use lower case; two codes that differ only in case count as the same.
Short code and colour appear on every slot. The palette holds pastel colours that the
Calendar app shows exactly as chosen. A colour of your own appears there as the nearest named
colour; the app warns when two types would look the same in the calendar. Changes apply to
slots created from then on.

A slot carries its colour itself. A new colour of a type therefore only reaches slots that are created afterwards. "Use colour for existing slots" in the row of the type gives all future slots of that type the colour chosen now, booked ones included and for every practitioner; where a practitioner has an own colour for the type, that one is used. The step asks first, and can be undone in the log.

## Weekly pattern

Blocks that overlap on the same day are allowed but shown with a warning, because their slots then lie on top of each other.

A pattern describes one week for one practitioner.

- Choose a type next to "Draw with" and drag on a day to draw a block.
- Drag a block to move it, also to another day. Drag its lower edge to change its length.
- A block shows how many slots it gives. If its length is not a multiple of the type's duration (for this practitioner), the minutes at its end that no slot fills are shown as well, on the block ("4 · 10 left") and in the table ("4 · 10 min left"), from 0.5.40.
- To give many blocks another type at once (from 0.5.39): choose "Change type" next to "Dragging:", pick the type, and drag across the blocks of a day or click single blocks. They get the type and keep their times; nothing is deleted or drawn anew. A click changes exactly the block clicked; a drag changes the block it starts on and every block whose middle it covers (from 0.5.41). "Move and add" switches back.
- Times snap to 15 minutes. The table below the week shows the same blocks and lets you type exact times.
- Each block is cut into slots of the type's duration.
- **Alternating weeks:** set "Cycle length" to two, three or four weeks. Each week of the cycle (Week A, B, C, D) has its own blocks; switch between them with the week buttons and copy one week to another as a starting point. "Week A is the week of" fixes where the count starts. From there the weeks follow each other in turn, also across the turn of the year. Holidays and vacations do not shift the rhythm. Shortening the cycle removes the blocks of the weeks that are dropped.
- **Several practitioners side by side:** tick further practitioners under "Show alongside". Every day then splits into one column per practitioner, as overlapping entries do in the Calendar app. You draw, move and change blocks in the column of the practitioner they belong to. A practitioner needs a pattern of their own to appear in the pattern view; the first one is shown. The table of blocks and the roll out refer to the practitioner chosen at the top; saving stores all patterns. The calendar week shows the real slots of everyone ticked in the same way.
- **Change the type of a block:** click a block. A bar above the week shows the selected block with its appointment type; choose another one there.
- **Calendar week:** switch "Show" from "Pattern" to "Calendar week" to see the real slots of a week. Move between weeks with the arrows or the date. Click a slot to change its type or times, to book it, release it, mark it for cancellation or delete it. Drag on a free area to add slots of the chosen type on that day. Past slots cannot be removed.
- **Changing the calendar week with the mouse:** Click a slot to book or change it. Drag a slot up or down to move it. Drag on an empty area to add slots of the chosen type. Take a type from the row above, drag it onto a slot and let go: the slot gets this type; on an empty spot you get a new slot. With "Change type" you can drag across several slots at once; if the type has another length, their time is cut anew.
- **Nothing happens before the roll out:** All of this is only noted and marked with a pencil. "Roll out changes" writes it to the calendar after a confirmation, "Discard changes" drops it. Booked, dropped and past slots are not changed by dragging. The roll out can be undone in the log.
- **The weekly plan follows the calendar:** If a practitioner has slots in the calendar but an empty weekly plan, the plan is filled from the calendar by itself. "Use this week as the weekly plan" in the calendar week does the same for the week you are looking at. The calendar is not changed by this. In a week without slots, "Go to the next week with slots" jumps to where the slots are, for example into next year. A roll out always stores the plan first.
- **Keep rolled out ahead:** with a number of weeks greater than 0, the pattern is continued automatically whenever someone with write access opens the app.

## Roll out

Choose a period and click "Preview". The preview shows:

- how many slots will be created,
- which public holidays, closed days and vacation days are left out,
- which slots collide with other entries in the calendar,
- which slots in the period are already booked.

Nothing changes until you click "Roll out now". "Replace free slots that already exist in this
period" is ticked by default (from 0.5.38): the free slots in the period are removed first, so
that after a change the calendar shows the pattern as it is now and not the old one with the new
one on top. Booked slots and slots in the past always stay. Without the tick, existing slots
stay and new ones are only created where nothing stands yet; the preview then warns when free
slots stay that the pattern no longer produces.

### Apply changes to the future

After you changed types or times in a pattern, the slots that are already rolled out still follow the old pattern. "Apply changes to the future" replaces the free slots from a day you choose up to the last planned day with the pattern as it is now. The preview shows what is removed and created. Booked slots stay; those that no longer fit the pattern are listed and can be marked for cancellation one by one. The step can be undone in the log.

## Slots

Show the slots of a practitioner for a period, then:

- **Past slots** cannot be booked any more.
- **One-off resources:** an appointment type can name a resource it needs, for example an ultrasound device (column "One-off resource" under Appointment types). When a slot is booked while another booked slot with the same resource overlaps it, at any practitioner, VisitPlan asks before booking.
- **Book:** enter name, first name and phone (required), and if known email, whether an SMS reminder is wanted, and a remark. The title of a booked slot reads "code: first name name".
- **From the Calendar app to VisitPlan:** The first line of every slot's description is a link, "In VisitPlan bearbeiten". It opens VisitPlan with the dialog of exactly this slot. Another free slot of the same day can be chosen in the dialog; what was typed stays. "Back to the calendar" leads to the week of the slot.
- **Booking in the Calendar app:** Fill in the template in the description. Writing the name into the title instead ("SELF: Erika Muster") books the slot as well; the app then writes name and first name into the template.
- **Reservations by services:** A service can hold a slot for a while. The remark then reads "Reserviert bis DD.MM.YYYY HH:MM". When that moment has passed and the slot is still booked, "reservation expired" is shown next to it. The app does not release the slot on its own. Whatever a service has added to the entry is kept when the slot is changed.
- **Clean up:** When the slots shown include dropped or cancelled ones, a row "Clean up" appears. There you make all dropped slots shown free again, delete them from the calendar, or delete the cancelled ones. Choose the period and, if you like, the state "dropped" first to narrow it down. Freeing and deleting dropped slots can be undone in the log. Deleting cancelled slots removes the names with them and cannot be undone. Past slots are left alone.
- **Release**, **mark for cancellation** or **delete** single slots.
- **Change or delete the free slots shown**, narrowed down by type, state and weekday. Changing to a type of another length cuts adjoining free slots anew.

Slots can also be filled in right in the Calendar app, through the template in the
description. VisitPlan takes such changes over the next time you show the slots.

### Follow-ups, chains, overbooking

"Follow-up" at a booked slot looks for a free slot of the same person in some days, weeks or
months, give or take a number of days, for the same or another type and practitioner; "Book"
books it. Nothing free: put the person on the waiting list for that period, or overbook: an
appointment at a time you choose, outside the free slots, with the remark "Überbucht".

A chain books several appointments at once, e.g. regular check-ups. Set chains up freely in the
Appointment types tab: a name and steps, each with a type, the days after the step before and a
tolerance. "Plan a chain" at a booked slot proposes for each further step the free slot nearest
to its target; change any of them, leave one out or overbook it, then "Book all". The appointments
of a chain are marked as such in the calendar. "Undo" in the log takes the whole chain back.

### Delays

"Report a delay" at the top of the Slots tab sets for today how many minutes a practitioner is
late, or "on time" again. Services such as John tell the patients of the appointments still to
come, from the number of minutes set in the Settings tab (15 by default).

## Waiting list

People waiting for an earlier slot go on the waiting list of a practitioner: name, first name,
phone (required), email, appointment type, earliest and latest date, urgent, and whether slots
may be offered by email or SMS. A call by the practice is always possible.

When a patient gives a slot back (a booked slot becomes free), the slot list shows how many on the
waiting list fit and who is next. Up to 72 hours before the slot, people waiting for any
practitioner fit; before that only those waiting for this practitioner. Urgent ones come first,
then whoever waits longest. "Offer" holds the slot for that person, with "Reserviert bis …" and a
time to answer: 24 hours, 4 hours from 1 to 3 days before, 1 hour under a day. John then sends
the offer. Under 24 hours the list also says "Call the person" with the number. "Accepted" books
the slot; "Declined" frees it again for the next one. Someone who declined a slot is not offered
it again. When a service such as John released the slot, the list also shows who cancelled
("Given back: …"); this note disappears with the next booking.

The waiting list is shown as soon as you open the tab. "Show" chooses what you see: "All" (every
person waiting, with the practitioner they wait for), one practitioner, or "No preferred
practitioner". When you add someone, choose the practitioner in the form; choose "Any practitioner"
for people who take whoever has time. They fit every
practitioner at any time. People waiting for a
particular practitioner fit only that practitioner until 72 hours before a slot.

You need not wait for a cancellation. "Find a slot" at an entry of the waiting list shows the free
slots that fit this person, earliest first, also slots that were never booked. "Offer" holds the
slot and asks the person, as above; the answer is then set in the slot list. "Book" is for a
person who has already said yes on the phone or at the desk: the slot is booked at once and the
entry leaves the list.

In the Calendar and Tasks apps waiting-list entries are titled "Nachrücker", for example
"Nachrücker KG: Erika Muster", so that they are not taken for slots.

The practice has one waiting list, a task list in Nextcloud. VisitPlan creates it with the first
rollout, so a service such as John finds it before anybody is on it; "Create the list" in the
"Waiting list" tab creates it at once. Share it in Nextcloud with everyone who needs it, like the
calendars. Whom a person waits for is noted in the entry: choose another practitioner, or "Any
practitioner", in the "Practitioner" column of the list; "Undo" stays for 30 seconds.

The waiting list keeps itself tidy: a person whose latest date has passed leaves the list when it
is opened (closed, as with "Remove"). The same person cannot be added twice; VisitPlan says when
and where they already wait. The "Practitioner" column offers only practitioners who offer the
person's type; a warning shows when the practitioner was removed or no longer offers it. Removing
a practitioner moves the people waiting for them to "Any practitioner". A type cannot be removed
while people wait for it. When the practice cancels appointments (vacation, reduced staffing), the
slot list offers "Put on the waiting list" for each patient affected, and "Put all of them on the
waiting list" when several are shown: they wait as urgent for the same practitioner and type.

Up to 0.5.29 each practitioner and the practice had a list per year. These are still read. When
people still wait there, the tab says so; "Merge lists" puts them on the one list. Delete the old
lists in the Tasks app once no service writes to them any more.

## Vacation

Enter who is away, from when to when, all day or with clock times. "Check affected slots"
lists what is affected. On saving, nothing is deleted: free slots stay in the
calendar as "ENTFÄLLT" (dropped), the booked slots you tick are marked for cancellation
("ABSAGEN"). Once the cancellation service has cancelled, or you press "Cancellation done" in
the slot list, they read "ABGESAGT". Each of the three states has its own prefix and colour,
set under Settings → "Slots that do not take place". The reason (label, period, who entered it
and when) is found in the description of the slot. Delete the vacation and the slots take place again. VisitPlan does not cancel anything itself; another service reads the
mark. For a short-notice absence such as illness, enter today as the start.

## Reduced staffing

When the practitioners are there but less support staff, thin out the slots for a period: enter from and to, choose "drop every n-th slot", and narrow it down to practitioners, weekdays or one appointment type if needed. Counting runs within each block. The times of the other slots stay as they are.

"Check affected slots" shows how many free slots are dropped. Booked slots that fall under the rule are listed with an option each: keep it and drop the next free slot instead, mark it for cancellation, or keep it and drop nothing. The rule also applies when the period is rolled out again. Nothing is deleted here either: dropped slots stay in the calendar as "ENTFÄLLT". The label you enter appears as an all-day entry over the period and as the reason in the affected slots. Delete the rule and the slots take place again. Saving can be undone in the log.

## Import from an old calendar

When an old calendar already holds appointments, the tab "Import" copies them into the calendar of the practitioner as VisitPlan slots. The old calendar is not changed.

1. Choose the old calendar, the practitioner and the period. Only entries in the future are imported.
2. Check the rules. A rule fits when the title of an entry starts with its text, for example "GYN". The rest of the title is the name: "GYN Müller, Anna" or "GYN: Anna Müller". Text after a semicolon becomes the remark. A separator at the end of the rule does not count: the rule "KV:" fits "KV:Müller", "KV: Müller" and "KV Müller". One rule per appointment type, with its short code, is filled in to start with.
3. Choose the type for entries no rule fits. For those the whole title counts as the name. The preview shows all of these entries, each with a tick and a choice: no tick means it is not imported; the choice says what it becomes, an appointment type or a "note in the calendar". A note is copied as an ordinary calendar entry with its old title and is not a slot. That suits remarks such as "Christmas holidays – do not book yet". Above the list you can tick or untick all, and set all ticked entries at once.
4. "Show preview" lists what would be imported, what has no fitting rule and what is left out because a slot is already there. Nothing is written before "Import now".

An entry with a name becomes a booked slot, an entry without a name a free one. Start and end come from the old entry, the old description is kept below the template. When a free VisitPlan slot already stands at the same time, it is booked instead of adding a second one. When two entries of the old calendar overlap, the preview shows the second one in a list of its own, again with a tick and a choice. There the tick is off to start with: the entry is left out until you tick it. The calendar week shows slots at the same time side by side. All-day and cancelled entries are skipped. A second run does not create anything twice. The import can be undone as a whole in the log. The rules are stored with the planning data.

## Log

The log lists who changed what and when. The latest ten bulk actions (rollout, automatic
continuation, bulk change, bulk delete, vacation) can be undone. Slots that were booked in the
meantime or lie in the past stay untouched.

# User guide

Deutsch: [benutzerhandbuch.md](benutzerhandbuch.md)

VisitPlan has seven tabs. This guide follows the order in which you need them the first time.

## Practitioners

Add everyone whose office hours you plan. For each practitioner you choose where the slots go:

- **New calendar per year (automatic):** VisitPlan creates a calendar such as "Office hours Dr. Müller 2027" the first time you plan slots for that year. A finished year can later be archived or deleted as a whole.
- **Use an existing calendar:** choose one of the calendars you may write to, including calendars shared with you.

What you may do follows from your rights in Nextcloud alone. To let colleagues plan a calendar,
share it with them in the Calendar app with write access.

## Settings

- **Location:** country and federal state or canton decide which public holidays apply.
- **Time zone:** the time zone of the practice. Slots are stored in UTC and shown correctly across daylight saving changes.
- **Title prefix for slots to be cancelled:** the word put in front of the title, for example ABSAGEN.
- **Public holidays:** ticked days are left out when rolling out. Switch single days on or off; the choice applies to every year.
- **Bridge days:** single working days between a holiday and the weekend. Tick the ones on which you close.
- **Other closed days:** add any other day on which nobody works.

## Appointment types

Each type has a short code, a name, a colour, a duration in minutes and a paid/free flag.
Short code and colour appear on every slot. Pastel colours are offered first because codes
and names stay readable on them; you can also pick any colour of your own. Changes apply to
slots created from then on.

## Weekly pattern

A pattern describes one week for one practitioner.

- Choose a type next to "Draw with" and drag on a day to draw a block.
- Drag a block to move it, also to another day. Drag its lower edge to change its length.
- Times snap to 15 minutes. The table below the week shows the same blocks and lets you type exact times.
- Each block is cut into slots of the type's duration.
- **Alternating weeks:** set "Cycle length" to two, three or four weeks. Each week of the cycle (Week A, B, C, D) has its own blocks; switch between them with the week buttons and copy one week to another as a starting point. "Week A is the week of" fixes where the count starts. From there the weeks follow each other in turn, also across the turn of the year. Holidays and vacations do not shift the rhythm. Shortening the cycle removes the blocks of the weeks that are dropped.
- **Keep rolled out ahead:** with a number of weeks greater than 0, the pattern is continued automatically whenever someone with write access opens the app.

## Roll out

Choose a period and click "Preview". The preview shows:

- how many slots will be created,
- which public holidays, closed days and vacation days are left out,
- which slots collide with other entries in the calendar,
- which slots in the period are already booked.

Nothing changes until you click "Roll out now". Rolling out the same period twice creates
nothing new. With "Replace free slots", free slots in the period are removed first; booked
slots and slots in the past always stay.

## Slots

Show the slots of a practitioner for a period, then:

- **Book:** enter name, first name, email, phone and whether an SMS reminder is wanted.
- **Release**, **mark for cancellation** or **delete** single slots.
- **Change or delete the free slots shown**, narrowed down by type, state and weekday. Changing to a type of another length cuts adjoining free slots anew.

Slots can also be filled in right in the Calendar app, through the template in the
description. VisitPlan takes such changes over the next time you show the slots.

## Vacation

Enter who is away, from when to when, all day or with clock times. "Check affected slots"
lists what is affected. On saving, free slots are deleted and the booked slots you tick are
marked for cancellation. VisitPlan does not cancel anything itself; another service reads the
mark. For a short-notice absence such as illness, enter today as the start.

## Log

The log lists who changed what and when. The latest ten bulk actions (rollout, automatic
continuation, bulk change, bulk delete, vacation) can be undone. Slots that were booked in the
meantime or lie in the past stay untouched.
